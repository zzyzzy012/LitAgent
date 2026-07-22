from pydantic import BaseModel, Field, field_validator

MODEL_CONFIG_USAGE_TYPES = {"chat", "embedding", "search"}


class ModelConfigBase(BaseModel):
    """创建模型配置时的公共字段。"""

    # usage_type 区分 chat、embedding、search 三条业务链路。
    usage_type: str = Field(min_length=1, max_length=32)
    provider: str = Field(min_length=1, max_length=80)
    display_name: str = Field(min_length=1, max_length=160)
    model_name: str = Field(min_length=1, max_length=160)
    # Ollama 或 OpenAI-compatible 服务需要 base_url，官方云服务通常为空。
    base_url: str | None = Field(default=None, max_length=300)
    # API Key 只在请求中出现一次，service 会加密保存，响应不会回显。
    api_key: str | None = Field(default=None, max_length=1000)
    api_key_env_name: str = Field(default="DATABASE_ENCRYPTED_API_KEY", min_length=1, max_length=120)
    # 仅 embedding 配置有效，当前数据库固定要求 768 维。
    embedding_dimension: int | None = Field(default=None, ge=1, le=4096)
    timeout_seconds: int = Field(default=60, ge=5, le=180)
    is_default: bool = False
    is_enabled: bool = True

    @field_validator("usage_type")
    @classmethod
    def validate_usage_type(cls, value: str) -> str:
        normalized_value = value.strip().lower()
        if normalized_value not in MODEL_CONFIG_USAGE_TYPES:
            raise ValueError("usage_type must be chat, embedding, or search")
        return normalized_value

    @field_validator("provider", "model_name", "api_key_env_name")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        return value.strip()

    @field_validator("base_url")
    @classmethod
    def strip_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized_value = value.strip()
        return normalized_value or None


class ModelConfigCreateRequest(ModelConfigBase):
    pass


class ModelConfigUpdateRequest(BaseModel):
    """更新模型配置；未传或空 API Key 不会覆盖旧密钥。"""

    provider: str | None = Field(default=None, min_length=1, max_length=80)
    display_name: str | None = Field(default=None, min_length=1, max_length=160)
    model_name: str | None = Field(default=None, min_length=1, max_length=160)
    base_url: str | None = Field(default=None, max_length=300)
    api_key: str | None = Field(default=None, max_length=1000)
    api_key_env_name: str | None = Field(default=None, min_length=1, max_length=120)
    embedding_dimension: int | None = Field(default=None, ge=1, le=4096)
    timeout_seconds: int | None = Field(default=None, ge=5, le=180)
    is_default: bool | None = None
    is_enabled: bool | None = None

    @field_validator("provider", "display_name", "model_name", "api_key_env_name")
    @classmethod
    def strip_optional_required_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return value.strip()

    @field_validator("base_url")
    @classmethod
    def strip_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized_value = value.strip()
        return normalized_value or None


class ModelConfigResponse(BaseModel):
    """模型配置响应，只返回密钥状态，不返回密钥明文或密文。"""

    id: str
    usage_type: str
    provider: str
    display_name: str
    model_name: str
    base_url: str | None
    api_key_env_name: str
    # 表示后端是否已保存密钥。
    has_api_key: bool
    embedding_dimension: int | None
    timeout_seconds: int
    is_default: bool
    is_enabled: bool
    created_at: str
    updated_at: str


class ModelConfigListResponse(BaseModel):
    configs: list[ModelConfigResponse]


class ProviderCatalogItemResponse(BaseModel):
    """设置页 provider 预设项，不代表用户已完成配置。"""

    provider: str
    display_name: str
    usage_types: list[str]
    # 表单预填和提示用字段。
    default_env_key_name: str
    default_base_url: str | None = None
    example_chat_model: str | None = None
    example_embedding_model: str | None = None
    embedding_dimension: int | None = None
    is_openai_compatible: bool = False
    note: str | None = None


class ProviderCatalogResponse(BaseModel):
    providers: list[ProviderCatalogItemResponse]
