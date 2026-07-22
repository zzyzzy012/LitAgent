export type ModelConfigUsageType = "chat" | "embedding" | "search";

/** 设置页展示和编辑的模型配置，按用途区分 chat、embedding、search。 */
export type ModelConfig = {
  id: string;
  usageType: ModelConfigUsageType;
  provider: string;
  displayName: string;
  modelName: string;
  /** OpenAI-compatible 或 Ollama 等自定义服务地址。 */
  baseUrl: string | null;
  /** 后端保存密钥时使用的环境/加密字段名。 */
  apiKeyEnvName: string;
  /** 后端只返回是否已保存密钥，不返回 API Key 明文。 */
  hasApiKey: boolean;
  /** embedding 配置的向量维度，当前数据库固定要求 768。 */
  embeddingDimension: number | null;
  /** 调用外部 provider 的超时时间。 */
  timeoutSeconds: number;
  /** 每个 usageType 只能有一个默认配置。 */
  isDefault: boolean;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
};

/** 后端模型配置原始结构。 */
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

/** 创建或更新模型配置时的前端表单结构。 */
export type ModelConfigCreateRequest = {
  usageType: ModelConfigUsageType;
  provider: string;
  displayName: string;
  modelName: string;
  /** 可选服务地址，官方云服务通常为空。 */
  baseUrl?: string | null;
  /** 仅保存时提交给后端；已保存配置不会回显。 */
  apiKey?: string | null;
  apiKeyEnvName?: string;
  /** 仅 embedding 用途有效，当前固定为 768。 */
  embeddingDimension?: number | null;
  timeoutSeconds: number;
  isDefault: boolean;
  isEnabled: boolean;
};

/** provider 目录项，用于驱动设置页预设，不代表用户已配置密钥。 */
export type ProviderCatalogItem = {
  provider: string;
  displayName: string;
  /** 当前 provider 支持的用途。 */
  usageTypes: ModelConfigUsageType[];
  defaultEnvKeyName: string;
  /** provider 推荐的默认 base_url。 */
  defaultBaseUrl: string | null;
  /** 表单预填用的示例模型名。 */
  exampleChatModel: string | null;
  exampleEmbeddingModel: string | null;
  /** provider 推荐 embedding 维度；为空时需用户自行确认。 */
  embeddingDimension: number | null;
  /** 是否遵循 OpenAI API 兼容协议。 */
  isOpenaiCompatible: boolean;
  /** 供应商配置限制或使用提示。 */
  note: string | null;
};

/** 后端 provider 目录原始结构。 */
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
