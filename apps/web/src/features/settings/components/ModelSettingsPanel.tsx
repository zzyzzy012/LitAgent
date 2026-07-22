"use client";

import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Eye, RefreshCw, RotateCcw, Save } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import {
  createModelConfig,
  listModelConfigs,
  listProviderCatalog,
  setDefaultModelConfig,
  updateModelConfig,
} from "../services/modelConfigService";
import type {
  ModelConfig,
  ModelConfigCreateRequest,
  ModelConfigUsageType,
  ProviderCatalogItem,
} from "../types/modelConfig";

const usageOrder: ModelConfigUsageType[] = ["chat", "embedding", "search"];

/**
 * 三类模型配置对应三条不同业务链路：生成回答、向量检索、联网搜索。
 * 文案和默认值集中在这里，避免表单里散落各 provider 的说明。
 */
const usageCopy: Record<
  ModelConfigUsageType,
  {
    title: string;
    guide: string;
    modelLabel: string;
    modelHelp: string;
    defaultProvider: string;
    defaultEnv: string;
    timeout: number;
  }
> = {
  chat: {
    title: "Chat Provider",
    guide: "Chat 模型负责论文问答、写作草稿、引用解释和后续 Agent 推理。",
    modelLabel: "Chat 模型 Chat Model",
    modelHelp: "示例：deepseek/deepseek-chat、openai/gpt-4.1-mini、ollama/qwen2.5:7b。",
    defaultProvider: "deepseek",
    defaultEnv: "DATABASE_ENCRYPTED_API_KEY",
    timeout: 60,
  },
  embedding: {
    title: "Embedding Provider",
    guide:
      "Embedding 模型负责把文献 chunk 转成向量，用于 pgvector 相似度检索，初版数据库固定 VECTOR(768)，也就是 768 维，入库和检索必须使用同一配置。",
    modelLabel: "Embedding 模型 Embedding Model",
    modelHelp: "示例：gemini/gemini-embedding-001、jina/jina-embeddings-v2-base-zh、ollama/nomic-embed-text。",
    defaultProvider: "gemini",
    defaultEnv: "DATABASE_ENCRYPTED_API_KEY",
    timeout: 30,
  },
  search: {
    title: "Search Provider",
    guide: "Search provider 用于联网补充资料。",
    modelLabel: "搜索服务 Search Service",
    modelHelp: "示例：brave-search、semantic-scholar、serpapi、tavily。",
    defaultProvider: "brave",
    defaultEnv: "DATABASE_ENCRYPTED_API_KEY",
    timeout: 20,
  },
};

