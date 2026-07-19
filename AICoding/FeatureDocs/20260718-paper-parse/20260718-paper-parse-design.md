# 文档上传后拆解解析技术方案文档

## 1. 功能范围

本阶段在已上传 PDF 的基础上新增解析入口、解析服务、解析结果入库和前端状态展示。解析结果只作为后续 RAG 与引用追踪的来源基础，不直接生成论文内容。

## 2. 页面路径设计

| 页面 | 路径 | 说明 |
| --- | --- | --- |
| 资料库 | `/papers` | 展示上传资料、解析状态和解析摘要 |

## 3. API 设计

| 方法 | 路径 | 说明 | 是否需要登录 |
| --- | --- | --- | --- |
| `POST` | `/api/papers/{paper_id}/parse` | 手动触发 PDF 解析 | 否 |
| `GET` | `/api/papers/{paper_id}/parse-result` | 获取章节和 chunk 摘要 | 否 |

`POST /parse` 不接收正文内容，只使用已保存的 `paper_id` 查找本地文件。响应包含解析状态、章节数、chunk 数、解析质量和错误信息。

## 4. 数据库设计

### 修改表

`papers`

| 字段 | 类型 | 可空 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `parse_status` | VARCHAR(32) | 否 | `not_parsed` | `not_parsed/parsing/parsed/parse_failed` |
| `parse_quality` | VARCHAR(32) | 是 | null | `high/medium/low` |
| `parsed_storage_key` | TEXT | 是 | null | 解析结果相对存储标识 |
| `section_count` | INTEGER | 否 | `0` | 章节数量 |
| `chunk_count` | INTEGER | 否 | `0` | chunk 数量 |
| `parse_error_code` | VARCHAR(64) | 是 | null | 解析失败错误码 |
| `parse_error_message` | TEXT | 是 | null | 用户可理解错误信息 |
| `parsed_at` | TIMESTAMPTZ | 是 | null | 解析完成时间 |

### 新增表

`paper_sections`

| 字段 | 类型 | 可空 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `id` | UUID/string | 否 | 应用生成 | 主键 |
| `paper_id` | UUID/string | 否 | 无 | 关联 `papers.id` |
| `section_index` | INTEGER | 否 | 无 | 章节顺序 |
| `title` | TEXT | 否 | 无 | 章节标题 |
| `source_page_start` | INTEGER | 是 | null | 起始页 |
| `source_page_end` | INTEGER | 是 | null | 结束页 |
| `created_at` | TIMESTAMPTZ | 否 | NOW() | 创建时间 |
| `updated_at` | TIMESTAMPTZ | 否 | NOW() | 更新时间 |

`paper_chunks`

| 字段 | 类型 | 可空 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `id` | UUID/string | 否 | 应用生成 | 主键 |
| `paper_id` | UUID/string | 否 | 无 | 关联 `papers.id` |
| `section_id` | UUID/string | 是 | null | 关联章节 |
| `chunk_index` | INTEGER | 否 | 无 | chunk 顺序 |
| `section_title` | TEXT | 是 | null | 冗余章节标题，方便来源展示 |
| `chunk_text` | TEXT | 否 | 无 | chunk 文本 |
| `source_page_start` | INTEGER | 是 | null | 起始页 |
| `source_page_end` | INTEGER | 是 | null | 结束页 |
| `parse_quality` | VARCHAR(32) | 否 | `medium` | chunk 解析质量 |
| `created_at` | TIMESTAMPTZ | 否 | NOW() | 创建时间 |
| `updated_at` | TIMESTAMPTZ | 否 | NOW() | 更新时间 |

### 迁移、索引与 pgvector

- 新增 SQL 迁移文件 `20260718_create_paper_parse_tables.sql`。
- `paper_sections.paper_id`、`paper_chunks.paper_id` 建索引，用于查询单篇文献解析结果。
- `paper_chunks.paper_id, chunk_index` 建唯一索引，保证来源顺序稳定。
- 本阶段不新增 pgvector 字段，不写入 embedding。

