from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "DAOOS FinScan"
    database_url: str = Field(..., alias="DATABASE_URL")
    upload_dir: Path = Field(default=Path("/app/uploads"), alias="UPLOAD_DIR")
    frontend_public_url: str = Field(default="http://localhost:3000", alias="FRONTEND_PUBLIC_URL")
    backend_url: str = Field(default="http://backend:8000", alias="BACKEND_URL")
    test_statement_path: Path | None = Field(default=None, alias="TEST_STATEMENT_PATH")


settings = Settings()
