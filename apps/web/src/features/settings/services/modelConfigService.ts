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
