from fastapi import APIRouter
from influxdb_client import InfluxDBClient
from config import settings
import time

router = APIRouter()
start_time = time.time()


@router.get("")
async def health_check():
    influx_ok = False
    try:
        client = InfluxDBClient(
            url=settings.influx_url,
            token=settings.influx_token,
            org=settings.influx_org,
        )
        client.ping()
        influx_ok = True
        client.close()
    except Exception:
        pass

    return {
        "status": "ok" if influx_ok else "degraded",
        "uptime_seconds": round(time.time() - start_time),
        "dependencies": {
            "influxdb": "ok" if influx_ok else "unreachable",
        },
    }
