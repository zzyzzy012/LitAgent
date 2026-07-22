from dataclasses import dataclass
from datetime import datetime
from uuid import uuid4

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.db.models import ModelConfig
from app.schemas.model_configs import (
    ModelConfigCreateRequest,
    ModelConfigResponse,
    ModelConfigUpdateRequest,
    ProviderCatalogItemResponse,
)
from app.services.llm.model_provider_service import (
    ChatProviderConfig,
    EmbeddingProviderConfig,
    SUPPORTED_VECTOR_DIMENSION,
)
from app.services.search.search_service import WebSearchConfig
from app.services.security.secret_crypto_service import SecretCryptoError, decrypt_secret, encrypt_secret


class ProviderConfigError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class ResolvedSearchConfig:
    config: WebSearchConfig
    query: str | None


PROVIDER_CATALOG = [
    ProviderCatalogItemResponse(
        provider="openai",
        display_name="OpenAI",
        usage_types=["chat", "embedding"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_chat_model="gpt-4.1-mini",
        example_embedding_model="text-embedding-3-small",
        is_openai_compatible=True,
        note="OpenAI embedding 常见维度不是 768，初版需选择可输出 768 维的模型或暂不用于向量库。",
    ),
    ProviderCatalogItemResponse(
        provider="deepseek",
        display_name="DeepSeek",
        usage_types=["chat"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_chat_model="deepseek/deepseek-chat",
    ),
    ProviderCatalogItemResponse(
        provider="gemini",
        display_name="Google Gemini",
        usage_types=["chat", "embedding"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_chat_model="gemini/gemini-2.0-flash",
        example_embedding_model="gemini/gemini-embedding-001",
        embedding_dimension=SUPPORTED_VECTOR_DIMENSION,
    ),
    ProviderCatalogItemResponse(
        provider="anthropic",
        display_name="Anthropic",
        usage_types=["chat"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_chat_model="anthropic/claude-3-5-sonnet-latest",
    ),
    ProviderCatalogItemResponse(
        provider="kimi",
        display_name="Kimi / Moonshot",
        usage_types=["chat"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_chat_model="moonshot/kimi-k2-0711-preview",
    ),
    ProviderCatalogItemResponse(
        provider="minimax",
        display_name="MiniMax",
        usage_types=["chat"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_chat_model="minimax/minimax-text-01",
    ),
    ProviderCatalogItemResponse(
        provider="zhipu",
        display_name="Zhipu AI",
        usage_types=["chat", "embedding"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_chat_model="zhipu/glm-4",
        example_embedding_model="zhipu/embedding-3",
    ),
    ProviderCatalogItemResponse(
        provider="dashscope",
        display_name="Qwen / DashScope",
        usage_types=["chat", "embedding"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_chat_model="dashscope/qwen-plus",
        example_embedding_model="dashscope/text-embedding-v2",
    ),
    ProviderCatalogItemResponse(
        provider="baichuan",
        display_name="Baichuan",
        usage_types=["chat"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_chat_model="baichuan/baichuan4",
    ),
    ProviderCatalogItemResponse(
        provider="yi",
        display_name="01.AI Yi",
        usage_types=["chat"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_chat_model="yi/yi-large",
    ),
    ProviderCatalogItemResponse(
        provider="mistral",
        display_name="Mistral AI",
        usage_types=["chat", "embedding"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_chat_model="mistral/mistral-large-latest",
        example_embedding_model="mistral/mistral-embed",
    ),
    ProviderCatalogItemResponse(
        provider="groq",
        display_name="Groq",
        usage_types=["chat"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_chat_model="groq/llama-3.1-70b-versatile",
    ),
    ProviderCatalogItemResponse(
        provider="xai",
        display_name="xAI Grok",
        usage_types=["chat"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_chat_model="xai/grok-3-mini",
    ),
    ProviderCatalogItemResponse(
        provider="together_ai",
        display_name="Together AI",
        usage_types=["chat", "embedding"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_chat_model="together_ai/meta-llama/Llama-3.3-70B-Instruct-Turbo",
        example_embedding_model="together_ai/togethercomputer/m2-bert-80M-8k-retrieval",
    ),
    ProviderCatalogItemResponse(
        provider="fireworks_ai",
        display_name="Fireworks AI",
        usage_types=["chat"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_chat_model="fireworks_ai/accounts/fireworks/models/llama-v3p1-70b-instruct",
    ),
    ProviderCatalogItemResponse(
        provider="perplexity",
        display_name="Perplexity",
        usage_types=["chat"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_chat_model="perplexity/sonar-pro",
    ),
    ProviderCatalogItemResponse(
        provider="nvidia_nim",
        display_name="NVIDIA NIM",
        usage_types=["chat", "embedding"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_chat_model="nvidia_nim/meta/llama-3.1-70b-instruct",
        example_embedding_model="nvidia_nim/nvidia/nv-embedqa-e5-v5",
    ),
    ProviderCatalogItemResponse(
        provider="jina",
        display_name="Jina AI",
        usage_types=["embedding"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_embedding_model="jina/jina-embeddings-v2-base-zh",
        embedding_dimension=SUPPORTED_VECTOR_DIMENSION,
    ),
    ProviderCatalogItemResponse(
        provider="voyage",
        display_name="Voyage AI",
        usage_types=["embedding"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_embedding_model="voyage/voyage-3",
    ),
    ProviderCatalogItemResponse(
        provider="cohere",
        display_name="Cohere",
        usage_types=["embedding"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        example_embedding_model="cohere/embed-multilingual-v3.0",
    ),
    ProviderCatalogItemResponse(
        provider="ollama",
        display_name="Ollama",
        usage_types=["chat", "embedding"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        default_base_url="http://localhost:11434",
        example_chat_model="ollama/qwen2.5:7b",
        example_embedding_model="ollama/nomic-embed-text",
        note="本地 Ollama 通常不需要真实 API Key，设置页可留空。",
    ),
    ProviderCatalogItemResponse(
        provider="openai_compatible",
        display_name="OpenAI Compatible",
        usage_types=["chat", "embedding"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        is_openai_compatible=True,
        note="用于自定义 OpenAI API 兼容服务，需填写 base_url 和模型名。",
    ),
    ProviderCatalogItemResponse(
        provider="brave",
        display_name="Brave Search",
        usage_types=["search"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
    ),
    ProviderCatalogItemResponse(
        provider="serpapi",
        display_name="SerpAPI",
        usage_types=["search"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
    ),
    ProviderCatalogItemResponse(
        provider="semantic_scholar",
        display_name="Semantic Scholar",
        usage_types=["search"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
    ),
    ProviderCatalogItemResponse(
        provider="tavily",
        display_name="Tavily",
        usage_types=["search"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
    ),
    ProviderCatalogItemResponse(
        provider="exa",
        display_name="Exa",
        usage_types=["search"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
    ),
    ProviderCatalogItemResponse(
        provider="bing",
        display_name="Bing Search",
        usage_types=["search"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
    ),
    ProviderCatalogItemResponse(
        provider="google_custom_search",
        display_name="Google Custom Search",
        usage_types=["search"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
    ),
    ProviderCatalogItemResponse(
        provider="custom_openai_compatible",
        display_name="Custom OpenAI Compatible",
        usage_types=["chat", "embedding"],
        default_env_key_name="DATABASE_ENCRYPTED_API_KEY",
        is_openai_compatible=True,
        note="初版只支持 OpenAI API 兼容的自定义模型服务。",
    ),
]


def list_provider_catalog() -> list[ProviderCatalogItemResponse]:
    return PROVIDER_CATALOG


def list_model_configs(db: Session, usage_type: str | None = None) -> list[ModelConfigResponse]:
    # 设置页按用途展示配置，默认配置排在前面，方便用户确认当前生效的 provider。
    statement = select(ModelConfig).order_by(ModelConfig.usage_type, ModelConfig.is_default.desc(), ModelConfig.display_name)
    if usage_type:
        statement = statement.where(ModelConfig.usage_type == usage_type.strip().lower())

    return [_to_response(config) for config in db.scalars(statement).all()]


def create_model_config(db: Session, payload: ModelConfigCreateRequest) -> ModelConfigResponse:
    # 创建配置时立即校验 embedding 维度，并把 API Key 加密后写入数据库。
    _validate_model_config_values(
        usage_type=payload.usage_type,
        embedding_dimension=payload.embedding_dimension,
    )
    config = ModelConfig(
        id=str(uuid4()),
        usage_type=payload.usage_type,
        provider=payload.provider,
        display_name=payload.display_name,
        model_name=payload.model_name,
        base_url=payload.base_url,
        api_key_env_name=payload.api_key_env_name,
        api_key_ciphertext=_encrypt_api_key(payload.api_key),
        embedding_dimension=payload.embedding_dimension,
        timeout_seconds=payload.timeout_seconds,
        is_default=payload.is_default,
        is_enabled=payload.is_enabled,
    )
    if config.is_default:
        _clear_usage_defaults(db, config.usage_type)
    db.add(config)
    db.commit()
    db.refresh(config)
    return _to_response(config)


def update_model_config(db: Session, config_id: str, payload: ModelConfigUpdateRequest) -> ModelConfigResponse:
    config = _get_model_config(db, config_id)
    update_data = payload.model_dump(exclude_unset=True)

    # PATCH 未传 api_key 或传空字符串都不会覆盖旧密钥，避免前端无法回显明文导致误清空。
    api_key = update_data.pop("api_key", None)
    for field_name, value in update_data.items():
        setattr(config, field_name, value)

    if api_key and api_key.strip():
        config.api_key_ciphertext = _encrypt_api_key(api_key)

    _validate_model_config_values(
        usage_type=config.usage_type,
        embedding_dimension=config.embedding_dimension,
    )
    if config.is_default:
        _clear_usage_defaults(db, config.usage_type, exclude_config_id=config.id)

    db.commit()
    db.refresh(config)
    return _to_response(config)


def set_default_model_config(db: Session, config_id: str) -> ModelConfigResponse:
    config = _get_model_config(db, config_id)
    if not config.is_enabled:
        raise ProviderConfigError("MODEL_CONFIG_DISABLED", "不能将已停用的配置设为默认")
    _clear_usage_defaults(db, config.usage_type, exclude_config_id=config.id)
    config.is_default = True
    db.commit()
    db.refresh(config)
    return _to_response(config)


def resolve_embedding_provider_config(db: Session, config_id: str | None = None) -> EmbeddingProviderConfig:
    # embedding 配置必须和 pgvector 字段维度一致；当前数据库固定 VECTOR(768)。
    config = _resolve_model_config(db=db, usage_type="embedding", config_id=config_id)
    if config.embedding_dimension != SUPPORTED_VECTOR_DIMENSION:
        raise ProviderConfigError("EMBEDDING_DIMENSION_UNSUPPORTED", "当前向量库只支持 768 维 embedding 配置")
    api_key = _resolve_api_key(config)
    return EmbeddingProviderConfig(
        provider=config.provider,
        model=config.model_name,
        dimension=config.embedding_dimension or SUPPORTED_VECTOR_DIMENSION,
        api_key=api_key,
        base_url=config.base_url,
        timeout_seconds=config.timeout_seconds,
    )


def resolve_chat_provider_config(db: Session, config_id: str | None = None) -> ChatProviderConfig:
    config = _resolve_model_config(db=db, usage_type="chat", config_id=config_id)
    api_key = _resolve_api_key(config)
    return ChatProviderConfig(
        provider=config.provider,
        model=config.model_name,
        api_key=api_key,
        base_url=config.base_url,
        timeout_seconds=config.timeout_seconds,
    )


def resolve_web_search_config(
    db: Session,
    enabled: bool,
    query: str | None,
    config_id: str | None = None,
    count: int = 5,
    timeout_seconds: int | None = None,
) -> ResolvedSearchConfig | None:
    # 联网搜索只有显式开启时才解析 API Key 和配置，避免普通资料库问答误触第三方服务。
    if not enabled:
        return None

    config = _resolve_model_config(db=db, usage_type="search", config_id=config_id)
    api_key = _resolve_api_key(config)
    return ResolvedSearchConfig(
        query=query,
        config=WebSearchConfig(
            enabled=True,
            provider=config.provider,
            api_key=api_key,
            query=query,
            count=count,
            timeout_seconds=timeout_seconds or config.timeout_seconds,
        ),
    )


def _resolve_model_config(db: Session, usage_type: str, config_id: str | None) -> ModelConfig:
    if config_id:
        config = _get_model_config(db, config_id)
        if config.usage_type != usage_type:
            raise ProviderConfigError("MODEL_CONFIG_USAGE_MISMATCH", "模型配置用途不匹配")
    else:
        config = db.scalars(
            select(ModelConfig)
            .where(ModelConfig.usage_type == usage_type)
            .where(ModelConfig.is_default.is_(True))
            .where(ModelConfig.is_enabled.is_(True))
            .limit(1)
        ).first()
        if config is None:
            raise ProviderConfigError("MODEL_CONFIG_NOT_CONFIGURED", f"请先在设置中配置默认 {usage_type} provider")

    if not config.is_enabled:
        raise ProviderConfigError("MODEL_CONFIG_DISABLED", "当前模型配置已停用")
    return config


def _get_model_config(db: Session, config_id: str) -> ModelConfig:
    config = db.get(ModelConfig, config_id)
    if config is None:
        raise ProviderConfigError("MODEL_CONFIG_NOT_FOUND", "模型配置不存在")
    return config


def _resolve_api_key(config: ModelConfig) -> str:
    # Ollama 是本地 provider，可不保存真实密钥；其他 provider 必须从加密字段解密得到。
    if config.provider == "ollama":
        if not config.api_key_ciphertext:
            return "ollama"

    if not config.api_key_ciphertext:
        raise ProviderConfigError(
            "MODEL_CONFIG_API_KEY_MISSING",
            "请先在设置页保存该 provider 的 API Key",
        )
    try:
        return decrypt_secret(config.api_key_ciphertext).strip()
    except SecretCryptoError as error:
        raise ProviderConfigError(error.code, error.message) from error


def _encrypt_api_key(api_key: str | None) -> str | None:
    if not api_key or not api_key.strip():
        return None
    try:
        return encrypt_secret(api_key)
    except SecretCryptoError as error:
        raise ProviderConfigError(error.code, error.message) from error


def _clear_usage_defaults(db: Session, usage_type: str, exclude_config_id: str | None = None) -> None:
    statement = update(ModelConfig).where(ModelConfig.usage_type == usage_type)
    if exclude_config_id:
        statement = statement.where(ModelConfig.id != exclude_config_id)
    db.execute(statement.values(is_default=False))


def _validate_model_config_values(usage_type: str, embedding_dimension: int | None) -> None:
    if usage_type == "embedding" and embedding_dimension != SUPPORTED_VECTOR_DIMENSION:
        raise ProviderConfigError("EMBEDDING_DIMENSION_UNSUPPORTED", "初版 embedding 配置固定为 768 维")
    if usage_type != "embedding" and embedding_dimension is not None:
        raise ProviderConfigError("MODEL_CONFIG_DIMENSION_INVALID", "只有 embedding 配置可以设置向量维度")


def _to_response(config: ModelConfig) -> ModelConfigResponse:
    # 响应只暴露 has_api_key，不返回 api_key_ciphertext 或解密后的明文。
    return ModelConfigResponse(
        id=config.id,
        usage_type=config.usage_type,
        provider=config.provider,
        display_name=config.display_name,
        model_name=config.model_name,
        base_url=config.base_url,
        api_key_env_name=config.api_key_env_name,
        has_api_key=config.provider == "ollama" or bool(config.api_key_ciphertext),
        embedding_dimension=config.embedding_dimension,
        timeout_seconds=config.timeout_seconds,
        is_default=config.is_default,
        is_enabled=config.is_enabled,
        created_at=_format_datetime(config.created_at),
        updated_at=_format_datetime(config.updated_at),
    )


def _format_datetime(value: datetime) -> str:
    return value.isoformat()
