# 技术方案文档

## 1. 功能范围

在首页新增全局资料库问答会话能力。后端新增会话 API 和持久化 service，复用现有 RAG 问答、联网搜索、evidence map 生成能力。

## 2. 页面路径设计

| 页面 | 路径 | 说明 |
| --- | --- | --- |
| 首页问答工作台 | `/` | 左侧会话列表，中间消息流和输入区 |

## 3. API 设计

| 方法 | 路径 | 说明 | 是否需要登录 |
| --- | --- | --- | --- |
| GET | `/api/qa-conversations` | 获取会话列表 | 否 |
| POST | `/api/qa-conversations` | 创建新会话 | 否 |
| GET | `/api/qa-conversations/{conversation_id}` | 获取会话详情和消息 | 否 |
| PATCH | `/api/qa-conversations/{conversation_id}` | 重命名会话 | 否 |
| DELETE | `/api/qa-conversations/{conversation_id}` | 删除会话及其消息 | 否 |
| POST | `/api/qa-conversations/{conversation_id}/messages` | 提交问题并生成 AI 回答 | 否 |

## 4. 数据库设计

### 新增表

- `qa_conversations`
- `qa_messages`
- `qa_message_sources`
- `qa_message_evidence_items`

### 修改表

不修改已有表。

### 字段说明

`qa_conversations`：

| 字段 | 类型 | 可空 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| id | varchar(36) | 否 | 无 | 主键 |
| title | varchar(200) | 否 | 无 | 会话标题 |
| status | varchar(32) | 否 | active | 会话状态 |
| created_at | timestamptz | 否 | now() | 创建时间 |
| updated_at | timestamptz | 否 | now() | 更新时间 |
| last_message_at | timestamptz | 是 | null | 最近消息时间 |

`qa_messages`：

| 字段 | 类型 | 可空 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| id | varchar(36) | 否 | 无 | 主键 |
| conversation_id | varchar(36) | 否 | 无 | 所属会话 |
| role | varchar(20) | 否 | 无 | user / assistant |
| content | text | 否 | 无 | 消息正文 |
| status | varchar(32) | 否 | completed | completed / generating / failed |
| web_search_enabled | boolean | 否 | false | 是否启用联网搜索 |
| web_search_query | text | 是 | null | 实际搜索 query，开启时等于用户问题 |
| top_k | integer | 是 | null | RAG top_k |
| embedding_config_id | varchar(36) | 是 | null | embedding 配置 |
| chat_config_id | varchar(36) | 是 | null | chat 配置 |
| retrieval_metadata | jsonb | 是 | null | 检索元数据 |
| limitations | jsonb | 是 | null | 复核提示 |
| error_code | varchar(64) | 是 | null | 错误码 |
| error_message | text | 是 | null | 友好错误 |
| created_at | timestamptz | 否 | now() | 创建时间 |
| updated_at | timestamptz | 否 | now() | 更新时间 |

`qa_message_sources` 保存 AI 消息来源快照，字段覆盖现有 `AnswerSource`。

`qa_message_evidence_items` 保存 AI 消息 evidence map 快照。

### 迁移、索引与 pgvector

- 新增迁移 `20260720_create_qa_conversations.sql`。
- 不新增 pgvector 字段。
- 新增常用查询索引：
  - `ix_qa_conversations_updated_at`
  - `ix_qa_messages_conversation_id`
  - `ix_qa_message_sources_message_id`
  - `ix_qa_message_evidence_items_message_id`

### 来源追踪字段

`qa_message_sources` 保留 `paper_id`、`chunk_id`、`chunk_index`、`section_title`、页码、解析质量、URL、标题、访问时间等字段，确保历史回答刷新后仍可复核。

## 4.1 后端设计

| 类型 | 名称或路径 | 职责 |
| --- | --- | --- |
| route | `apps/api/app/api/routes/qa_conversations.py` | 会话 API 入口 |
| schema | `apps/api/app/schemas/qa_conversations.py` | 请求和响应契约 |
| service | `apps/api/app/services/rag/conversation_service.py` | 会话创建、消息生成、来源持久化 |
| model | `apps/api/app/db/models.py` | 新增 ORM 模型 |
| migration | `apps/api/app/db/migrations/20260720_create_qa_conversations.sql` | 新增会话表 |

### route 边界

route 只负责参数接收、调用 service、转换异常为 HTTP 响应。

### schema 校验

请求体使用 Pydantic 校验问题长度、top_k 范围和联网搜索开关。

### service 业务逻辑

service 负责创建会话、读取会话列表、读取会话详情、提交用户问题、调用现有 `answer_literature_question`、保存 AI 回答与来源快照。

### 外部服务调用

外部模型和联网搜索仍走现有 provider service 和 search service。联网搜索 query 由 service 固定为用户问题。

## 4.2 Agent / RAG / PDF / 引用设计

### Agent 步骤

1. 保存用户消息。
2. 创建 generating 状态的 AI 消息。
3. 解析默认 embedding、chat、search 配置。
4. 调用现有 RAG 问答。
5. 保存回答、sources、evidence map、limitations。
6. 更新会话标题和最近消息时间。

