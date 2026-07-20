from functools import lru_cache
import os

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
    secret_key_storage_dir: str = "../../storage/keys"
    max_upload_size_mb: int = 50
    parse_chunk_max_chars: int = 1800
    parse_chunk_min_chars: int = 200
    parse_result_preview_limit: int = 30
    rag_chunk_min_chars: int = 200
    rag_chunk_target_chars: int = 1200
    rag_chunk_max_chars: int = 1800
    rag_chunk_overlap_chars: int = 160
    ingest_worker_interval_seconds: int = 2
    ingest_job_running_timeout_seconds: int = 900
    ingest_job_max_attempts: int = 3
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
    gemini_api_key: str | None = None
    openai_api_key: str | None = None
    jina_api_key: str | None = None
    kimi_api_key: str | None = None
    minimax_api_key: str | None = None
    litagent_embedding_api_key: str | None = None
    brave_api_key: str | None = None

    # 后端配置统一从根目录 .env 读取，避免 API Key 散落在业务代码或前端环境中。
    model_config = SettingsConfigDict(
        env_file="../../.env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def resolved_cors_origins(self) -> list[str]:
        return list(dict.fromkeys([*self.cors_origins, *LOCAL_DEV_CORS_ORIGINS]))

    def get_provider_api_key(self, provider: str) -> str | None:
        normalized_provider = provider.strip().lower().replace("-", "_")
        configured_keys = {
            "gemini": self.gemini_api_key,
            "google": self.gemini_api_key,
            "openai": self.openai_api_key,
            "jina": self.jina_api_key,
            "deepseek": self.deepseek_api_key,
            "kimi": self.kimi_api_key,
            "minimax": self.minimax_api_key,
            "brave": self.brave_api_key,
            "brave_search": self.brave_api_key,
            "custom": self.litagent_embedding_api_key,
            "openai_compatible": self.litagent_embedding_api_key,
        }
        api_key = configured_keys.get(normalized_provider)
        if api_key:
            return api_key

        env_name = f"{normalized_provider.upper()}_API_KEY"
        return os.getenv(env_name)


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
