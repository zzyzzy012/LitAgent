from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict

LOCAL_DEV_CORS_ORIGINS = [
    "http://localhost:3000",
]


class Settings(BaseSettings):
    app_name: str = "litagent-api"
    api_host: str = "0.0.0.0"
    api_port: int = 8000
    cors_origins: list[str] = ["http://localhost:3000"]
    database_url: str = "postgresql+psycopg://litagent:litagent@localhost:5432/litagent"
    upload_storage_dir: str = "../../storage/uploads"
    extracted_storage_dir: str = "../../storage/extracted"
    max_upload_size_mb: int = 50
    parse_chunk_max_chars: int = 1800
    parse_chunk_min_chars: int = 200
    parse_result_preview_limit: int = 30
    rag_chunk_min_chars: int = 200
    rag_chunk_target_chars: int = 1200
    rag_chunk_max_chars: int = 1800
    rag_chunk_overlap_chars: int = 160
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

    @property
    def resolved_cors_origins(self) -> list[str]:
        return list(dict.fromkeys([*self.cors_origins, *LOCAL_DEV_CORS_ORIGINS]))


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
