# 向量入库与文献检索任务拆解文档

## 1. 关联文档

- 需求文档：`AICoding/FeatureDocs/20260719-retrieval-embeddings/20260719-retrieval-embeddings-requirement.md`
- 技术方案文档：`AICoding/FeatureDocs/20260719-retrieval-embeddings/20260719-retrieval-embeddings-design.md`

## 2. 分支信息

- 建议分支名：`feature/20260719-retrieval-embeddings`
- 用户是否已确认：是

## 3. 任务列表

- [x] 确认进入 Executor Mode
- [x] 确认分支名和文件变更清单
- [x] 创建或切换到 `feature/20260719-retrieval-embeddings`
- [x] 在 `apps/api/app/core/config.py` 增加 embedding/chat provider 配置
- [x] 在 `apps/api/app/db/models.py` 增加 `PaperEmbedding` 模型
- [x] 新增 `apps/api/app/db/migrations/20260719_create_paper_embeddings.sql`
- [x] 新增 `apps/api/app/schemas/retrieval.py`
- [x] 新增 `apps/api/app/services/llm/model_provider_service.py`
- [x] 新增 `apps/api/app/services/rag/embedding_service.py`
- [x] 新增 `apps/api/app/services/rag/retrieval_service.py`
- [x] 修改 `apps/api/app/api/routes/papers.py` 增加文献向量入库 API
- [x] 新增 `apps/api/app/api/routes/retrieval.py`
- [x] 修改 `apps/api/app/main.py` 注册 retrieval router
- [x] 新增 `apps/web/src/features/papers/types/retrieval.ts`
- [x] 新增 `apps/web/src/features/papers/services/retrievalService.ts`
- [x] 新增 `apps/web/src/features/papers/components/RetrievalQueryPanel.tsx`
- [x] 修改 `apps/web/src/features/papers/components/PaperUploadPanel.tsx` 增加向量入库入口
- [x] 添加或提供后端 provider 未配置、维度不匹配、检索来源字段验证
- [x] 本地验证后端编译和前端 lint/build
- [x] 更新自检文档

## 4. 不做事项

- 不生成 chat 回答。
- 不做 Agent 编排。
- 不做联网搜索。
- 不做 rerank。
- 不做上下文压缩。
- 不做设置页保存 API Key。
- 不做 API Key 加密入库。
- 不新增本地模型依赖。
- 不创建 commit、merge、push 或部署。

## 5. 风险点

- 新增 `paper_embeddings`、pgvector 字段、索引和迁移属于高风险数据库变更，必须确认后执行。
- embedding 维度必须和 provider 模型一致，否则会导致写入失败或检索错误。
- 云端 provider 会接收 chunk 文本和用户 query，必须明确隐私提示和日志边界。
- `.env` 方式适合第一版，但不适合长期多用户配置管理。
- 当前文档切分需求仍有未提交变更，进入本需求编码前需要确认工作区状态和分支策略。
# 2026-07-19 多 provider 调整任务补充

- [x] 用户确认优化方向：通过 LiteLLM 支持不同 provider，由用户提供对应 API Key。
- [x] 后端请求 schema 增加请求级 `provider_config`。
- [x] `model_provider_service.py` 改为接收显式 provider 配置，不再依赖单一服务端 API Key。
- [x] 文献向量入库和检索接口都携带 provider 配置。
- [x] 前端增加 provider/model/base_url/dimension 输入，并复用于入库与检索。
- [x] 验证 API Key 不落库、不返回、不写日志。

# 2026-07-19 .env API Key 修复

- [x] 根据用户反馈，将 API Key 从前端请求体移除。
- [x] 后端按 provider 从 `.env` 读取 API Key，前端只传 provider/model/base_url/dimension/timeout。
- [x] 修复检索问题为空白字符串时的前端校验提示。
- [x] 通过本地 HTTP 验证切分、查看 chunks、向量入库和检索。
