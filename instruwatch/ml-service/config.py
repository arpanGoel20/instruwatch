from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    influx_url: str = "http://localhost:8086"
    influx_token: str = ""
    influx_org: str = "instruwatch"
    influx_bucket: str = "tags"
    anomaly_sigma_threshold: float = 3.0
    anomaly_window_hours: int = 24

    class Config:
        env_file = ".env"


settings = Settings()
