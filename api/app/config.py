from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="KIRANA_", extra="ignore")

    database_url: str = "postgresql+asyncpg://kirana:kirana@localhost:5432/kirana"
    jwt_secret: str = "dev-secret-change-me"
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 15
    refresh_token_days: int = 30

    sms_provider: str = "msg91"
    sms_api_key: str | None = None
    sms_sender_id: str | None = None

    stt_primary: str = "sarvam"
    stt_sarvam_api_key: str | None = None
    stt_ai4bharat_api_key: str | None = None
    stt_google_api_key: str | None = None

    cors_origins: list[str] = ["http://localhost:5173"]


@lru_cache
def get_settings() -> Settings:
    return Settings()
