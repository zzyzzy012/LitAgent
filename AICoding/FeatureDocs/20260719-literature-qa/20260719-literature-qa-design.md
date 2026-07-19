# 文献问答技术方案文档

## 1. 功能范围

在现有向量检索能力上新增问答生成层。系统先调用 `query_relevant_chunks` 检索资料库，再调用 chat provider 基于检索片段生成答案，并返回 sources、evidence map 和 limitations。

## 2. 页面路径设计

| 页面 | 路径 | 说明 |
| --- | --- | --- |
| 文献库 | `/papers` | 在现有文献库页面增加 AI 问答面板 |

## 3. API 设计

| 方法 | 路径 | 说明 | 是否需要登录 |
| --- | --- | --- | --- |
| `POST` | `/api/retrieval/answers` | 基于文献检索结果生成问答答案 | 否 |

请求 schema：`LiteratureAnswerRequest`

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `question` | string | 无 | 用户问题，2-1000 字符 |
| `paper_ids` | list[string] \| null | null | 限定文献范围 |
| `top_k` | int | 8 | 检索片段数量，1-20 |
| `embedding_provider_config` | `EmbeddingProviderConfigRequest` | 无 | query embedding provider 配置，可携带临时 API Key |
| `chat_provider_config` | `ChatProviderConfigRequest` | 无 | chat provider 配置，可携带临时 API Key |

响应 schema：`LiteratureAnswerResponse`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `question` | string | 用户问题 |
| `answer` | string | AI 答案 |
| `sources` | list[`AnswerSourceResponse`] | 可追踪来源 |
| `evidence_map` | list[`EvidenceMapItemResponse`] | 关键观点与来源绑定 |
| `limitations` | list[string] | 证据不足或复核提示 |
| `retrieval` | `AnswerRetrievalMetadataResponse` | 检索元信息 |

## 4. 数据库设计

### 新增表

无。

### 修改表

无。

### 字段说明

复用 `paper_chunks` 和 `paper_embeddings` 的来源字段。

### 迁移、索引与 pgvector

不新增迁移和索引。继续使用现有 pgvector cosine distance 检索。

### 来源追踪字段

返回来源必须保留：

- `source_id`
- `paper_id`
- `chunk_id`
- `chunk_index`
- `section_title`
- `source_page_start`
- `source_page_end`
- `parse_quality`
- `score`

## 4.1 后端设计

| 类型 | 名称或路径 | 职责 |
| --- | --- | --- |
| schema | `apps/api/app/schemas/qa.py` | 问答请求、响应和来源结构 |
| service | `apps/api/app/services/llm/model_provider_service.py` | 新增 chat provider 配置、请求级 API Key 和 LiteLLM chat 调用 |
| service | `apps/api/app/services/rag/answer_service.py` | 检索、上下文构造、答案生成、来源校验 |
| route | `apps/api/app/api/routes/retrieval.py` | 新增 `/answers` API |

### route 边界

route 只做 schema 校验、provider 配置归一化、调用 service 和错误码转换。

### schema 校验

Pydantic 限制问题长度、`top_k` 范围和 provider 配置长度。前端对应 TypeScript 类型做字段转换。

### service 业务逻辑

`answer_service.py` 步骤：

1. 调用现有 `query_relevant_chunks`。
2. 将 chunk 转为稳定 `S1/S2/...` 来源编号。
3. 如果无来源，返回固定提示，不调用 chat provider 编造。
4. 构造带来源编号的最小上下文。
5. 调用 `generate_chat_completion`。
6. 尝试解析 JSON 输出。
7. 校验 evidence map 中的 source id 必须来自本次检索。
8. 返回 answer、sources、evidence map、limitations 和 retrieval metadata。

### 外部服务调用

- embedding provider：发送用户问题。
- chat provider：发送用户问题和检索到的 chunk 摘要。
- API Key 优先使用请求级临时配置；未传时回退到后端 `.env`。
- 请求级 API Key 不落库、不返回、不写普通日志。
- 不做 retry、fallback、成本统计。
- timeout 使用请求配置，5-180 秒。

## 4.2 Agent / RAG / PDF / 引用设计

### Agent 步骤

第一版不新增 `agents/*` 编排，采用 service 内部可解释步骤实现单轮 RAG QA。

### RAG 检索与来源保留

检索结果来自 `paper_embeddings` join `paper_chunks`，必须保留 `paper_id`、`chunk_id`、页码、章节、解析质量和相似度分数。

### PDF 解析质量标记

`parse_quality` 进入来源列表，并提示用户低质量解析可能影响答案可靠性。

### 引用校验与 evidence map

evidence map 结构：

| 字段 | 说明 |
| --- | --- |
| `claim` | 生成的关键观点 |
| `source_type` | 第一版固定 `uploaded_paper` |
| `source_ids` | `S1/S2/...` |
| `confidence` | `high/medium/low` |
| `note` | 证据边界 |

### 多模型 provider 策略

通过 LiteLLM chat completion 调用模型。第一版不做 fallback、retry、成本统计和多 provider 路由。

## 5. 组件设计

