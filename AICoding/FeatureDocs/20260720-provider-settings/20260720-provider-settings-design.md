# Provider Settings 技术方案

## 1. 功能范围

实现集中式 provider 配置管理，覆盖 chat、embedding、search 三类用途。业务端不再携带 API Key，后端从 `model_configs` 读取配置元信息和 API Key 密文，并在本地解密后调用 provider。

## 2. 页面路径设计

| 页面 | 路径 | 说明 |
| --- | --- | --- |
| 模型与搜索供应商设置 | `/settings` | 集中配置 chat、embedding、search provider |

## 3. API 设计

| 方法 | 路径 | 说明 | 是否需要登录 |
| --- | --- | --- | --- |
| GET | `/api/model-configs` | 获取配置列表 | 暂不需要 |
| POST | `/api/model-configs` | 新增配置 | 暂不需要 |
| PATCH | `/api/model-configs/{config_id}` | 更新配置 | 暂不需要 |
| POST | `/api/model-configs/{config_id}/default` | 设置默认配置 | 暂不需要 |
| GET | `/api/model-configs/providers` | 获取 provider 预设目录 | 暂不需要 |

业务 API 调整：

| 方法 | 路径 | 调整 |
| --- | --- | --- |
| POST | `/api/papers/{paper_id}/embeddings` | 接收可选 `config_id`，默认使用 embedding 默认配置 |
| POST | `/api/retrieval/query` | 接收可选 `config_id`，默认使用 embedding 默认配置 |
| POST | `/api/retrieval/answers` | 接收可选 `embedding_config_id`、`chat_config_id` 和 search config_id |
| POST | `/api/search/web` | 接收可选 `config_id`，默认使用 search 默认配置 |

## 4. 数据库设计

### 新增表

`model_configs`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | varchar(36) | 主键 |
| usage_type | varchar(32) | `chat` / `embedding` / `search` |
| provider | varchar(80) | provider key |
| display_name | varchar(160) | 展示名称 |
| model_name | varchar(160) | LiteLLM 或搜索服务使用的模型/服务名 |
| base_url | varchar(300), nullable | OpenAI-compatible 或本地 Ollama 地址 |
| api_key_env_name | varchar(120) | 历史兼容字段 |
| api_key_ciphertext | text, nullable | 加密后的 API Key |
| embedding_dimension | integer, nullable | embedding 固定 768 |
| timeout_seconds | integer | 调用超时 |
| is_default | boolean | 是否用途默认配置 |
| is_enabled | boolean | 是否启用 |
| created_at | timestamptz | 创建时间 |
| updated_at | timestamptz | 更新时间 |

### 迁移、索引与 pgvector

- 新增 `20260720_create_model_configs.sql`。
- 新增 `usage_type` 索引和 `(usage_type, is_default)` 索引。
- 不修改 `paper_embeddings.embedding VECTOR(768)`。
- 初版 embedding 配置必须为 768 维，避免向量空间不一致。

## 4.1 后端设计

| 类型 | 名称或路径 | 职责 |
| --- | --- | --- |
| route | `apps/api/app/api/routes/model_configs.py` | 配置管理 API |
| schema | `apps/api/app/schemas/model_configs.py` | 配置请求/响应结构 |
| service | `apps/api/app/services/models/provider_config_service.py` | 配置 CRUD、默认解析、密文解密 |
| model | `apps/api/app/db/models.py::ModelConfig` | ORM 模型 |

### route 边界

route 只负责参数接收、调用 service、统一错误响应。

### schema 校验

- `usage_type` 只允许 `chat`、`embedding`、`search`。
- embedding 维度在 service 中强制为 768。

### service 业务逻辑

- `resolve_embedding_provider_config` 返回 `EmbeddingProviderConfig`。
- `resolve_chat_provider_config` 返回 `ChatProviderConfig`。
- `resolve_web_search_config` 返回搜索配置。
- 真实 API Key 从 `api_key_ciphertext` 解密读取。
- 本地加密主密钥保存在 `storage/keys/model_config.key`，该文件已被 `.gitignore` 排除。

### 外部服务调用

- chat / embedding 继续走 LiteLLM。
- search 继续走 search service；初版 Brave 已接入，其他 provider 先提供配置预设，不承诺已完成搜索 adapter。

## 4.2 Agent / RAG / PDF / 引用设计

