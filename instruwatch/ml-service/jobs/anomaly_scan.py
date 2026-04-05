"""
Periodic anomaly scan job.

Runs on a schedule (default: every 5 minutes) and calls the ML service
to evaluate all tags for a given tenant. Persists detected anomalies
to PostgreSQL and broadcasts them via the API gateway.

Usage:
  python jobs/anomaly_scan.py

Environment variables:
  ML_SERVICE_URL     — ML service base URL (default: http://localhost:8000)
  API_GATEWAY_URL    — API gateway base URL (default: http://localhost:4000)
  API_JOB_TOKEN      — Service-to-service JWT for the API gateway
  SCAN_INTERVAL_SECS — How often to scan (default: 300)
"""

import asyncio
import os
import httpx
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("anomaly-scan")

ML_URL = os.getenv("ML_SERVICE_URL", "http://localhost:8000")
GW_URL = os.getenv("API_GATEWAY_URL", "http://localhost:4000")
JOB_TOKEN = os.getenv("API_JOB_TOKEN", "")
INTERVAL = int(os.getenv("SCAN_INTERVAL_SECS", "300"))


async def run_scan():
    headers = {"Authorization": f"Bearer {JOB_TOKEN}"}

    async with httpx.AsyncClient(timeout=30) as client:
        # 1. Fetch all tags for all tenants from the API gateway
        tags_resp = await client.get(f"{GW_URL}/tags", headers=headers)
        if tags_resp.status_code != 200:
            logger.error(f"Failed to fetch tags: {tags_resp.status_code}")
            return

        tags = tags_resp.json().get("data", [])
        if not tags:
            logger.info("No tags to scan")
            return

        logger.info(f"Scanning {len(tags)} tags for anomalies")

        # 2. Build batch request for ML service
        batch_payload = {
            "tags": [
                {
                    "tag_id": t["id"],
                    "tenant_id": t.get("tenantId", ""),
                    "tag_name": t["name"],
                    "unit": t.get("unit", ""),
                    "window_hours": 24,
                }
                for t in tags
            ]
        }

        ml_resp = await client.post(
            f"{ML_URL}/predictions/anomaly/batch",
            json=batch_payload,
        )
        if ml_resp.status_code != 200:
            logger.error(f"ML service error: {ml_resp.status_code} {ml_resp.text}")
            return

        result = ml_resp.json()
        anomalies = result.get("anomalies", [])
        logger.info(
            f"Scan complete — {result['total_evaluated']} evaluated, "
            f"{result['anomaly_count']} anomalies found"
        )

        # 3. Persist each anomaly via the API gateway
        for anomaly in anomalies:
            try:
                await client.post(
                    f"{GW_URL}/anomalies",
                    json=anomaly,
                    headers=headers,
                )
            except Exception as e:
                logger.warning(f"Failed to persist anomaly for {anomaly['tag_id']}: {e}")


async def main():
    logger.info(f"Anomaly scan job starting — interval: {INTERVAL}s")
    while True:
        try:
            await run_scan()
        except Exception as e:
            logger.error(f"Scan job error: {e}")
        await asyncio.sleep(INTERVAL)


if __name__ == "__main__":
    asyncio.run(main())
