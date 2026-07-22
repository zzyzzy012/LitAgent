from dataclasses import dataclass

from litellm import completion, embedding

from app.core.config import settings

SUPPORTED_VECTOR_DIMENSION = 768


class ModelProviderError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class EmbeddingProviderConfig:
    provider: str
    model: str
    dimension: int
    api_key: str
    base_url: str | None
    timeout_seconds: int


@dataclass(frozen=True)
class ChatProviderConfig:
    provider: str
    model: str
    api_key: str
    base_url: str | None
    timeout_seconds: int


@dataclass(frozen=True)
class EmbeddingResult:
    vectors: list[list[float]]
    model_provider: str
    embedding_model: str
    embedding_dimension: int


@dataclass(frozen=True)
class ChatCompletionResult:
    content: str
    model_provider: str
    model_name: str


def normalize_embedding_provider_config(
    provider: str,
    model: str,
    api_key: str | None,
    base_url: str | None,
    dimension: int,
    timeout_seconds: int,
) -> EmbeddingProviderConfig:
    # 规范化 embedding 配置时就检查模型、密钥和维度，避免到写入 pgvector 时才失败。
    normalized_provider = provider.strip()
    normalized_model = model.strip()
    normalized_base_url = base_url.strip() if base_url else None

    if not normalized_provider or not normalized_model:
        raise ModelProviderError("EMBEDDING_PROVIDER_NOT_CONFIGURED", "请先填写 embedding provider 和 model")

    resolved_api_key = _resolve_provider_api_key(provider=normalized_provider, request_api_key=api_key)
    if not resolved_api_key:
        raise ModelProviderError("EMBEDDING_PROVIDER_NOT_CONFIGURED", "请先在 .env 中配置对应 provider 的 API Key")

    if dimension != SUPPORTED_VECTOR_DIMENSION:
        raise ModelProviderError("EMBEDDING_DIMENSION_UNSUPPORTED", "当前向量库只支持 768 维 embedding")

    return EmbeddingProviderConfig(
        provider=normalized_provider,
        model=normalized_model,
        dimension=dimension,
        api_key=resolved_api_key,
        base_url=normalized_base_url,
        timeout_seconds=timeout_seconds,
    )


def normalize_chat_provider_config(
    provider: str,
    model: str,
    api_key: str | None,
    base_url: str | None,
    timeout_seconds: int,
) -> ChatProviderConfig:
    normalized_provider = provider.strip()
    normalized_model = model.strip()
    normalized_base_url = base_url.strip() if base_url else None

    if not normalized_provider or not normalized_model:
        raise ModelProviderError("CHAT_PROVIDER_NOT_CONFIGURED", "请先填写 chat provider 和 model")

    resolved_api_key = _resolve_provider_api_key(provider=normalized_provider, request_api_key=api_key)
    if not resolved_api_key:
        raise ModelProviderError("CHAT_PROVIDER_NOT_CONFIGURED", "请先在 .env 中配置对应 provider 的 API Key")

    return ChatProviderConfig(
        provider=normalized_provider,
        model=normalized_model,
        api_key=resolved_api_key,
        base_url=normalized_base_url,
        timeout_seconds=timeout_seconds,
    )


def _resolve_provider_api_key(provider: str, request_api_key: str | None) -> str:
    # 用户临时填写的 API Key 只用于本次请求；未填写时回退到后端 .env，兼容本地单用户部署。
    if request_api_key and request_api_key.strip():
        return request_api_key.strip()

    return (settings.get_provider_api_key(provider) or "").strip()


def embed_texts(texts: list[str], config: EmbeddingProviderConfig) -> EmbeddingResult:
    # embedding 结果数量、维度和输入数量必须严格一致，否则不能写入向量库。
    cleaned_texts = [text.strip() for text in texts if text.strip()]
    if not cleaned_texts:
        raise ModelProviderError("EMBEDDING_TEXT_EMPTY", "没有可生成向量的文本")

    try:
        # 通过 LiteLLM 统一适配不同 embedding provider；API Key 只从后端 .env 读取，不进入前端请求。
        response = embedding(
            model=config.model,
            input=cleaned_texts,
            dimensions=config.dimension,
            api_key=config.api_key,
            api_base=config.base_url,
            timeout=config.timeout_seconds,
        )
    except Exception as error:
        raise ModelProviderError("EMBEDDING_PROVIDER_FAILED", "embedding provider 调用失败，请检查配置和额度") from error

    data = response.get("data") if isinstance(response, dict) else getattr(response, "data", None)
    if not isinstance(data, list):
        raise ModelProviderError("EMBEDDING_PROVIDER_FAILED", "embedding provider 返回格式无效")

    vectors: list[list[float]] = []
    for item in sorted(data, key=lambda value: int(value.get("index", 0)) if isinstance(value, dict) else 0):
        vector = item.get("embedding") if isinstance(item, dict) else getattr(item, "embedding", None)
        if not isinstance(vector, list):
            raise ModelProviderError("EMBEDDING_PROVIDER_FAILED", "embedding provider 返回向量格式无效")
        if len(vector) != config.dimension:
            raise ModelProviderError("EMBEDDING_DIMENSION_MISMATCH", "embedding 维度与配置不一致，请检查模型和向量库维度")
        vectors.append([float(value) for value in vector])

    if len(vectors) != len(cleaned_texts):
        raise ModelProviderError("EMBEDDING_PROVIDER_FAILED", "embedding provider 返回数量与请求数量不一致")

    return EmbeddingResult(
        vectors=vectors,
        model_provider=config.provider,
        embedding_model=config.model,
        embedding_dimension=config.dimension,
    )


def generate_chat_completion(
    messages: list[dict[str, str]],
    config: ChatProviderConfig,
) -> ChatCompletionResult:
    # chat 层只返回模型正文，不在这里解析 JSON；业务层负责校验回答结构和 evidence map。
    try:
        # Chat 调用统一走 LiteLLM，API Key 只从后端配置读取，避免前端或业务层接触密钥。
        response = completion(
            model=config.model,
            messages=messages,
            api_key=config.api_key,
            api_base=config.base_url,
            timeout=config.timeout_seconds,
            temperature=0.2,
        )
    except Exception as error:
        raise ModelProviderError("CHAT_PROVIDER_FAILED", "chat provider 调用失败，请检查配置和额度") from error

    choices = response.get("choices") if isinstance(response, dict) else getattr(response, "choices", None)
    if not choices:
        raise ModelProviderError("CHAT_PROVIDER_FAILED", "chat provider 返回格式无效")

    first_choice = choices[0]
    message = first_choice.get("message") if isinstance(first_choice, dict) else getattr(first_choice, "message", None)
    content = message.get("content") if isinstance(message, dict) else getattr(message, "content", None)
    if not isinstance(content, str) or not content.strip():
        raise ModelProviderError("CHAT_PROVIDER_FAILED", "chat provider 返回内容为空")

    return ChatCompletionResult(
        content=content.strip(),
        model_provider=config.provider,
        model_name=config.model,
    )
