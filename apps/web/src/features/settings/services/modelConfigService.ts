import { apiBaseUrl } from "@/lib/apiClient";
import type {
  ModelConfig,
  ModelConfigApiResponse,
  ModelConfigCreateRequest,
  ModelConfigListApiResponse,
  ProviderCatalogApiItem,
  ProviderCatalogApiResponse,
  ProviderCatalogItem,
} from "../types/modelConfig";

type ApiErrorPayload = {
  detail?: {
    code?: string;
    message?: string;
  };
};

// 模型配置 service 统一封装设置页所有请求，组件不直接处理后端 snake_case 字段和错误结构。
export async function listModelConfigs(): Promise<ModelConfig[]> {
  const response = await fetch(`${apiBaseUrl}/api/model-configs`);

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "模型配置加载失败");
  }

  const payload = (await response.json()) as ModelConfigListApiResponse;
  return payload.configs.map(mapModelConfig);
}

export async function listProviderCatalog(): Promise<ProviderCatalogItem[]> {
  const response = await fetch(`${apiBaseUrl}/api/model-configs/providers`);

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "Provider 列表加载失败");
  }

  const payload = (await response.json()) as ProviderCatalogApiResponse;
  return payload.providers.map(mapProviderCatalogItem);
}

export async function createModelConfig(request: ModelConfigCreateRequest): Promise<ModelConfig> {
  const response = await fetch(`${apiBaseUrl}/api/model-configs`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      usage_type: request.usageType,
      provider: request.provider,
      display_name: request.displayName,
      model_name: request.modelName,
      base_url: request.baseUrl?.trim() ? request.baseUrl.trim() : null,
      // API Key 只在保存时提交给本地后端；后端加密后存储，后续接口不会回显明文。
      api_key: request.apiKey?.trim() ? request.apiKey.trim() : null,
      api_key_env_name: request.apiKeyEnvName ?? "DATABASE_ENCRYPTED_API_KEY",
      embedding_dimension: request.embeddingDimension ?? null,
      timeout_seconds: request.timeoutSeconds,
      is_default: request.isDefault,
      is_enabled: request.isEnabled,
    }),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "模型配置创建失败");
  }

  return mapModelConfig((await response.json()) as ModelConfigApiResponse);
}

export async function updateModelConfig(configId: string, request: ModelConfigCreateRequest): Promise<ModelConfig> {
  const response = await fetch(`${apiBaseUrl}/api/model-configs/${configId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      provider: request.provider,
      display_name: request.displayName,
      model_name: request.modelName,
      base_url: request.baseUrl?.trim() ? request.baseUrl.trim() : null,
      // 留空表示沿用已有密钥，避免用户无法查看明文时被迫重复输入。
      api_key: request.apiKey?.trim() ? request.apiKey.trim() : null,
      api_key_env_name: request.apiKeyEnvName ?? "DATABASE_ENCRYPTED_API_KEY",
      embedding_dimension: request.embeddingDimension ?? null,
      timeout_seconds: request.timeoutSeconds,
      is_default: request.isDefault,
      is_enabled: request.isEnabled,
    }),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "模型配置更新失败");
  }

  return mapModelConfig((await response.json()) as ModelConfigApiResponse);
}

export async function setDefaultModelConfig(configId: string): Promise<ModelConfig> {
  const response = await fetch(`${apiBaseUrl}/api/model-configs/${configId}/default`, {
    method: "POST",
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "默认配置更新失败");
  }

  return mapModelConfig((await response.json()) as ModelConfigApiResponse);
}

// 后端只返回 has_api_key，不返回真实密钥；前端据此展示配置状态。
function mapModelConfig(config: ModelConfigApiResponse): ModelConfig {
  return {
    id: config.id,
    usageType: config.usage_type,
    provider: config.provider,
    displayName: config.display_name,
    modelName: config.model_name,
    baseUrl: config.base_url,
    apiKeyEnvName: config.api_key_env_name,
    hasApiKey: config.has_api_key,
    embeddingDimension: config.embedding_dimension,
    timeoutSeconds: config.timeout_seconds,
    isDefault: config.is_default,
    isEnabled: config.is_enabled,
    createdAt: config.created_at,
    updatedAt: config.updated_at,
  };
}

// provider catalog 用于驱动表单预设，不代表这些供应商都已经被当前用户配置了 API Key。
function mapProviderCatalogItem(item: ProviderCatalogApiItem): ProviderCatalogItem {
  return {
    provider: item.provider,
    displayName: item.display_name,
    usageTypes: item.usage_types,
    defaultEnvKeyName: item.default_env_key_name,
    defaultBaseUrl: item.default_base_url,
    exampleChatModel: item.example_chat_model,
    exampleEmbeddingModel: item.example_embedding_model,
    embeddingDimension: item.embedding_dimension,
    isOpenaiCompatible: item.is_openai_compatible,
    note: item.note,
  };
}
