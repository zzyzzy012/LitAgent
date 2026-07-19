# 向量入库与文献检索技术方案文档

## 1. 功能范围

本功能实现文献 chunk 的 embedding 入库和用户问题的向量检索。第一版通过 `.env` 配置云端 embedding provider，使用 LiteLLM 做 provider 抽象，使用 PostgreSQL + pgvector 保存和检索向量。

本阶段不调用 chat 模型生成回答，只返回可追踪的相关文献片段。

## 2. 页面路径设计

| 页面 | 路径 | 说明 |
| --- | --- | --- |
| 资料库 | `/papers` | 在资料库中触发 embedding 入库，并输入问题检索相关片段 |

## 3. API 设计

| 方法 | 路径 | 说明 | 是否需要登录 |
| --- | --- | --- | --- |
| `POST` | `/api/papers/{paper_id}/embeddings` | 为单篇文献的 chunks 生成 embedding 并入库 | 否 |
| `POST` | `/api/retrieval/query` | 根据用户问题检索相关 chunk | 否 |

### `POST /api/papers/{paper_id}/embeddings`

请求体：无。

响应：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `paper_id` | string | 文献 ID |
| `embedded_count` | int | 成功写入向量数量 |
| `skipped_count` | int | 跳过数量 |
| `embedding_model` | string | embedding 模型 |
| `embedding_dimension` | int | 向量维度 |
| `model_provider` | string | provider 名称 |

### `POST /api/retrieval/query`

请求：

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `query` | string | 无 | 用户问题 |
| `paper_ids` | list[string] \| null | null | 限定检索文献，null 表示全库 |
| `top_k` | int | 8 | 返回数量，最大 20 |

响应：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `query` | string | 用户问题 |
| `results` | list | 检索结果 |
| `embedding_model` | string | query embedding 模型 |
| `embedding_dimension` | int | query embedding 维度 |
| `model_provider` | string | provider 名称 |

每条 result 必须包含：

- `paper_id`
- `chunk_id`
- `chunk_index`
- `chunk_text`
- `section_title`
- `source_page_start`
- `source_page_end`
- `parse_quality`
- `score`
- `embedding_model`
- `model_provider`

## 4. 数据库设计

### 新增表

`paper_embeddings`

| 字段 | 类型 | 是否可空 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `id` | VARCHAR(36) | 否 | 无 | 主键 |
| `paper_id` | VARCHAR(36) | 否 | 无 | 关联 `papers.id` |
| `chunk_id` | VARCHAR(36) | 否 | 无 | 关联 `paper_chunks.id` |
| `embedding` | VECTOR | 否 | 无 | pgvector 向量 |
| `embedding_model` | VARCHAR(120) | 否 | 无 | embedding 模型 |
| `embedding_dimension` | INTEGER | 否 | 无 | 向量维度 |
| `model_provider` | VARCHAR(80) | 否 | 无 | provider 名称 |
| `created_at` | TIMESTAMPTZ | 否 | `NOW()` | 创建时间 |
| `updated_at` | TIMESTAMPTZ | 否 | `NOW()` | 更新时间 |

### 修改表

无。

### 字段说明

- `paper_id` 用于限定单篇或多篇文献检索。
- `chunk_id` 是后续引用追踪和 evidence map 的核心来源 ID。
- `embedding_model`、`embedding_dimension`、`model_provider` 防止不同模型和不同维度向量混用。

### 迁移、索引与 pgvector

新增迁移：`apps/api/app/db/migrations/20260719_create_paper_embeddings.sql`

建议 SQL：

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS paper_embeddings (
  id VARCHAR(36) PRIMARY KEY,
  paper_id VARCHAR(36) NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
  chunk_id VARCHAR(36) NOT NULL REFERENCES paper_chunks(id) ON DELETE CASCADE,
  embedding VECTOR(768) NOT NULL,
  embedding_model VARCHAR(120) NOT NULL,
  embedding_dimension INTEGER NOT NULL,
  model_provider VARCHAR(80) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_paper_embeddings_chunk_model UNIQUE (chunk_id, embedding_model, model_provider)
);
```

第一版推荐默认维度 `768`，适合 Jina 或 Gemini 部分 embedding 模型；最终维度必须和 `.env` 中 `LITAGENT_EMBEDDING_DIMENSION` 一致。若用户选择 1536 维模型，迁移中的 vector 维度必须同步调整，不能混用。

索引：

```sql
CREATE INDEX IF NOT EXISTS ix_paper_embeddings_paper_id ON paper_embeddings (paper_id);
CREATE INDEX IF NOT EXISTS ix_paper_embeddings_chunk_id ON paper_embeddings (chunk_id);
CREATE INDEX IF NOT EXISTS ix_paper_embeddings_vector
  ON paper_embeddings USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);
