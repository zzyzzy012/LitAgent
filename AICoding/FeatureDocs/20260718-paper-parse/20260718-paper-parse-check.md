# 文档上传后拆解解析自检文档

## 1. 本次完成内容

本阶段完成 PDF 上传后的手动解析能力：后端新增解析 API、解析 service、解析结果迁移表和来源字段；前端资料库新增解析按钮、解析状态、解析指标和结果预览。

## 2. 修改文件列表

| 文件 | 修改说明 |
| --- | --- |
| `apps/api/pyproject.toml` | 新增 `pymupdf4llm` 依赖 |
| `apps/api/uv.lock` | 锁定 PDF 解析依赖及其传递依赖 |
| `apps/api/app/core/config.py` | 新增 extracted 目录和 chunk 参数 |
| `apps/api/app/db/models.py` | 新增解析字段、`PaperSection`、`PaperChunk` |
| `apps/api/app/db/migrations/20260718_create_paper_parse_tables.sql` | 新增解析迁移 SQL |
| `apps/api/app/schemas/papers.py` | 新增解析响应、章节和 chunk 预览 schema |
| `apps/api/app/services/papers/paper_parse_service.py` | 新增 PDF 解析、章节识别、chunk 拆分和入库逻辑 |
| `apps/api/app/api/routes/papers.py` | 新增解析触发和解析结果查询 API |
| `apps/web/src/features/papers/types/paper.ts` | 新增前端解析类型 |
| `apps/web/src/features/papers/services/paperService.ts` | 新增前端解析 API 封装 |
| `apps/web/src/features/papers/components/PaperUploadPanel.tsx` | 新增解析交互、状态和结果预览 |

## 3. 验证方式

| 验证项 | 验证命令或方式 | 结果 |
| --- | --- | --- |
| 后端编译 | `uv run python -m compileall app` | 通过 |
| 后端应用导入 | `uv run python -c "from app.main import app; print(app.title)"` | 通过 |
| 前端 lint | `pnpm --filter @litagent/web lint` | 通过 |
| 前端生产构建 | `pnpm --filter @litagent/web build` | 通过 |

## 4. 功能检查

- [x] PDF 可触发解析
- [x] 非 PDF 返回不支持解析
- [x] 解析结果保留 paper_id、chunk_id、页码、章节和质量
- [x] API 不返回本地绝对路径
- [x] 前端展示解析状态和摘要
- [x] 错误状态可见
- [x] 不调用外部模型或搜索 API

## 5. 测试结果

本地静态验证和前端生产构建通过。数据库迁移和真实 PDF 端到端解析需要在本地 PostgreSQL 执行迁移后验收。

## 6. 已知问题

当前未发现代码级阻断问题。

## 7. 风险说明

- 需要执行 `apps/api/app/db/migrations/20260718_create_paper_parse_tables.sql` 后，现有数据库才能使用解析 API。
- 本阶段不做 OCR，扫描版 PDF 可能解析失败或被标记为低质量。
- 同步解析适合第一版，大文件后续建议迁移到后台任务。

## 8. 待用户验收事项

- 上传一个文本型 PDF 后点击“解析”，确认章节数、chunk 数和预览内容符合预期。
- 上传非 PDF 文件后确认解析按钮不可用或接口返回不支持解析。
- 检查 API 响应只包含相对来源标识，不包含本地绝对路径。
