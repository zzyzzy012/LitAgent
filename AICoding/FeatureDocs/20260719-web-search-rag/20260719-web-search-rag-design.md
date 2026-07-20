# 联网搜索增强问答技术方案文档

## 1. 功能范围

在现有 `POST /api/retrieval/answers` 中增加可选 `web_search_config`。用户开启联网搜索时，后端调用 Brave Search 获取外部来源，并与本地文献 sources 合并后交给 chat 模型生成答案。

## 2. 页面路径设计

| 页面 | 路径 | 说明 |
| --- | --- | --- |
| 文献库 | `/papers` | 在现有问答面板中增加联网搜索配置 |

## 3. API 设计

| 方法 | 路径 | 说明 | 是否需要登录 |
| --- | --- | --- | --- |
| `POST` | `/api/retrieval/answers` | 增加联网搜索增强问答 | 否 |

### 请求新增字段

`web_search_config: WebSearchConfigRequest | null`

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `enabled` | bool | false | 是否启用联网搜索 |
| `provider` | string | `brave` | 第一版仅支持 Brave |
| `api_key` | string \| null | null | 临时 API Key，留空回退 `.env` |
| `query` | string \| null | null | 自定义搜索 query，留空使用用户问题 |
| `count` | int | 5 | 搜索结果数量，1-10 |
| `timeout_seconds` | int | 20 | 搜索超时，5-60 秒 |

### 响应调整

`sources` 支持两类：

- `source_type=uploaded_paper`
- `source_type=web_search`

## 4. 数据库设计

### 新增表

无。

### 修改表

无。

### 字段说明

不持久化搜索记录。联网来源仅在当次响应中返回。

### 迁移、索引与 pgvector

无数据库迁移、无索引变更、无 pgvector 变更。

### 来源追踪字段

联网来源返回：

- `source_id`
- `source_type`
- `title`
- `url`
- `source_name`
- `snippet`
- `accessed_at`

## 4.1 后端设计

| 类型 | 名称或路径 | 职责 |
| --- | --- | --- |
| schema | `apps/api/app/schemas/search.py` | 定义联网搜索配置和结果 schema |
| service | `apps/api/app/services/search/search_service.py` | 调用 Brave Search 并标准化结果 |
| route | `apps/api/app/api/routes/search.py` | 可选提供独立搜索调试 API |
| schema | `apps/api/app/schemas/qa.py` | 扩展问答请求和来源响应 |
| service | `apps/api/app/services/rag/answer_service.py` | 合并本地文献和联网搜索来源 |
| route | `apps/api/app/api/routes/retrieval.py` | 透传 `web_search_config` |
| main | `apps/api/app/main.py` | 注册 search router |

### route 边界

route 只做 schema 校验、调用 service、错误码转换。Brave API 细节只放在 search service。

### schema 校验

限制搜索 query 最大 400 字符、count 1-10、timeout 5-60 秒。

### service 业务逻辑

`search_service.py`：

1. 校验 provider 仅支持 `brave`。
2. API Key 优先使用请求级临时配置，未填写回退 `.env`。
3. 调用 Brave Web Search API。
4. 标准化结果为 `WebSearchResult`。
5. 不保存完整响应，不记录 API Key。

`answer_service.py`：

1. 先检索本地文献库。
2. 如果 `web_search_config.enabled=true`，调用 search service。
3. 将本地来源编号为 `P1/P2/...`，联网来源编号为 `W1/W2/...`。
4. prompt 中明确区分 `uploaded_paper` 和 `web_search`。
5. evidence map 校验 source id 必须来自本次 sources。

### 外部服务调用

第一版调用 Brave Search Web Search API。认证 header：`X-Subscription-Token`。搜索 query 支持 `site:`、`filetype:pdf` 等语法。

## 4.2 Agent / RAG / PDF / 引用设计

### Agent 步骤

第一版仍使用 service 内部可解释步骤，不新增 `agents/*` 编排。

### RAG 检索与来源保留

本地 RAG 来源保留 `paper_id`、`chunk_id`、页码、章节、解析质量。联网来源保留 URL、标题、来源、访问时间。

### PDF 解析质量标记

本地文献来源继续保留 `parse_quality`。联网搜索不解析 PDF 正文，仅返回搜索摘要和 URL。

### 引用校验与 evidence map

`source_type` 支持：

- `uploaded_paper`
- `web_search`
- `model_summary`

`web_search` 只能引用本次搜索 sources 中存在的 source id。

### 多模型 provider 策略

沿用现有 chat provider 配置，不新增模型 provider。

## 5. 组件设计

| 组件名 | 文件路径 | 职责 |
| --- | --- | --- |
| `LiteratureQaPanel` | `apps/web/src/features/papers/components/LiteratureQaPanel.tsx` | 增加联网搜索开关和配置 |

## 5.1 文件变更清单