| 组件名 | 文件路径 | 职责 |
| --- | --- | --- |
| `LiteratureQaPanel` | `apps/web/src/features/papers/components/LiteratureQaPanel.tsx` | 输入问题、调用问答 API、展示答案与来源 |

## 5.1 文件变更清单

| 类型 | 路径 | 操作 | 用途 |
| --- | --- | --- | --- |
| 文档 | `AICoding/FeatureDocs/20260719-literature-qa/*` | 新增 | 记录需求、方案、任务、自检 |
| 后端 schema | `apps/api/app/schemas/qa.py` | 新增 | 问答 API schema |
| 后端 service | `apps/api/app/services/llm/model_provider_service.py` | 修改 | 新增 chat provider 调用和请求级 API Key 支持 |
| 后端 service | `apps/api/app/services/rag/answer_service.py` | 新增 | RAG 问答业务逻辑 |
| 后端 route | `apps/api/app/api/routes/retrieval.py` | 修改 | 新增问答 API |
| 前端 types | `apps/web/src/features/papers/types/qa.ts` | 新增 | 问答类型 |
| 前端 service | `apps/web/src/features/papers/services/qaService.ts` | 新增 | 问答 API 封装 |
| 前端组件 | `apps/web/src/features/papers/components/LiteratureQaPanel.tsx` | 新增 | 问答 UI |
| 前端页面 | `apps/web/src/app/papers/page.tsx` | 修改 | 挂载问答面板 |

## 6. hooks 设计

第一版不新增 hook。组件内部管理局部请求状态。

## 7. service 设计

| service | 文件路径 | 职责 |
| --- | --- | --- |
| `generate_chat_completion` | `apps/api/app/services/llm/model_provider_service.py` | 统一 chat provider 调用 |
| `answer_literature_question` | `apps/api/app/services/rag/answer_service.py` | RAG 问答 |
| `answerLiteratureQuestion` | `apps/web/src/features/papers/services/qaService.ts` | 前端 API 封装 |

## 8. 类型设计

| 类型名 | 文件路径 | 用途 |
| --- | --- | --- |
| `LiteratureAnswerRequest` | `apps/api/app/schemas/qa.py` | 后端请求 |
| `LiteratureAnswerResponse` | `apps/api/app/schemas/qa.py` | 后端响应 |
| `LiteratureAnswerResponse` | `apps/web/src/features/papers/types/qa.ts` | 前端响应 |

## 9. 表单校验

- `question`：2-1000 字符。
- `top_k`：1-20。
- provider/model：非空。
- timeout：5-180 秒。

## 10. 权限规则

本地单用户版本不新增登录权限。后端只基于数据库记录检索，不接受或返回本地文件路径。

## 11. 错误处理

| 错误码 | 场景 | HTTP |
| --- | --- | --- |
| `CHAT_PROVIDER_NOT_CONFIGURED` | chat provider 未配置 | 400 |
| `CHAT_PROVIDER_FAILED` | chat provider 调用失败 | 502 |
| `ANSWER_GENERATION_FAILED` | 问答生成失败 | 500 |
| `RETRIEVAL_QUERY_EMPTY` | 问题为空 | 400 |
| `DATABASE_UNAVAILABLE` | 数据库不可用 | 503 |

## 12. 安全与隐私

### API Key 和环境变量

API Key 支持两种模式：

- 用户在前端临时填写，随本次请求发送到后端。
- 用户未填写时，后端从 `.env` 读取。

两种模式都不落库、不返回给前端、不写普通日志。第一版不做持久化保存。

### 用户上传文件与草稿

chat provider 会收到用户问题和检索到的文献 chunk。不会发送整篇 PDF、完整资料库、本地文件路径或论文草稿。

### 日志与外部模型发送内容

普通日志不得记录完整 chunk、完整 prompt、完整 answer、API Key 或数据库连接串。

## 13. 测试方案

### 前端验证

- `/papers` 页面展示问答面板。
- 问题过短时前端提示。
- 成功响应时展示答案、sources、evidence map 和 limitations。

### 后端 API 验证

- schema 能加载。
- 未配置 provider 时返回稳定错误。
- 检索为空时不调用 chat 生成事实性答案。

### 数据库验证

不新增数据库变更。检索仍需返回来源字段。

### Agent / RAG / 引用验证

- evidence map 的 source id 必须来自本次 sources。
- 检索不足时不生成无来源事实。
- 不生成 DOI、作者、年份等无来源字段。

### 安全隐私验证

- 前端只在用户填写时发送临时 API Key，响应不回显 API Key。
- 响应不包含本地绝对路径。
- 普通日志不包含完整 prompt。

## 14. 命名确认清单

- 功能短名：`20260719-literature-qa`
- 分支名：`feature/20260719-literature-qa`
- API：`POST /api/retrieval/answers`
- schema：`qa.py`
- service：`answer_service.py`
- 组件：`LiteratureQaPanel`

## 15. 风险与取舍

- 不保存问答历史，第一版更简单，但用户刷新后看不到历史记录。
- 不做 rerank，答案质量依赖 embedding 检索质量。
- chat provider 会接收检索片段，需要在 UI 中提示云端模型隐私边界。
- 模型可能不严格输出 JSON，因此后端要做格式校验和可理解错误。

## 16. 待确认问题

用户已确认进入开发。