### 来源追踪字段

`paper_chunks` 必须保留 `paper_id`、`chunk_id`、`chunk_index`、`source_page_start`、`source_page_end`、`section_title` 和 `parse_quality`，后续 RAG 检索必须沿用这些字段。

## 4.1 后端设计

| 类型 | 名称或路径 | 职责 |
| --- | --- | --- |
| route | `apps/api/app/api/routes/papers.py` | 增加解析触发和解析结果查询入口 |
| schema | `apps/api/app/schemas/papers.py` | 增加解析响应、章节、chunk 摘要 schema |
| service | `apps/api/app/services/papers/paper_parse_service.py` | PDF 解析、章节识别、chunk 拆分、结果落盘和入库 |
| db model | `apps/api/app/db/models.py` | 增加解析字段、`PaperSection`、`PaperChunk` |
| config | `apps/api/app/core/config.py` | 增加 extracted 目录和 chunk 参数 |

### route 边界

route 只接收 `paper_id`、注入数据库 session、调用 service，并将业务错误映射为 HTTP 错误。

### schema 校验

新增 `PaperParseResponse`、`PaperParseResultResponse`、`PaperSectionResponse`、`PaperChunkPreviewResponse`。

### service 业务逻辑

`parse_paper` 流程：

1. 校验 paper 存在且是 PDF。
2. 根据 `storage_key` 在上传目录中定位文件，防止越权路径。
3. 将 `parse_status` 更新为 `parsing`。
4. 调用 `pymupdf4llm` 提取 Markdown。
5. 将 Markdown 拆为章节和 chunk。
6. 写入 `storage/extracted/{paper_id}/parsed.md`。
7. 删除该 paper 旧章节和旧 chunk，写入新章节和新 chunk。
8. 更新 `papers.parse_status`、解析质量、章节数、chunk 数和完成时间。

### 外部服务调用

不调用外部模型、搜索 API 或联网服务。`pymupdf4llm` 是本地解析库。

## 4.2 Agent / RAG / PDF / 引用设计

本阶段不是 Agent 流程，不生成内容。解析服务必须给后续 RAG 保留来源信息。

解析质量规则：

- `high`：提取文本充足，章节或段落结构较清晰。
- `medium`：提取文本充足，但章节结构不完整。
- `low`：文本过少、疑似扫描件或乱码较多。

来源不足或低质量时，只标记质量，不让模型补全事实。

## 5. 组件设计

| 组件名称 | 文件路径 | 职责 |
| --- | --- | --- |
| `PaperUploadPanel` | `apps/web/src/features/papers/components/PaperUploadPanel.tsx` | 增加解析按钮、解析状态和结果摘要 |

## 5.1 文件变更清单

| 类型 | 路径 | 操作 | 用途 |
| --- | --- | --- | --- |
| 文档 | `AICoding/FeatureDocs/20260718-paper-parse/*` | 新增 | 记录需求、方案、任务和自检 |
| 后端依赖 | `apps/api/pyproject.toml` | 修改 | 新增 `pymupdf4llm` |
| 后端依赖锁 | `apps/api/uv.lock` | 修改 | 锁定依赖 |
| 后端 route | `apps/api/app/api/routes/papers.py` | 修改 | 新增解析 API |
| 后端 schema | `apps/api/app/schemas/papers.py` | 修改 | 新增解析响应类型 |
| 后端 service | `apps/api/app/services/papers/paper_parse_service.py` | 新增 | PDF 解析和拆解 |
| 后端 db | `apps/api/app/db/models.py` | 修改 | 新增解析模型和字段 |
| 后端 db | `apps/api/app/db/migrations/20260718_create_paper_parse_tables.sql` | 新增 | 解析表迁移 |
| 后端配置 | `apps/api/app/core/config.py` | 修改 | extracted 目录和 chunk 参数 |
| 前端 types | `apps/web/src/features/papers/types/paper.ts` | 修改 | 增加解析字段和结果类型 |
| 前端 service | `apps/web/src/features/papers/services/paperService.ts` | 修改 | 增加解析 API 封装 |
| 前端组件 | `apps/web/src/features/papers/components/PaperUploadPanel.tsx` | 修改 | 展示解析交互和状态 |

