from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
from influxdb_client import InfluxDBClient
from datetime import datetime, timedelta, timezone
from models.anomaly_detector import detector, AnomalyResult
from config import settings
import logging

router = APIRouter()
logger = logging.getLogger(__name__)


# ─── Request / Response Models ─────────────────────────────────────────────

class AnomalyRequest(BaseModel):
    tag_id: str
    tenant_id: str
    tag_name: Optional[str] = ""
    unit: Optional[str] = ""
    window_hours: Optional[int] = 24     # How much history to use


class AnomalyResponse(BaseModel):
    tag_id: str
    is_anomaly: bool
    score: float
    severity: Optional[str]
    description: Optional[str]
    baseline_mean: Optional[float]
    baseline_std: Optional[float]
    current_value: Optional[float]
    method: Optional[str]
    evaluated_at: str


class BatchAnomalyRequest(BaseModel):
    tags: list[AnomalyRequest]


class BatchAnomalyResponse(BaseModel):
    anomalies: list[AnomalyResponse]
    total_evaluated: int
    anomaly_count: int
    evaluated_at: str


# ─── Routes ────────────────────────────────────────────────────────────────

@router.post("/anomaly", response_model=AnomalyResponse)
async def detect_anomaly(request: AnomalyRequest):
    """
    Evaluate a single tag for anomalies using its recent history from InfluxDB.
    Called by the API gateway on a schedule (e.g. every 5 minutes per tag).
    """
    try:
        history, current_value = await fetch_tag_history(
            tag_id=request.tag_id,
            tenant_id=request.tenant_id,
            window_hours=request.window_hours or 24,
        )
    except Exception as e:
        logger.error(f"Failed to fetch history for {request.tag_id}: {e}")
        raise HTTPException(status_code=502, detail=f"InfluxDB query failed: {str(e)}")

    if current_value is None:
        raise HTTPException(status_code=404, detail=f"No data found for tag {request.tag_id}")

    result: Optional[AnomalyResult] = detector.detect(
        tag_id=request.tag_id,
        current_value=current_value,
        history=history,
        tag_name=request.tag_name or request.tag_id,
        unit=request.unit or "",
    )

    now = datetime.now(timezone.utc).isoformat()

    if result is None:
        return AnomalyResponse(
            tag_id=request.tag_id,
            is_anomaly=False,
            score=0.0,
            severity=None,
            description=None,
            baseline_mean=None,
            baseline_std=None,
            current_value=current_value,
            method=None,
            evaluated_at=now,
        )

    return AnomalyResponse(
        tag_id=result.tag_id,
        is_anomaly=result.is_anomaly,
        score=result.score,
        severity=result.severity,
        description=result.description,
        baseline_mean=result.baseline_mean,
        baseline_std=result.baseline_std,
        current_value=result.current_value,
        method=result.method,
        evaluated_at=now,
    )


@router.post("/anomaly/batch", response_model=BatchAnomalyResponse)
async def detect_anomalies_batch(request: BatchAnomalyRequest):
    """
    Batch anomaly detection for multiple tags in a single call.
    The API gateway uses this to scan all tags for a tenant periodically.
    """
    results = []
    for tag_req in request.tags:
        try:
            result = await detect_anomaly(tag_req)
            if result.is_anomaly:
                results.append(result)
        except Exception as e:
            logger.warning(f"Skipping tag {tag_req.tag_id}: {e}")

    now = datetime.now(timezone.utc).isoformat()
    return BatchAnomalyResponse(
        anomalies=results,
        total_evaluated=len(request.tags),
        anomaly_count=len(results),
        evaluated_at=now,
    )


# ─── InfluxDB helpers ──────────────────────────────────────────────────────

async def fetch_tag_history(
    tag_id: str,
    tenant_id: str,
    window_hours: int = 24,
) -> tuple[list[float], Optional[float]]:
    """
    Query InfluxDB for the tag's value history over the window.
    Returns (history_values, latest_value).
    """
    client = InfluxDBClient(
        url=settings.influx_url,
        token=settings.influx_token,
        org=settings.influx_org,
    )
    query_api = client.query_api()

    query = f"""
        from(bucket: "{settings.influx_bucket}")
          |> range(start: -{window_hours}h)
          |> filter(fn: (r) => r["_measurement"] == "tag_value")
          |> filter(fn: (r) => r["tenant_id"] == "{tenant_id}")
          |> filter(fn: (r) => r["tag_id"] == "{tag_id}")
          |> filter(fn: (r) => r["_field"] == "value")
          |> filter(fn: (r) => r["quality"] == "good")
          |> aggregateWindow(every: 1m, fn: mean, createEmpty: false)
          |> sort(columns: ["_time"])
    """

    tables = query_api.query(query)
    client.close()

    values = []
    for table in tables:
        for record in table.records:
            val = record.get_value()
            if val is not None:
                values.append(float(val))

    if not values:
        return [], None

    return values[:-1], values[-1]  # history, current