```

相似度算法：cosine distance。

查询排序：`embedding <=> query_embedding` 升序，API 返回 `score = 1 - distance`。

### 来源追踪字段

检索结果必须从 `paper_embeddings` join `paper_chunks`，返回 `paper_id`、`chunk_id`、页码、章节、chunk 顺序和 `parse_quality`。

## 4.1 后端设计

| 类型 | 名称或路径 | 职责 |
| --- | --- | --- |
| route | `apps/api/app/api/routes/papers.py` | 增加单篇文献 embedding 入库入口 |
| route | `apps/api/app/api/routes/retrieval.py` | 新增检索 API |
| schema | `apps/api/app/schemas/retrieval.py` | 定义入库和检索请求/响应 |
| db model | `apps/api/app/db/models.py` | 新增 `PaperEmbedding` 模型 |
| migration | `apps/api/app/db/migrations/20260719_create_paper_embeddings.sql` | 新增 embedding 表和索引 |
| service | `apps/api/app/services/llm/model_provider_service.py` | 统一读取 provider 配置并调用 LiteLLM |
| service | `apps/api/app/services/rag/embedding_service.py` | chunk embedding 生成和入库 |
| service | `apps/api/app/services/rag/retrieval_service.py` | query embedding 和 pgvector 检索 |
| config | `apps/api/app/core/config.py` | 新增 embedding/chat provider 配置 |
| main | `apps/api/app/main.py` | 注册 retrieval router |

### route 边界

- route 只做入口、schema 校验、调用 service 和响应转换。
- route 不直接调用 LiteLLM，不直接拼接复杂 SQL。
- provider 错误、数据库错误、资源状态错误统一转换为稳定错误码。

### schema 校验

建议新增：

| schema | 用途 |
| --- | --- |
| `PaperEmbeddingBuildResponse` | 单篇文献向量入库响应 |
| `RetrievalQueryRequest` | 用户问题检索请求 |
| `RetrievalQueryResponse` | 检索响应 |
| `RetrievedChunkResponse` | 单条相关 chunk |

### service 业务逻辑

`model_provider_service.py`

- 读取 `.env` 中 embedding provider 配置。
- 使用 LiteLLM 调用 embedding API。
- 校验返回维度。
- 不记录 API Key、完整 chunk 文本或完整 query。

`embedding_service.py`

- 读取已解析并已切分文献的 `paper_chunks`。
- 对 chunk 文本批量生成 embedding。
- 写入 `paper_embeddings`。
- 对同一 `chunk_id + embedding_model + model_provider` 使用替换或跳过策略。第一版建议先删除同一文献同一模型旧 embedding 后重建。

`retrieval_service.py`

- 将用户问题生成 query embedding。
- 使用 pgvector cosine distance 检索。
- 返回 chunk 文本和来源字段。
- 检索不足时返回空列表，不调用 chat 模型补全事实。

### 外部服务调用

本阶段会调用云端 embedding provider。

provider 配置建议：

```txt
LITAGENT_EMBEDDING_PROVIDER=jina|gemini|openai-compatible
LITAGENT_EMBEDDING_API_KEY=...
LITAGENT_EMBEDDING_BASE_URL=...
LITAGENT_EMBEDDING_MODEL=...
LITAGENT_EMBEDDING_DIMENSION=768
LITAGENT_EMBEDDING_TIMEOUT_SECONDS=30

