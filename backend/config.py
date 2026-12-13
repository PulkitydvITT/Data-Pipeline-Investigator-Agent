from pathlib import Path
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

    app_name: str = "Pipeline Investigator"
    app_version: str = "1.0.0"
    environment: str = "SYNTHETIC"  # DEMO / SYNTHETIC DATA indicator
    api_v1_prefix: str = "/api/v1"

    # Server settings
    host: str = "127.0.0.1"
    port: int = 8000
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    # LLM Provider selection ("gemini" | "claude")
    llm_provider: str = Field(default="gemini", alias="LLM_PROVIDER")
    gemini_api_key: str = Field(default="", alias="GEMINI_API_KEY")
    anthropic_api_key: str = Field(default="", alias="ANTHROPIC_API_KEY")
    gemini_model: str = "gemini-3.8-flash"
    claude_model: str = "claude-3-7-sonnet-20250219"

    # Base Paths
    base_dir: Path = Path(__file__).resolve().parent.parent
    fixtures_dir: Path = Path(__file__).resolve().parent.parent / "fixtures"
    data_dir: Path = Path(__file__).resolve().parent.parent / "data"


settings = Settings()