## 6. hooks 设计

本阶段不新增独立 hook，解析状态保留在 `PaperUploadPanel` 内。

## 7. service 设计

| service | 文件路径 | 职责 |
| --- | --- | --- |
| `paper_parse_service.py` | `apps/api/app/services/papers/paper_parse_service.py` | 后端解析业务 |
| `paperService` | `apps/web/src/features/papers/services/paperService.ts` | 前端 API 封装 |

## 8. 类型设计

| 类型名称 | 文件路径 | 用途 |
| --- | --- | --- |
| `PaperParseResponse` | `apps/api/app/schemas/papers.py` | 后端解析触发响应 |
| `PaperParseResultResponse` | `apps/api/app/schemas/papers.py` | 后端解析结果响应 |
| `PaperParseResult` | `apps/web/src/features/papers/types/paper.ts` | 前端解析结果类型 |

## 9. 表单校验

解析入口不接收表单，服务端通过 `paper_id` 校验资源存在、文件类型和存储路径。

## 10. 权限规则

本地单用户版本不新增登录。文件定位必须从 `paper.storage_key` 和后端配置计算，不能接受前端传入文件路径。

## 11. 错误处理

- `PAPER_NOT_FOUND`
- `PAPER_PARSE_UNSUPPORTED_TYPE`
- `PAPER_FILE_NOT_FOUND`
- `PAPER_PARSE_EMPTY_TEXT`
- `PAPER_PARSE_FAILED`
- `PAPER_PARSE_RESULT_NOT_FOUND`
- `DATABASE_UNAVAILABLE`

错误响应不返回堆栈、本地绝对路径或 PDF 正文。

## 12. 安全与隐私

### API Key 和环境变量

不涉及 API Key 或外部 provider 密钥。

### 用户上传文件与草稿

涉及用户上传 PDF 和解析文本。API 不返回本地绝对路径，日志不记录完整正文。

### 日志与外部模型发送内容

不调用外部模型或搜索 API，不发送 PDF 内容到第三方。

## 13. 测试方案

### 前端验证

- `pnpm --filter @litagent/web lint`
- 访问 `/papers`，检查解析按钮、状态、错误和摘要展示。

### 后端 API 验证

- Python 编译检查。
- 上传 PDF 后调用 `POST /api/papers/{paper_id}/parse`。
- 查询 `GET /api/papers/{paper_id}/parse-result`。
- 验证非 PDF、缺失文件、空文本路径的错误响应。

### 数据库验证

- 检查迁移 SQL、SQLAlchemy model 和 schema 字段一致。
- 验证 `paper_sections`、`paper_chunks` 保留来源字段。

### Agent / RAG / 引用验证

本阶段不生成 embedding、不做检索、不生成引用。只验证 chunk 来源可追踪。

### 安全隐私验证

- API 响应不包含本地绝对路径。
- 错误响应不包含 PDF 正文、堆栈和密钥。

## 14. 命名确认清单

- 功能短名：`20260718-paper-parse`
- 分支名：`feature/20260718-paper-parse`
- API：`/api/papers/{paper_id}/parse`
- API：`/api/papers/{paper_id}/parse-result`
- 表：`paper_sections`
- 表：`paper_chunks`
- service：`paper_parse_service.py`

## 15. 风险与取舍

- 新增数据库迁移，需在本地数据库执行后 API 才能完整运行。
- 新增 `pymupdf4llm` 依赖，安装可能需要联网。
- 不做 OCR，因此扫描版 PDF 会被标记低质量或解析失败。
- 本阶段同步解析，适合第一版；大文件耗时后续可迁移到后台任务。

## 16. 待确认问题

用户已确认本方案、文件清单、分支名和新增依赖。