// 设置页只管理模型配置的前端表单状态；API Key 会提交到本地后端加密保存，前端不会回显明文。
export function ModelSettingsPanel() {
  const [configs, setConfigs] = useState<ModelConfig[]>([]);
  const [providers, setProviders] = useState<ProviderCatalogItem[]>([]);
  const [editingUsageTypes, setEditingUsageTypes] = useState<Set<ModelConfigUsageType>>(() => new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState<ModelConfigUsageType | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void refreshSettings();
  }, []);

  // 配置和 provider 目录一起加载，provider 目录用于给不同用途提供可选预设和示例模型。
  async function refreshSettings() {
    setIsLoading(true);
    setError(null);

    try {
      const [nextConfigs, nextProviders] = await Promise.all([listModelConfigs(), listProviderCatalog()]);
      setConfigs(nextConfigs);
      setProviders(nextProviders);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "设置加载失败");
    } finally {
      setIsLoading(false);
    }
  }

  async function saveUsageConfig(
    usageType: ModelConfigUsageType,
    configId: string | null,
    request: ModelConfigCreateRequest,
  ) {
    setIsSaving(usageType);
    setError(null);
    setMessage(null);

    try {
      const savedConfig = configId
        ? await updateModelConfig(configId, request)
        : await createModelConfig({ ...request, isDefault: true });
      // 每个用途只保留一个默认配置，业务页后续按用途读取默认模型。
      if (!savedConfig.isDefault) {
        await setDefaultModelConfig(savedConfig.id);
      }
      setMessage(`${usageCopy[usageType].title} 已保存`);
      setEditingUsageTypes((current) => {
        const next = new Set(current);
        next.delete(usageType);
        return next;
      });
      await refreshSettings();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "配置保存失败");
    } finally {
      setIsSaving(null);
    }
  }

  function startEditing(usageType: ModelConfigUsageType) {
    setEditingUsageTypes((current) => new Set(current).add(usageType));
  }

  function stopEditing(usageType: ModelConfigUsageType) {
    setEditingUsageTypes((current) => {
      const next = new Set(current);
      next.delete(usageType);
      return next;
    });
  }

  return (
    <div className="grid gap-5">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-normal text-foreground sm:text-5xl">模型配置</h1>
          <p className="mt-3 max-w-none text-sm leading-7 text-muted-foreground">
            embedding、chat、search模型配置分别控制文献向量检索、问答生成和联网搜索。
          </p>
        </div>
        <Button disabled={isLoading} onClick={() => void refreshSettings()} variant="outline">
          <RefreshCw aria-hidden="true" className="h-4 w-4" />
          刷新
        </Button>
      </section>

      {message ? <StatusMessage message={message} type="success" /> : null}
      {error ? <StatusMessage message={error} type="error" /> : null}

      <section className="grid gap-5">
        {usageOrder.map((usageType) => {
          const defaultConfig = findDefaultConfig(configs, usageType);
          return (
            <UsageConfigPanel
              config={defaultConfig}
              isEditing={editingUsageTypes.has(usageType) || !defaultConfig}
              isLoading={isLoading}
              isSaving={isSaving === usageType}
              key={usageType}
              onCancel={() => stopEditing(usageType)}
              onEdit={() => startEditing(usageType)}
              onSave={(request) => void saveUsageConfig(usageType, defaultConfig?.id ?? null, request)}
              providers={providers}
              usageType={usageType}
            />
          );
        })}
      </section>
    </div>
  );
}

