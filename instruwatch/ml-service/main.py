from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from routers import predictions, health
from config import settings
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("ml-service")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("ML Service starting up")
    yield
    logger.info("ML Service shutting down")


app = FastAPI(
    title="InstruWatch ML Service",
    description="Anomaly detection and predictive analytics for instrumentation data",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(predictions.router, prefix="/predictions", tags=["predictions"])
app.include_router(health.router, prefix="/health", tags=["health"])


@app.get("/")
def root():
    return {"service": "instruwatch-ml", "status": "ok"}
