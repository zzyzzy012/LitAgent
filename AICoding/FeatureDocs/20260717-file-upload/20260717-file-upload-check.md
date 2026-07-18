# 资料文件上传自检文档

## 1. 本次完成内容

- 新增资料上传需求、技术方案、任务和自检文档。
- 新增 `papers` 数据库模型和 SQL 迁移文件。
- 新增 `/api/papers` 批量上传、列表、详情接口。
- 新增后端上传 service，完成扩展名、MIME、空文件、大小限制、哈希和本地存储处理。
- 新增 `/papers` 前端页面、批量上传组件、资料类型和前端 API service。
- 将资料库页面调整为日系极简黑白风格。
- 将数据库不可用或未迁移时的接口错误调整为前端可读提示。

## 2. 修改文件列表

| 文件 | 修改说明 |
| --- | --- |
| `AICoding/FeatureDocs/20260717-file-upload/20260717-file-upload-requirement.md` | 新增需求文档 |
| `AICoding/FeatureDocs/20260717-file-upload/20260717-file-upload-design.md` | 新增技术方案 |
| `AICoding/FeatureDocs/20260717-file-upload/20260717-file-upload-task.md` | 新增并更新任务拆解 |
| `AICoding/FeatureDocs/20260717-file-upload/20260717-file-upload-check.md` | 新增自检文档 |
| `apps/api/app/core/config.py` | 增加上传目录、大小限制和允许扩展名配置 |
| `apps/api/app/main.py` | 注册 papers router |
| `apps/api/app/api/routes/papers.py` | 新增资料上传、列表和详情接口 |
| `apps/api/app/db/models.py` | 新增 `Paper` SQLAlchemy 模型 |
| `apps/api/app/db/session.py` | 增加数据库连接超时，避免接口长时间卡住 |
| `apps/api/app/db/migrations/20260717_create_papers.sql` | 新增 `papers` 表 SQL 迁移 |
| `apps/api/app/schemas/papers.py` | 新增资料响应 schema |
| `apps/api/app/services/papers/paper_upload_service.py` | 新增上传业务 service |
| `apps/web/src/lib/apiClient.ts` | 导出 API base URL |
| `apps/web/src/app/papers/page.tsx` | 新增资料库页面 |
| `apps/web/src/features/papers/components/PaperUploadPanel.tsx` | 新增上传和列表组件 |
| `apps/web/src/features/papers/services/paperService.ts` | 新增前端资料 API service |
| `apps/web/src/features/papers/types/paper.ts` | 新增前端资料类型 |

## 3. 验证方式

| 验证项 | 验证命令或方式 | 结果 |
| --- | --- | --- |
| 后端 Python 编译 | `uv run python -m compileall app` | 通过 |
| 后端应用导入 | `uv run python -c "from app.main import app; print(app.title)"` | 通过 |
| 前端 lint | `pnpm --filter @litagent/web lint` | 通过 |
| 前端生产构建 | `pnpm --filter @litagent/web build` | 通过 |
| 数据库不可用提示 | 请求 `GET /api/papers` | 返回 `503 DATABASE_UNAVAILABLE` 和中文提示 |

## 4. 功能检查

- [x] 页面 `/papers` 已加入 Next.js 构建产物。
- [x] 上传表单支持多文件批量选择并限制常见资料扩展名。
- [x] 后端校验扩展名、MIME、空文件和大小限制。
- [x] API 响应不返回本地绝对路径。
- [x] 数据库不可用时返回明确错误，不再让前端只能看到 `Failed to fetch`。
- [x] route 只做入口编排，核心文件处理在 service。
- [x] 数据库模型和迁移字段保持一致。
- [x] 本阶段不调用外部模型、联网搜索或 RAG。

## 5. 测试结果

自动化语法、lint 和构建验证通过。由于当前项目尚无自动执行迁移的 Alembic 流程，本次未对真实数据库执行迁移和上传请求。

## 6. 已知问题

- 需要在本地 PostgreSQL 执行 `apps/api/app/db/migrations/20260717_create_papers.sql` 后，上传接口才能写入 `papers` 表。
- 当前未实现文件下载、预览、删除和覆盖。

## 7. 风险说明

- 上传资料属于隐私数据，当前 API 只暴露相对 `storage_key`。
- 上传资料未解析前不能作为可引用证据，后续 PDF 解析和 RAG 应继续绑定 `paper_id`。

## 8. 待用户验收事项

- 启动数据库并执行迁移 SQL。
- 启动后端和前端，访问 `/papers` 上传各类测试文件。
- 验证不支持类型、空文件和超大文件的错误提示是否符合预期。