// 单个用途的配置卡片：负责 provider 模板填充、表单编辑态，以及保存时的最小校验。
function UsageConfigPanel({
  config,
  isEditing,
  isLoading,
  isSaving,
  onCancel,
  onEdit,
  onSave,
  providers,
  usageType,
}: {
  config: ModelConfig | null;
  isEditing: boolean;
  isLoading: boolean;
  isSaving: boolean;
  onCancel: () => void;
  onEdit: () => void;
  onSave: (request: ModelConfigCreateRequest) => void;
  providers: ProviderCatalogItem[];
  usageType: ModelConfigUsageType;
}) {
  const copy = usageCopy[usageType];
  const [formState, setFormState] = useState<ModelConfigCreateRequest>(() => configToFormState(config, usageType));

  const providersForUsage = useMemo(
    () => providers.filter((provider) => provider.usageTypes.includes(usageType)),
    [providers, usageType],
  );

  useEffect(() => {
    setFormState(configToFormState(config, usageType));
  }, [config, usageType]);

  function applyProviderTemplate(providerKey: string) {
    const provider = providers.find((item) => item.provider === providerKey);
    if (!provider) {
      setFormState({ ...formState, provider: providerKey });
      return;
    }

    // 选择 provider 后填充推荐模型、base_url 和维度；API Key 始终清空，避免把旧密钥误提交给新供应商。
    setFormState({
      ...formState,
      provider: provider.provider,
      displayName: provider.displayName,
      modelName: modelNameForProvider(provider, usageType),
      baseUrl: provider.defaultBaseUrl ?? "",
      apiKeyEnvName: provider.defaultEnvKeyName,
      apiKey: "",
      embeddingDimension: usageType === "embedding" ? provider.embeddingDimension ?? 768 : null,
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave({
      ...formState,
      isDefault: true,
      isEnabled: true,
      // 当前数据库向量字段固定 768 维，前端保存时也强制对齐，避免入库和检索维度不一致。
      embeddingDimension: usageType === "embedding" ? 768 : null,
    });
  }

  function cancelEditing() {
    setFormState(configToFormState(config, usageType));
    onCancel();
  }

  const currentProvider = providers.find((provider) => provider.provider === formState.provider);
  // 已有配置允许不重新填写 API Key；新建云端配置必须填写密钥，Ollama 本地模型例外。
  const canSave =
    !isSaving &&
    formState.provider.trim().length > 0 &&
    formState.displayName.trim().length > 0 &&
    formState.modelName.trim().length > 0 &&
    (Boolean(config) || formState.provider === "ollama" || Boolean(formState.apiKey?.trim()));

  return (
    <Card>
      <CardHeader className="gap-4">
        <div>
          <div className="max-w-none">
            <h2 className="text-2xl font-semibold text-foreground">{copy.title}</h2>
            <p className="mt-3 max-w-4xl text-sm leading-7 text-muted-foreground">{copy.guide}</p>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="rounded-lg bg-muted/45 p-4 text-sm text-muted-foreground">正在加载配置...</p>
        ) : null}

        <form className="grid gap-4" onSubmit={handleSubmit}>
          <div className="grid gap-4">
            <Field
              help="选择供应商预设会自动填入推荐模型和 base url。自定义服务请选择 Custom OpenAI Compatible。"
              label="供应商 Provider"
            >
              <select
                className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring disabled:bg-muted/50"
                disabled={!isEditing}
                onChange={(event) => applyProviderTemplate(event.target.value)}
                value={formState.provider}
              >
                <option value="custom_openai_compatible">Custom OpenAI Compatible</option>
                {providersForUsage.map((provider) => (
                  <option key={provider.provider} value={provider.provider}>
                    {provider.displayName}
                  </option>
                ))}
              </select>
            </Field>

            <Field help="仅用于界面展示，建议写成厂商和用途，例如 DeepSeek Chat 或 Jina Embedding。" label="显示名称 Display Name">
              <TextInput
                disabled={!isEditing}
                onChange={(value) => setFormState({ ...formState, displayName: value })}
                value={formState.displayName}
              />
            </Field>

            <Field help={copy.modelHelp} label={copy.modelLabel}>
              <TextInput
                disabled={!isEditing}
                onChange={(value) => setFormState({ ...formState, modelName: value })}
                value={formState.modelName}
              />
            </Field>

            <Field
              help="保存时会加密写入数据库；已保存的 Key 不会回显。更新配置时留空表示保留原 Key。Ollama 本地模型可留空。"
              label="API 密钥 API Key"
            >
              <TextInput
                disabled={!isEditing}
                onChange={(value) => setFormState({ ...formState, apiKey: value })}
                placeholder={config?.hasApiKey ? "已保存，留空则不修改" : "输入 API Key"}
                type="password"
                value={formState.apiKey ?? ""}
              />
            </Field>

            <Field help="官方云服务通常可留空；Ollama 或 OpenAI-compatible 自定义服务需要填写服务地址。" label="基础地址 Base URL">
              <TextInput
                disabled={!isEditing}
                onChange={(value) => setFormState({ ...formState, baseUrl: value })}
                value={formState.baseUrl ?? ""}
              />
            </Field>

            <Field help="外部服务超时时间。联网搜索建议短一些，长文本生成可稍长。" label="超时时间 Timeout Seconds">
              <NumberInput
                disabled={!isEditing}
                max={180}
                min={5}
                onChange={(value) => setFormState({ ...formState, timeoutSeconds: value })}
                value={formState.timeoutSeconds}
              />
            </Field>

            {usageType === "embedding" ? (
              <Field help="初版固定 768，对应 PostgreSQL pgvector 的 VECTOR(768)。" label="向量维度 Embedding Dimension">
                <NumberInput disabled max={768} min={768} onChange={() => undefined} value={768} />
              </Field>
            ) : null}
          </div>

          {currentProvider?.note ? (
            <p className="rounded-md border border-border bg-muted/35 px-3 py-2 text-xs leading-5 text-muted-foreground">
              {currentProvider.note}
            </p>
          ) : null}

          <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs leading-5 text-muted-foreground">
              {config ? (
                <span>
                  当前默认配置：{config.provider} / {config.modelName}，密钥状态：
                  {config.hasApiKey ? " 已加密保存" : " 未保存 API Key"}
                </span>
              ) : (
                <span>尚未配置。保存后将自动作为该用途的默认配置。</span>
              )}
            </div>
            <div className="flex gap-2">
              {config && !isEditing ? (
                <Button disabled size="sm" type="button" variant="outline">
                  <Eye aria-hidden="true" className="h-4 w-4" />
                  查看中
                </Button>
              ) : null}
              {isEditing ? (
                <>
                  {config ? (
                    <Button disabled={isSaving} onClick={cancelEditing} size="sm" type="button" variant="outline">
                      <RotateCcw aria-hidden="true" className="h-4 w-4" />
                      取消
                    </Button>
                  ) : null}
                  <Button disabled={!canSave} size="sm" type="submit">
                    <Save aria-hidden="true" className="h-4 w-4" />
                    {isSaving ? "保存中" : config ? "保存修改" : "保存配置"}
                  </Button>
                </>
              ) : (
                <Button onClick={onEdit} size="sm" type="button" variant="outline">
                  更新配置
                </Button>
              )}
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function Field({ children, help, label }: { children: ReactNode; help: string; label: string }) {
  return (
    <label className="grid gap-1 text-xs font-medium text-muted-foreground">
      <span>{label}</span>
      {children}
      <span className="text-[11px] font-normal leading-5 text-muted-foreground">{help}</span>
    </label>
  );
}

function StatusMessage({ message, type }: { message: string; type: "success" | "error" }) {
  const Icon = type === "success" ? CheckCircle2 : AlertCircle;
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/45 px-4 py-3 text-sm text-foreground">
      <Icon aria-hidden="true" className="h-4 w-4 text-primary" />
      {message}
    </div>
  );
}

function TextInput({
  disabled,
  onChange,
  placeholder,
  type = "text",
  value,
}: {
  disabled?: boolean;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: "password" | "text";
  value: string;
}) {
  return (
    <input
      className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:ring-2 focus:ring-ring disabled:bg-muted/50"
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      type={type}
      value={value}
    />
  );
}

function NumberInput({
  disabled,
  max,
  min,
  onChange,
  value,
}: {
  disabled?: boolean;
  max: number;
  min: number;
  onChange: (value: number) => void;
  value: number;
}) {
  return (
    <input
      className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:ring-2 focus:ring-ring disabled:bg-muted/50"
      disabled={disabled}
      max={max}
      min={min}
      onChange={(event) => onChange(Number(event.target.value))}
      type="number"
      value={value}
    />
  );
}

function findDefaultConfig(configs: ModelConfig[], usageType: ModelConfigUsageType): ModelConfig | null {
  return (
    configs.find((config) => config.usageType === usageType && config.isDefault) ??
    configs.find((config) => config.usageType === usageType) ??
    null
  );
}

// 表单状态从后端配置恢复时不带 API Key 明文，只保留 hasApiKey 状态供界面提示。
function configToFormState(config: ModelConfig | null, usageType: ModelConfigUsageType): ModelConfigCreateRequest {
  const copy = usageCopy[usageType];
  if (config) {
    return {
      usageType,
      provider: config.provider,
      displayName: config.displayName,
      modelName: config.modelName,
      baseUrl: config.baseUrl ?? "",
      apiKeyEnvName: config.apiKeyEnvName,
      apiKey: "",
      embeddingDimension: usageType === "embedding" ? 768 : null,
      timeoutSeconds: config.timeoutSeconds,
      isDefault: true,
      isEnabled: config.isEnabled,
    };
  }

  return {
    usageType,
    provider: copy.defaultProvider,
    displayName: copy.title,
    modelName: "",
    baseUrl: "",
    apiKeyEnvName: copy.defaultEnv,
    apiKey: "",
    embeddingDimension: usageType === "embedding" ? 768 : null,
    timeoutSeconds: copy.timeout,
    isDefault: true,
    isEnabled: true,
  };
}

// Provider 目录可能同时支持 chat、embedding、search，这里按用途选择合适的示例模型。
function modelNameForProvider(provider: ProviderCatalogItem, usageType: ModelConfigUsageType): string {
  if (usageType === "embedding") {
    return provider.exampleEmbeddingModel ?? "";
  }
  if (usageType === "chat") {
    return provider.exampleChatModel ?? "";
  }
  return provider.provider === "brave" ? "brave-search" : provider.provider;
}