| 类型 | 路径 | 操作 | 用途 |
| --- | --- | --- | --- |
| 文档 | `AICoding/FeatureDocs/20260719-web-search-rag/*` | 新增 | 记录本需求 |
| 后端 schema | `apps/api/app/schemas/search.py` | 新增 | 联网搜索 schema |
| 后端 schema | `apps/api/app/schemas/qa.py` | 修改 | 问答请求和来源响应支持 web search |
| 后端 service | `apps/api/app/services/search/search_service.py` | 新增 | Brave Search 调用和结果标准化 |
| 后端 service | `apps/api/app/services/rag/answer_service.py` | 修改 | 合并本地和联网来源 |
| 后端 route | `apps/api/app/api/routes/search.py` | 新增 | 独立搜索调试入口 |
| 后端 route | `apps/api/app/api/routes/retrieval.py` | 修改 | 问答入口透传搜索配置 |
| 后端 main | `apps/api/app/main.py` | 修改 | 注册 search router |
| 前端 types | `apps/web/src/features/papers/types/search.ts` | 新增 | 搜索配置和结果类型 |
| 前端 types | `apps/web/src/features/papers/types/qa.ts` | 修改 | 问答请求和来源类型支持 web search |
| 前端 service | `apps/web/src/features/papers/services/searchService.ts` | 新增 | 独立搜索 API 封装 |
| 前端 service | `apps/web/src/features/papers/services/qaService.ts` | 修改 | 透传 web search 配置 |
| 前端组件 | `apps/web/src/features/papers/components/LiteratureQaPanel.tsx` | 修改 | 增加联网搜索 UI |

## 6. hooks 设计

第一版不新增 hook。

## 7. service 设计

| service | 文件路径 | 职责 |
| --- | --- | --- |
| `search_web_sources` | `apps/api/app/services/search/search_service.py` | 调用 Brave Search |
| `answer_literature_question` | `apps/api/app/services/rag/answer_service.py` | 混合来源问答 |

## 8. 类型设计

| 类型名 | 文件路径 | 用途 |
| --- | --- | --- |
| `WebSearchConfigRequest` | `apps/api/app/schemas/search.py` | 搜索配置 |
| `WebSearchResultResponse` | `apps/api/app/schemas/search.py` | 搜索结果 |
| `AnswerSourceResponse` | `apps/api/app/schemas/qa.py` | 支持 union-like 来源字段 |

## 9. 表单校验

- Brave API Key 可为空，空时回退 `.env`。
- 搜索 query 最大 400 字符。
- count 1-10。
- timeout 5-60 秒。

## 10. 权限规则

本地单用户版本不新增登录权限。搜索 query 不应包含完整论文、完整草稿或完整 prompt。

## 11. 错误处理

| 错误码 | 场景 | HTTP |
| --- | --- | --- |
| `WEB_SEARCH_PROVIDER_NOT_CONFIGURED` | 未配置 API Key | 400 |
| `WEB_SEARCH_PROVIDER_UNSUPPORTED` | provider 不支持 | 400 |
| `WEB_SEARCH_PROVIDER_FAILED` | Brave 调用失败 | 502 |
| `WEB_SEARCH_RESPONSE_INVALID` | Brave 响应格式异常 | 502 |

## 12. 安全与隐私

### API Key 和环境变量

Brave API Key 可临时请求级传入，未传时从 `.env` 回退。API Key 不落库、不回显、不写普通日志。

### 用户上传文件与草稿

联网搜索只发送搜索 query，不发送完整论文、完整草稿或完整 prompt。

### 日志与外部模型发送内容

普通日志不得记录完整 query、完整 Brave 响应、完整 prompt 或 API Key。

## 13. 测试方案

### 前端验证

- 联网搜索开关可切换。
- 开启后显示配置项。
- 问答请求 payload 包含 `web_search_config`。

### 后端 API 验证

- provider 未配置返回稳定错误。
- 联网搜索关闭时行为不变。
- 联网搜索开启时 sources 包含 `web_search`。

### 数据库验证

无数据库变更。

### Agent / RAG / 引用验证

- evidence map 中 `web_search` 来源 ID 必须存在。
- 搜索结果为空时不虚构来源。

### 安全隐私验证

- API Key 不回显。
- 搜索 query 不包含完整论文或完整 prompt。

## 14. 命名确认清单

- 功能短名：`20260719-web-search-rag`
- 分支名：`feature/20260719-web-search-rag`
- API：`POST /api/retrieval/answers`
- 可选调试 API：`POST /api/search/web`
- service：`search_service.py`
- provider：`brave`

## 15. 风险与取舍

- 不保存搜索历史，刷新后无法复现同批搜索结果；但实现快、隐私风险低。
- 不抓网页全文，答案只能基于搜索摘要和 URL，政策细节仍需用户打开原文复核。
- 不自动判断是否需要搜索，避免额外模型调用和误判。

## 16. 待确认问题

用户已确认方案。
