# 资料文件上传技术方案文档

## 1. 功能范围

本阶段实现资料文件批量上传、文件落盘、元信息入库和前端上传列表。第一版仅保存资料，不解析正文、不进入 RAG、不调用外部模型。

## 2. 页面路径设计

| 页面 | 路径 | 说明 |
| --- | --- | --- |
| 资料库 | `/papers` | 批量上传常见资料文件并查看元信息列表 |

## 3. API 设计

| 方法 | 路径 | 说明 | 是否需要登录 |
| --- | --- | --- | --- |
| `POST` | `/api/papers` | multipart 批量上传资料文件 | 否 |
| `GET` | `/api/papers` | 获取已上传资料列表 | 否 |
| `GET` | `/api/papers/{paper_id}` | 获取单个资料元信息 | 否 |

上传接口使用 `files` 字段接收多个文件，响应统一返回成功列表和失败列表；其他接口返回稳定 schema，不返回 ORM 对象和本地绝对路径。

## 4. 数据库设计

### 新增表

`papers`

### 字段说明

| 字段 | 类型 | 可空 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `id` | UUID/string | 否 | 应用生成 | 主键 |
| `original_filename` | string | 否 | 无 | 用户上传原始文件名 |
| `stored_filename` | string | 否 | 无 | 服务端保存文件名 |
| `storage_key` | string | 否 | 无 | 相对存储路径 |
| `mime_type` | string | 否 | 无 | MIME 类型 |
| `file_extension` | string | 否 | 无 | 扩展名 |
| `size_bytes` | integer | 否 | 无 | 文件大小 |
| `sha256` | string | 否 | 无 | 文件哈希 |
| `upload_status` | string | 否 | `uploaded` | 上传状态 |
| `title` | string | 是 | null | 后续解析补充 |
| `authors` | JSON | 是 | null | 后续解析补充 |
| `published_year` | integer | 是 | null | 后续解析补充 |
| `created_at` | datetime | 否 | 当前时间 | 创建时间 |
| `updated_at` | datetime | 否 | 当前时间 | 更新时间 |

### 迁移、索引与 pgvector

- 新增 SQL 迁移文件创建 `papers` 表。
- 新增 `created_at` 索引用于列表排序。
- 不涉及 pgvector。
- 不涉及数据回填和删除。

### 来源追踪字段

本阶段 `papers.id` 是后续 PDF 解析、chunk、embedding、引用追踪的来源根 ID。后续 `paper_chunks` 必须关联 `paper_id`。

## 4.1 后端设计

| 类型 | 名称或路径 | 职责 |
| --- | --- | --- |
| route | `apps/api/app/api/routes/papers.py` | 接收上传、列表和详情请求 |
| schema | `apps/api/app/schemas/papers.py` | 定义 `PaperResponse` 等响应结构 |
| service | `apps/api/app/services/papers/paper_upload_service.py` | 校验、保存文件、计算哈希、写入元信息 |
| db model | `apps/api/app/db/models.py` | 定义 `Paper` SQLAlchemy 模型 |
| config | `apps/api/app/core/config.py` | 增加上传目录、大小限制和允许类型 |

### route 边界

route 只接收 `UploadFile`、注入数据库 session、调用 service 并返回 schema。

### schema 校验

响应字段使用 Pydantic schema，前端只依赖稳定字段。

### service 业务逻辑

service 负责文件类型、大小、空文件校验，生成安全服务端文件名，写入 `storage/uploads/{paper_id}`，计算 SHA-256，并在同一业务流程中写入数据库。

### 外部服务调用

不调用外部服务，无 timeout、fallback、成本统计。

## 4.2 Agent / RAG / PDF / 引用设计

本阶段不做 Agent、RAG、PDF 解析和引用生成。上传后的 `papers.id` 和 `storage_key` 为后续解析提供来源根记录。生成内容不会引用本阶段上传资料，避免未解析资料被误当作可引用证据。

## 5. 组件设计

| 组件名 | 文件路径 | 职责 |
| --- | --- | --- |
| `PapersPage` | `apps/web/src/app/papers/page.tsx` | 资料库页面组装 |
| `PaperUploadPanel` | `apps/web/src/features/papers/components/PaperUploadPanel.tsx` | 上传控件、状态和资料列表 |

## 5.1 文件变更清单

