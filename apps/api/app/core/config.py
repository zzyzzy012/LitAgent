from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "litagent-api"
    api_host: str = "0.0.0.0"
    api_port: int = 8000
    cors_origins: list[str] = ["http://localhost:3000"]
    database_url: str = "postgresql+psycopg://litagent:litagent@localhost:5432/litagent"
    upload_storage_dir: str = "../../storage/uploads"
    max_upload_size_mb: int = 50
    allowed_upload_extensions: list[str] = [
        "pdf",
        "doc",
        "docx",
        "txt",
        "md",
        "csv",
        "xls",
        "xlsx",
    ]
    deepseek_api_key: str | None = None
    deepseek_base_url: str = "https://api.deepseek.com"
    deepseek_model: str = "deepseek-chat"

    # 后端配置统一从根目录 .env 读取，避免 API Key 散落在业务代码或前端环境中。
    model_config = SettingsConfigDict(
        env_file="../../.env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