- RAG 检索和生成流程不改变。
- 检索与 embedding 入库必须使用同一 provider、model、dimension。
- 业务请求不携带 API Key，降低用户上传文献、草稿和密钥混合泄露风险。

## 5. 组件设计

| 组件名称 | 文件路径 | 职责 |
| --- | --- | --- |
| ModelSettingsPanel | `apps/web/src/features/settings/components/ModelSettingsPanel.tsx` | 设置页主界面 |
| LiteratureQaPanel | `apps/web/src/features/papers/components/LiteratureQaPanel.tsx` | 使用默认配置进行问答 |
| RetrievalQueryPanel | `apps/web/src/features/papers/components/RetrievalQueryPanel.tsx` | 使用默认 embedding 配置检索 |

## 5.1 文件变更清单

| 类型 | 路径 | 操作 | 用途 |
| --- | --- | --- | --- |
| 后端 route | `apps/api/app/api/routes/model_configs.py` | 新增 | 配置 API |
| 后端 schema | `apps/api/app/schemas/model_configs.py` | 新增 | 配置结构 |
| 后端 service | `apps/api/app/services/models/provider_config_service.py` | 新增 | 配置业务逻辑 |
| 后端 service | `apps/api/app/services/security/secret_crypto_service.py` | 新增 | API Key 加密/解密 |
| 数据库迁移 | `apps/api/app/db/migrations/20260720_create_model_configs.sql` | 新增 | 配置表 |
| 数据库迁移 | `apps/api/app/db/migrations/20260720_add_model_config_api_key_ciphertext.sql` | 新增 | API Key 密文字段 |
| 前端页面 | `apps/web/src/app/settings/page.tsx` | 新增 | 设置页 |
| 前端模块 | `apps/web/src/features/settings/*` | 新增 | 设置页 UI、服务、类型 |
| 业务面板 | `apps/web/src/features/papers/*` | 修改 | 移除业务 API Key 输入 |

## 6. hooks 设计

当前不新增自定义 hook，设置页直接在组件内管理局部表单状态。

## 7. service 设计

前端新增 `modelConfigService.ts` 封装 `/api/model-configs` 请求。

## 8. 类型设计

前端新增 `ModelConfig`、`ProviderCatalogItem` 等类型，统一 API 字段转换。

## 9. 表单校验

- provider、model 必填；非 Ollama 配置首次保存时 API Key 必填。
- embedding 配置固定 768 维。
- timeout 范围 5-180 秒。

## 10. 权限规则

初版本地单用户不新增登录权限。后续多用户时，`model_configs` 需增加用户或工作区边界。

## 11. 错误处理

- 缺少默认配置：返回 `MODEL_CONFIG_NOT_CONFIGURED`。
- 缺少数据库密文 Key：返回 `MODEL_CONFIG_API_KEY_MISSING`。
- 维度不支持：返回 `EMBEDDING_DIMENSION_UNSUPPORTED`。

## 12. 安全与隐私

### API Key 和环境变量

真实 API Key 只在设置页保存时短暂发送到本地后端，随后加密写入数据库。前端不回显明文，普通日志不记录密钥。

### 用户上传文件与草稿

本功能不改变文件上传和草稿处理。外部模型调用仍只发送任务所需最小上下文。

### 日志与外部模型发送内容

日志可记录 provider、model、用途、错误码、耗时，不记录 API Key、完整 prompt、论文全文。

## 13. 测试方案

- 后端：`uv run python -m compileall app`。
- 前端：`pnpm run lint`、`pnpm exec tsc --noEmit --incremental false`。
- 手工：执行迁移后访问 `/settings`，创建三类配置并设置默认，再验证资料库入库、检索、问答不需要输入 API Key。

## 14. 命名确认清单

- feature 分支：`feature/20260720-provider-settings`
- 功能目录：`AICoding/FeatureDocs/20260720-provider-settings`
- 数据表：`model_configs`
- 页面：`/settings`
- 后端 service：`provider_config_service.py`

## 15. 风险与取舍

- 固定 768 维会限制部分 embedding 模型，但能保障初版 pgvector 简洁稳定。
- 自定义 provider 只支持 OpenAI-compatible，舍弃少量非兼容 adapter，避免扩大实现风险。
- API Key 加密依赖本地 `storage/keys/model_config.key` 主密钥文件；该文件不能提交到 Git，丢失后无法解密已有密文。

## 16. 待确认问题

无。