| 类型 | 路径 | 操作 | 用途 |
| --- | --- | --- | --- |
| 文档 | `AICoding/FeatureDocs/20260717-file-upload/*` | 新增 | 记录需求、方案、任务和自检 |
| 后端 route | `apps/api/app/api/routes/papers.py` | 新增 | 上传和查询入口 |
| 后端 schema | `apps/api/app/schemas/papers.py` | 新增 | 上传响应、列表响应类型 |
| 后端 service | `apps/api/app/services/papers/paper_upload_service.py` | 新增 | 文件校验、保存、元信息入库 |
| 后端 db | `apps/api/app/db/models.py` | 新增 | SQLAlchemy `Paper` 模型 |
| 后端 db | `apps/api/app/db/migrations/20260717_create_papers.sql` | 新增 | 创建 `papers` 表 |
| 后端配置 | `apps/api/app/core/config.py` | 修改 | 上传目录、大小限制、允许类型 |
| 后端入口 | `apps/api/app/main.py` | 修改 | 注册 papers router |
| 前端页面 | `apps/web/src/app/papers/page.tsx` | 新增 | 资料上传页 |
| 前端组件 | `apps/web/src/features/papers/components/PaperUploadPanel.tsx` | 新增 | 上传 UI |
| 前端 service | `apps/web/src/features/papers/services/paperService.ts` | 新增 | 前端 API 封装 |
| 前端 types | `apps/web/src/features/papers/types/paper.ts` | 新增 | 资料类型定义 |
| 前端 API | `apps/web/src/lib/apiClient.ts` | 修改 | 导出 API base URL |

## 6. hooks 设计

本阶段不新增独立 hook，上传状态保留在 `PaperUploadPanel` 内。

## 7. service 设计

| service | 文件路径 | 职责 |
| --- | --- | --- |
| `PaperUploadService` | `apps/api/app/services/papers/paper_upload_service.py` | 后端上传业务 |
| `paperService` | `apps/web/src/features/papers/services/paperService.ts` | 前端资料 API |

## 8. 类型设计

| 类型名 | 文件路径 | 用途 |
| --- | --- | --- |
| `PaperResponse` | `apps/api/app/schemas/papers.py` | 后端资料响应 |
| `PaperBatchUploadResponse` | `apps/api/app/schemas/papers.py` | 后端批量上传响应 |
| `PaperListResponse` | `apps/api/app/schemas/papers.py` | 后端资料列表响应 |
| `Paper` | `apps/web/src/features/papers/types/paper.ts` | 前端资料类型 |

## 9. 表单校验

前端使用 `multiple` 和 `accept` 支持批量选择并提示大小限制。服务端校验是最终边界，包含扩展名、MIME、空文件和大小限制。

## 10. 权限规则

本地单用户版本不新增登录。文件预览、下载、删除暂不实现，因此本阶段不存在对外暴露本地文件的接口。

## 11. 错误处理

- 不支持类型返回 `UNSUPPORTED_FILE_TYPE`。
- 空文件返回 `EMPTY_FILE`。
- 超出大小返回 `FILE_TOO_LARGE`。
- 文件保存失败返回 `FILE_SAVE_FAILED`。
- 资料不存在返回 `PAPER_NOT_FOUND`。
- 数据库不可用返回 `DATABASE_UNAVAILABLE`。

## 12. 安全与隐私

### API Key 和环境变量

不涉及 API Key 或 provider 密钥。

### 用户上传文件与草稿

涉及用户上传文件。文件保存在本地 `storage/uploads`，API 响应只返回相对 `storage_key`，不返回本地绝对路径。

### 日志与外部模型发送内容

不调用外部模型或搜索 API。普通日志不记录文件内容、完整路径、论文正文或草稿。

## 13. 测试方案

### 前端验证

- 运行 `pnpm --filter @litagent/web lint`。
- 访问 `/papers` 页面，检查批量上传控件、黑白极简风格和列表基础渲染。

### 后端 API 验证

- 运行 Python 编译检查。
- 使用 FastAPI TestClient 或手动请求验证上传成功、不支持类型、空文件、超大文件和详情查询。

### 数据库验证

- 检查迁移 SQL 字段和 SQLAlchemy 模型一致。
- 本地执行迁移后上传文件，确认 `papers` 表新增记录。

### Agent / RAG / 引用验证

本阶段不产生 RAG chunk、embedding 或引用内容。

### 安全隐私验证

- 检查 API 响应不包含本地绝对路径。
- 检查错误响应不包含堆栈或文件内容。

## 14. 命名确认清单

- 功能短名：`20260717-file-upload`
- 分支名：`feature/20260717-file-upload`
- 页面路径：`/papers`
- API 资源：`/api/papers`
- 数据库表：`papers`
- 后端 route：`papers.py`
- 后端 service：`paper_upload_service.py`
- 前端组件：`PaperUploadPanel`

## 15. 风险与取舍

- 当前项目尚无完整 Alembic 环境，本阶段提供 SQL 迁移文件，不自动执行数据库变更。
- 为避免隐私风险，第一版不提供下载和预览接口。
- 不做文件内容解析，因此上传资料暂不能直接作为引用证据。

## 16. 待确认问题

已确认进入 Executor Mode。
