export type ModelConfigUsageType = "chat" | "embedding" | "search";

export type ModelConfig = {
  id: string;
  usageType: ModelConfigUsageType;
  provider: string;
  displayName: string;
  modelName: string;
  baseUrl: string | null;
  apiKeyEnvName: string;
  hasApiKey: boolean;
  embeddingDimension: number | null;
  timeoutSeconds: number;
  isDefault: boolean;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ModelConfigApiResponse = {
  id: string;
  usage_type: ModelConfigUsageType;
  provider: string;
  display_name: string;
  model_name: string;
  base_url: string | null;
  api_key_env_name: string;
  has_api_key: boolean;
  embedding_dimension: number | null;
  timeout_seconds: number;
  is_default: boolean;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
};

export type ModelConfigListApiResponse = {
  configs: ModelConfigApiResponse[];
};

export type ModelConfigCreateRequest = {
  usageType: ModelConfigUsageType;
  provider: string;
  displayName: string;
  modelName: string;
  baseUrl?: string | null;
  apiKey?: string | null;
  apiKeyEnvName?: string;
  embeddingDimension?: number | null;
  timeoutSeconds: number;
  isDefault: boolean;
  isEnabled: boolean;
};

export type ProviderCatalogItem = {
  provider: string;
  displayName: string;
  usageTypes: ModelConfigUsageType[];
  defaultEnvKeyName: string;
  defaultBaseUrl: string | null;
  exampleChatModel: string | null;
  exampleEmbeddingModel: string | null;
  embeddingDimension: number | null;
  isOpenaiCompatible: boolean;
  note: string | null;
};

export type ProviderCatalogApiItem = {
  provider: string;
  display_name: string;
  usage_types: ModelConfigUsageType[];
  default_env_key_name: string;
  default_base_url: string | null;
  example_chat_model: string | null;
  example_embedding_model: string | null;
  embedding_dimension: number | null;
  is_openai_compatible: boolean;
  note: string | null;
};

export type ProviderCatalogApiResponse = {
  providers: ProviderCatalogApiItem[];
};