### RAG 检索与来源保留

继续复用现有检索服务，历史记录额外保存来源快照。

### PDF 解析质量标记

来源快照保留 `parse_quality`。

### 引用校验与 evidence map

继续复用 `answer_service.py` 的 evidence map 校验，持久化时只保存已通过 source_id 校验的结果。

### 多模型 provider 策略

不新增 fallback 和成本统计；沿用现有默认 provider 配置。

## 5. 组件设计

| 组件名 | 文件路径 | 职责 |
| --- | --- | --- |
| `LiteratureQaPanel` | `apps/web/src/features/papers/components/LiteratureQaPanel.tsx` | 承载首页会话列表、消息流和输入区 |

## 5.1 文件变更清单

| 类型 | 路径 | 操作 | 用途 |
| --- | --- | --- | --- |
| 文档 | `AICoding/FeatureDocs/20260720-home-conversations/*` | 新增 | 需求、方案、任务、自检 |
| 后端 model | `apps/api/app/db/models.py` | 修改 | 新增会话 ORM |
| 后端 migration | `apps/api/app/db/migrations/20260720_create_qa_conversations.sql` | 新增 | 新增会话表 |
| 后端 schema | `apps/api/app/schemas/qa_conversations.py` | 新增 | 会话 API 契约 |
| 后端 route | `apps/api/app/api/routes/qa_conversations.py` | 新增 | 会话 API |
| 后端 service | `apps/api/app/services/rag/conversation_service.py` | 新增 | 会话持久化业务 |
| 后端入口 | `apps/api/app/main.py` | 修改 | 注册 route |
| 前端页面 | `apps/web/src/app/page.tsx` | 修改 | 首页文案与布局入口 |
| 前端组件 | `apps/web/src/features/papers/components/LiteratureQaPanel.tsx` | 修改 | 会话工作台 |
| 前端类型 | `apps/web/src/features/papers/types/qa.ts` | 修改 | 会话类型 |
| 前端类型 | `apps/web/src/features/papers/types/search.ts` | 修改 | 移除问答中的独立 query |
| 前端 service | `apps/web/src/features/papers/services/qaService.ts` | 修改 | 调用会话 API |

## 6. hooks 设计

不新增独立 hooks；状态逻辑保留在 `LiteratureQaPanel` 内，避免扩大文件清单。

## 7. service 设计

| service | 文件路径 | 职责 |
| --- | --- | --- |
| `conversation_service.py` | `apps/api/app/services/rag/conversation_service.py` | 会话和消息持久化 |
| `qaService.ts` | `apps/web/src/features/papers/services/qaService.ts` | 前端会话 API 封装 |

## 8. 类型设计

| 类型名 | 文件路径 | 用途 |
| --- | --- | --- |
| `QaConversationSummary` | `apps/web/src/features/papers/types/qa.ts` | 会话列表 |
| `QaConversationDetail` | `apps/web/src/features/papers/types/qa.ts` | 会话详情 |
| `QaMessage` | `apps/web/src/features/papers/types/qa.ts` | 消息结构 |

## 9. 表单校验

前端校验问题至少 2 个字符，后端 Pydantic 继续校验。

## 10. 权限规则

第一版本地单用户，不新增鉴权。

## 11. 错误处理

- 资源不存在返回 `QA_CONVERSATION_NOT_FOUND`。
- 外部模型、联网搜索、RAG 错误映射为友好提示。
- AI 生成失败时保存 failed AI 消息。

## 12. 安全与隐私

### API Key 和环境变量

不新增 API Key 读取路径。前端不接触 API Key。

### 用户上传文件与草稿

不新增文件读写，不返回本地绝对路径。

### 日志与外部模型发送内容

不新增普通日志。外部模型只接收用户问题和命中片段；联网搜索只接收用户问题。

## 13. 测试方案

### 前端验证

运行前端 lint/typecheck，并手动检查首页布局、空状态、加载、错误状态。

### 后端 API 验证

运行后端测试或至少执行 Python 编译检查，验证 route/schema/service 可导入。

### 数据库验证

检查迁移 SQL 和 ORM 模型字段一致。

### Agent / RAG / 引用验证

确认生成结果仍保留 sources、evidence map、limitations，联网搜索 query 等于用户问题。

### 安全隐私验证

检查 API 响应、前端类型和日志未暴露 API Key、本地路径、完整 prompt。

## 14. 命名确认清单

- feature 分支：`feature/20260720-home-conversations`
- FeatureDocs：`AICoding/FeatureDocs/20260720-home-conversations`
- API 前缀：`/api/qa-conversations`
- 数据库表：`qa_conversations`、`qa_messages`、`qa_message_sources`、`qa_message_evidence_items`

## 15. 风险与取舍

- 第一版不做流式输出，生成期间会等待完整响应。
- 删除会话使用数据库外键级联清理消息、来源和 evidence map。
- 会话 API 会同步等待模型生成，后续可改为后台任务或流式状态。

## 16. 待确认问题

用户已确认推荐方案，暂无待确认问题。
