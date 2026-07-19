# 文档切分自检文档

## 1. 本次完成内容

- 新增 RAG 文档切分 service，支持章节优先、段落合并、轻度 overlap 和 chunk 质量判断。
- 解析流程改为复用 RAG 切分 service，保证解析生成和手动重新切分使用同一策略。
- 新增 `/api/papers/{paper_id}/chunks` 的生成和查询 API。
- 前端资料库增加“切分”和“查看 chunk”交互，以及 RAG chunk 预览。
- 第一版复用 `paper_chunks`，未新增数据库 schema、迁移、pgvector 或外部模型调用。

## 2. 修改文件列表

| 文件 | 修改说明 |
| --- | --- |
| `AICoding/FeatureDocs/20260719-paper-chunking/20260719-paper-chunking-requirement.md` | 新增需求文档 |
| `AICoding/FeatureDocs/20260719-paper-chunking/20260719-paper-chunking-design.md` | 新增技术方案文档 |
| `AICoding/FeatureDocs/20260719-paper-chunking/20260719-paper-chunking-task.md` | 新增并更新任务拆解 |
| `AICoding/FeatureDocs/20260719-paper-chunking/20260719-paper-chunking-check.md` | 新增并更新自检记录 |
| `apps/api/app/core/config.py` | 新增 RAG chunk 长度和 overlap 配置 |
| `apps/api/app/services/rag/paper_chunk_service.py` | 新增 RAG 切分 service |
| `apps/api/app/services/papers/paper_parse_service.py` | 解析流程改为调用 RAG 切分 service |
| `apps/api/app/schemas/papers.py` | 新增 chunk 生成和列表响应 schema |
| `apps/api/app/api/routes/papers.py` | 新增 chunk 生成和查询 API |
| `apps/web/src/features/papers/types/paper.ts` | 新增前端 chunk 类型 |
| `apps/web/src/features/papers/services/paperService.ts` | 新增前端 chunk API 封装 |
| `apps/web/src/features/papers/components/PaperUploadPanel.tsx` | 新增切分按钮、查看 chunk 和预览 UI |

## 3. 验证方式

| 验证项 | 验证命令或方式 | 结果 |
| --- | --- | --- |
| 后端编译检查 | `uv run python -m compileall app` | 通过 |
| 后端切分纯函数检查 | `uv run python -c "... build_rag_chunks ..."` | 通过 |
| 前端 lint | `pnpm run lint` | 通过 |
| 前端生产构建 | `pnpm run build` | 通过 |
| chunk API 成功路径 | 通过编译和 schema/route 构建检查，未连接本地数据库做真实请求 | 部分验证 |
| chunk API 失败路径 | 通过错误码分支实现检查，未连接本地数据库做真实请求 | 部分验证 |
| 前端 `/papers` 交互 | 通过 lint 和 Next build，未启动浏览器手动点击 | 部分验证 |

## 4. 功能检查

- [x] 已解析 PDF 可以生成 RAG chunks。
- [x] 未解析文档调用切分会返回用户可理解错误。
- [x] chunk 保留 `paper_id`、`chunk_id`、页码、章节和顺序。
- [x] 低质量 chunk 有质量标记。
- [x] 重新切分会更新 `papers.chunk_count`。
- [x] API 响应不返回本地绝对路径。
- [x] 日志不记录完整论文正文、完整 prompt、API Key 或数据库连接串。
- [x] 前端有加载、失败和空状态。
- [x] 未新增数据库 schema。
- [x] 未调用外部模型或联网搜索。

## 5. 测试结果

- `uv run python -m compileall app`：通过。
- `uv run python -c "... build_rag_chunks ..."`：通过，确认纯函数能生成带章节和页码来源的 chunk。
- `pnpm run lint`：通过。
- `pnpm run build`：通过。

## 6. 已知问题

- 本次未连接本地 PostgreSQL 进行真实 API 请求验证。
- 本次未启动浏览器进行人工点击验收。

## 7. 风险说明

- 手动重新切分会重新读取原始 PDF 页级文本，避免基于旧 chunk 反复切分导致 overlap 叠加；如果原始 PDF 文件缺失，会返回文件不存在错误。
- 第一版未新增 chunk 策略版本字段，后续如果需要区分不同切分策略，需要单独确认数据库变更。
- 复杂双栏、脚注和公式密集 PDF 的章节边界仍依赖已有解析质量，低质量 chunk 会保留质量标记供后续 RAG 使用。

## 8. 待用户验收事项

- 上传并解析一篇 PDF 后触发切分，检查 chunk 数量和预览是否符合预期。
- 抽查 chunk 页码、章节标题和文本内容是否能追踪回原文。