LITAGENT_CHAT_PROVIDER=...
LITAGENT_CHAT_API_KEY=...
LITAGENT_CHAT_BASE_URL=...
LITAGENT_CHAT_MODEL=...
```

第一版只使用 embedding 配置；chat 配置只预留字段，不调用。

## 4.2 Agent / RAG / PDF / 引用设计

### Agent 步骤

本阶段不新增 Agent 编排。

### RAG 检索与来源保留

检索流程：

1. 校验 query 长度和 `top_k`。
2. 调用 embedding provider 生成 query embedding。
3. 在 `paper_embeddings` 中按 cosine distance 检索。
4. join `paper_chunks` 返回来源片段。
5. 如果结果为空，提示缺少依据。

### PDF 解析质量标记

检索结果返回 `paper_chunks.parse_quality`。后续生成回答时必须参考该质量字段。

### 引用校验与 evidence map

本阶段不生成 evidence map，但返回字段足以构建：

```txt
source_type: uploaded_paper
paper_id
chunk_id
page_start
page_end
section_title
score
```

### 多模型 provider 策略

- 第一版 provider 抽象通过 LiteLLM Python SDK 实现。
- embedding 和 chat provider 分离配置。
- 第一版只调用 embedding provider。
- 不做 fallback、retry、成本统计和预算控制。
- 后续可升级为 LiteLLM Proxy Server，以支持统一网关、限流、预算和 provider 路由。

## 5. 组件设计

| 组件名 | 文件路径 | 职责 |
| --- | --- | --- |
| `PaperUploadPanel` | `apps/web/src/features/papers/components/PaperUploadPanel.tsx` | 增加单篇文献向量入库入口 |
| `RetrievalQueryPanel` | `apps/web/src/features/papers/components/RetrievalQueryPanel.tsx` | 输入问题并展示相关片段 |

## 5.1 文件变更清单

| 类型 | 路径 | 操作 | 用途 |
| --- | --- | --- | --- |
| 文档 | `AICoding/FeatureDocs/20260719-retrieval-embeddings/*` | 新增 | 记录需求、方案、任务和自检 |
| 后端 config | `apps/api/app/core/config.py` | 修改 | 新增 provider 配置 |
| 后端 db | `apps/api/app/db/models.py` | 修改 | 新增 `PaperEmbedding` 模型 |
| 后端 migration | `apps/api/app/db/migrations/20260719_create_paper_embeddings.sql` | 新增 | 新增 embedding 表和索引 |
| 后端 schema | `apps/api/app/schemas/retrieval.py` | 新增 | 检索和入库响应 schema |
| 后端 route | `apps/api/app/api/routes/papers.py` | 修改 | 新增文献 embedding 入库 API |
| 后端 route | `apps/api/app/api/routes/retrieval.py` | 新增 | 新增 query 检索 API |
| 后端 main | `apps/api/app/main.py` | 修改 | 注册 retrieval router |
| 后端 service | `apps/api/app/services/llm/model_provider_service.py` | 新增 | LiteLLM provider 调用封装 |
| 后端 service | `apps/api/app/services/rag/embedding_service.py` | 新增 | chunk embedding 入库 |
| 后端 service | `apps/api/app/services/rag/retrieval_service.py` | 新增 | pgvector 检索 |
| 前端 types | `apps/web/src/features/papers/types/retrieval.ts` | 新增 | 检索相关类型 |
| 前端 service | `apps/web/src/features/papers/services/retrievalService.ts` | 新增 | 前端检索 API 封装 |
| 前端组件 | `apps/web/src/features/papers/components/PaperUploadPanel.tsx` | 修改 | 增加向量入库按钮 |
| 前端组件 | `apps/web/src/features/papers/components/RetrievalQueryPanel.tsx` | 新增 | 检索输入与结果列表 |

## 6. hooks 设计

第一版不新增 hook。若后续检索状态复杂，再拆分 `useRetrievalQuery`。

## 7. service 设计

| service | 文件路径 | 职责 |
| --- | --- | --- |
| `model_provider_service.py` | `apps/api/app/services/llm/model_provider_service.py` | 统一 provider 配置和 LiteLLM 调用 |
| `embedding_service.py` | `apps/api/app/services/rag/embedding_service.py` | 文献 chunk 向量入库 |
| `retrieval_service.py` | `apps/api/app/services/rag/retrieval_service.py` | query 向量化和 pgvector 检索 |
| `retrievalService.ts` | `apps/web/src/features/papers/services/retrievalService.ts` | 前端检索 API |

## 8. 类型设计

| 类型名 | 文件路径 | 用途 |
| --- | --- | --- |
| `PaperEmbeddingBuildResponse` | `apps/api/app/schemas/retrieval.py` | 后端入库响应 |
| `RetrievalQueryRequest` | `apps/api/app/schemas/retrieval.py` | 后端检索请求 |
| `RetrievedChunkResponse` | `apps/api/app/schemas/retrieval.py` | 后端检索结果项 |
| `RetrievalQueryResponse` | `apps/api/app/schemas/retrieval.py` | 后端检索响应 |
| `RetrievalResult` | `apps/web/src/features/papers/types/retrieval.ts` | 前端检索结果 |

## 9. 表单校验

用户问题：

- 去除首尾空白。
- 最小 2 个字符。
- 最大 1000 个字符。

`top_k`：

- 最小 1。
- 最大 20。

`paper_ids`：

- 可为空。
- 非空时必须是字符串数组。

## 10. 权限规则

当前本地单用户版本不新增登录权限。

后端不能接受前端传入文件路径，只能基于数据库记录检索 `paper_chunks` 和 `paper_embeddings`。

## 11. 错误处理

| 错误码 | 场景 | HTTP |
| --- | --- | --- |
| `EMBEDDING_PROVIDER_NOT_CONFIGURED` | 未配置 embedding provider | 400 |
| `EMBEDDING_PROVIDER_FAILED` | provider 调用失败 | 502 |
| `EMBEDDING_DIMENSION_MISMATCH` | 返回向量维度不符合配置 | 500 |
| `PAPER_NOT_FOUND` | 文献不存在 | 404 |
| `PAPER_NOT_PARSED` | 文献未解析 | 400 |
| `PAPER_CHUNKS_NOT_FOUND` | 文献没有可入库 chunk | 400 |
| `RETRIEVAL_QUERY_EMPTY` | 用户问题为空 | 400 |
| `DATABASE_UNAVAILABLE` | 数据库不可用或迁移未执行 | 503 |

## 12. 安全与隐私

### API Key 和环境变量

- API Key 只从后端 `.env` 读取。
- 前端不接触 provider API Key、数据库连接串或本地绝对路径。
- 日志不得打印 API Key、base_url 中的凭证、完整 chunk 文本或完整用户 query。

### 用户上传文件与草稿

本阶段会将 `paper_chunks.chunk_text` 和用户 query 发送给 embedding provider。产品层面必须提示：使用云端 provider 时，文献片段和问题会发送到对应 provider。

### 日志与外部模型发送内容

日志可记录：

- provider
- model
- embedding_dimension
- paper_id
- chunk 数量
- top_k
- 错误码
- 耗时

日志不得记录：

- API Key
- 完整 chunk 文本
- 完整 query
- 完整论文正文
- 本地绝对路径

## 13. 测试方案

### 前端验证

- `/papers` 页面显示向量入库入口和检索面板。
- 未配置 provider 时展示可理解错误。
- 检索成功时展示 chunk 来源、页码、章节和分数。

### 后端 API 验证

- 未配置 provider 调用入库返回 `EMBEDDING_PROVIDER_NOT_CONFIGURED`。
- 已解析且已切分文献入库成功。
- 未解析文献入库失败。
- query 检索返回稳定来源字段。
- `top_k` 超限被 schema 拦截。

### 数据库验证

- 迁移创建 `paper_embeddings`。
- `paper_embeddings` 保留 `paper_id`、`chunk_id`、模型、维度和 provider。
- pgvector cosine distance 查询可执行。
- 不同维度 embedding 不被混用。

### Agent / RAG / 引用验证

- 检索结果保留 `paper_id`、`chunk_id`、页码、章节。
- 检索不足时不生成事实性回答。
- 不存在虚构引用、作者、年份、DOI 或数据来源。

### 安全隐私验证

- 前端 bundle 不包含 API Key。
- API 响应不包含本地绝对路径。
- 日志不包含完整 chunk、完整 query、完整 prompt 或密钥。

## 14. 命名确认清单

- 功能短名：`20260719-retrieval-embeddings`
- 分支名：`feature/20260719-retrieval-embeddings`
- 新表：`paper_embeddings`
- 迁移：`20260719_create_paper_embeddings.sql`
- API：`POST /api/papers/{paper_id}/embeddings`
- API：`POST /api/retrieval/query`
- route：`retrieval.py`
- schema：`retrieval.py`
- service：`model_provider_service.py`
- service：`embedding_service.py`
- service：`retrieval_service.py`
- 前端组件：`RetrievalQueryPanel`

## 15. 风险与取舍

- 第一版 `.env` 配置最简单，但用户无法在 UI 中管理 Key；设置页和加密存储后续单独做。
- 云端 embedding 会发送 chunk 文本和 query 给 provider，需要明确提示隐私边界。
- 固定 pgvector 维度要求先确认 embedding 模型；后续换模型可能需要新表、重建索引或迁移。
- 不做 rerank，检索准确性依赖 embedding 模型和 chunk 质量。
- 不做 chat 生成，用户只能看到相关片段，但这能先保证来源稳定。

## 16. 待确认问题

- 第一版默认 embedding provider 选 Gemini、Jina，还是 OpenAI-compatible 自定义端点。
- 第一版 `embedding_dimension` 使用多少维。
- 是否允许新增 `paper_embeddings` 表、迁移和 pgvector 索引。
- 是否允许新增上述文件清单。
- 是否确认进入 Executor Mode 后创建分支 `feature/20260719-retrieval-embeddings`。
