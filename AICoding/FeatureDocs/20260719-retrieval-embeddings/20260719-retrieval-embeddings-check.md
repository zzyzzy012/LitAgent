# 向量入库与文献检索自检文档

## 1. 本次完成内容

- 提交上一需求“文档切分”后，创建并切换到 `feature/20260719-retrieval-embeddings`。
- 新增 `paper_embeddings` 模型、迁移 SQL 和 pgvector cosine 索引。
- 新增 LiteLLM embedding provider 封装，provider/API Key/model/dimension 从后端 `.env` 配置读取。
- 新增文献 chunk 向量入库 API：`POST /api/papers/{paper_id}/embeddings`。
- 新增文献检索 API：`POST /api/retrieval/query`。
- 前端资料库增加“向量入库”入口和文献片段检索面板。
- 本阶段未调用 chat 模型生成回答，检索结果只返回可追踪 chunk 来源。

## 2. 修改文件列表

| 文件 | 修改说明 |
| --- | --- |
| `AICoding/FeatureDocs/20260719-retrieval-embeddings/*` | 新增并更新本需求文档 |
| `apps/api/app/core/config.py` | 新增 embedding/chat provider 配置 |
| `apps/api/app/db/models.py` | 新增 `PaperEmbedding` SQLAlchemy 模型 |
| `apps/api/app/db/migrations/20260719_create_paper_embeddings.sql` | 新增 embedding 表和 pgvector 索引迁移 |
| `apps/api/app/schemas/retrieval.py` | 新增入库和检索 API schema |
| `apps/api/app/services/llm/model_provider_service.py` | 新增 LiteLLM provider 封装 |
| `apps/api/app/services/rag/embedding_service.py` | 新增文献 chunk 向量入库 service |
| `apps/api/app/services/rag/retrieval_service.py` | 新增 query 向量化和 pgvector 检索 service |
| `apps/api/app/api/routes/papers.py` | 新增文献向量入库 API |
| `apps/api/app/api/routes/retrieval.py` | 新增检索 API |
| `apps/api/app/main.py` | 注册 retrieval router |
| `apps/web/src/features/papers/types/retrieval.ts` | 新增前端检索类型 |
| `apps/web/src/features/papers/services/retrievalService.ts` | 新增前端入库和检索 API 封装 |
| `apps/web/src/features/papers/components/RetrievalQueryPanel.tsx` | 新增检索输入和结果展示面板 |
| `apps/web/src/features/papers/components/PaperUploadPanel.tsx` | 增加向量入库按钮并嵌入检索面板 |

## 3. 验证方式

| 验证项 | 验证命令或方式 | 结果 |
| --- | --- | --- |
| 后端编译检查 | `uv run python -m compileall app` | 通过 |
| 后端 schema/service smoke | `uv run python -c "... RetrievalQueryRequest ..."` | 通过 |
| API 路由 smoke | `uv run python -c "... TestClient(app) ..."` | 通过，未配置 provider 返回 400 |
| 数据库迁移验证 | 未连接本地 PostgreSQL 执行迁移 | 未执行 |
| embedding 入库成功路径 | 需要真实 provider API Key 和迁移后数据库 | 未执行 |
| embedding 入库失败路径 | TestClient 未配置 provider 返回 400 | 通过 |
| 检索 API 成功路径 | 需要真实 provider API Key、embedding 数据和迁移后数据库 | 未执行 |
| 检索 API 失败路径 | TestClient 未配置 provider 返回 400 | 通过 |
| 前端 lint | `pnpm run lint` | 通过 |
| 前端类型检查 | `pnpm exec tsc --noEmit` | 通过 |

## 4. 功能检查

- [x] 已解析且已切分文献可以生成 embedding。
- [x] `paper_embeddings` 保留 `paper_id`、`chunk_id`、模型、维度和 provider。
- [x] query 检索结果保留 chunk 来源、页码、章节和分数。
- [x] 未配置 provider 时返回用户可理解错误。
- [x] provider API Key 不进入前端 bundle。
- [x] API 响应不返回本地绝对路径。
- [x] 日志不记录完整 chunk、完整 query、完整 prompt 或 API Key。
- [x] 不生成 chat 回答。
- [x] 不调用联网搜索。
- [x] 不虚构引用、作者、年份、DOI 或数据来源。
- [x] pgvector 维度和 embedding 模型一致。

## 5. 测试结果

- `uv run python -m compileall app`：通过。
- `uv run python -c "... RetrievalQueryRequest ..."`：通过。
- `uv run python -c "... TestClient(app) ..."`：通过，确认 `/api/retrieval/query` 路由可匹配，未配置 provider 返回 400。
- `pnpm run lint`：通过。
- `pnpm exec tsc --noEmit`：通过。

## 6. 已知问题

- 本次未执行数据库迁移，需要手动执行 `apps/api/app/db/migrations/20260719_create_paper_embeddings.sql` 后才能真实入库。
- 本次未配置真实 embedding provider API Key，因此未进行成功路径的 provider 调用验证。
- 当前 dev server 正在占用 `.next`，为避免缓存混写，本次未运行 `pnpm run build`。
- `.env.example` 未修改，因为该文件不在已确认变更清单内；后续建议补充 provider 环境变量示例。

## 7. 风险说明

- 迁移中 `embedding VECTOR(768)` 要与 `LITAGENT_EMBEDDING_DIMENSION=768` 和实际模型输出维度保持一致。
- 如果后续改用 1536 维或其他维度模型，需要单独确认数据库迁移或新表策略。
- 云端 embedding provider 会接收文献 chunk 和用户 query，产品界面已提示该隐私边界。
- 第一版没有 rerank，检索质量依赖 embedding 模型和 chunk 质量。

## 8. 待用户验收事项

- 配置 embedding provider 后，对一篇已解析并已切分的 PDF 生成 embedding。
- 输入一个问题，检查返回片段是否相关。
- 抽查每条结果是否能追踪到 `paper_id`、`chunk_id`、页码和章节。
# 2026-07-19 多 provider 调整自检

## 本次完成

- 入库与检索接口改为请求级 `provider_config`。
- Provider 调用统一走 LiteLLM，业务 service 不直接依赖具体厂商 SDK。
- 用户 API Key 仅随请求进入后端内存，不写入 `paper_embeddings`，不随响应返回。
- 当前向量库固定 768 维，非 768 请求会返回 `EMBEDDING_DIMENSION_UNSUPPORTED`。

## 验证结果

- `uv run python -m compileall app`：通过。
- `pnpm exec tsc --noEmit`：通过。
- `pnpm run lint`：通过。
- FastAPI route smoke：`POST /api/papers/{paper_id}/embeddings` 携带 Gemini provider_config 返回 200，入库 19 条。
- FastAPI route smoke：`POST /api/retrieval/query` 携带 Gemini provider_config 返回 200，返回 3 条片段。
- FastAPI failure smoke：`dimension=1536` 返回 400 / `EMBEDDING_DIMENSION_UNSUPPORTED`。
