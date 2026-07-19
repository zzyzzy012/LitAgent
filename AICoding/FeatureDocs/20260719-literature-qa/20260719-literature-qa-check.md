# 文献问答功能自检文档

## 1. 本次完成内容

- 新增基于现有文献检索结果的 AI 问答 API：`POST /api/retrieval/answers`。
- 新增 chat provider 后端封装，API Key 仍只从后端 `.env` 读取。
- 新增 RAG 问答 service，保留 sources、evidence map 和 limitations。
- 新增 `/papers` 页面问答面板，支持配置 embedding/chat provider 并展示答案来源。
- 支持用户在前端临时填写 embedding/chat API Key；未填写时回退后端 `.env`。
- 第一版未新增数据库表、迁移、依赖或问答历史保存。

## 2. 修改文件列表

| 文件 | 修改说明 |
| --- | --- |
| `AICoding/FeatureDocs/20260719-literature-qa/20260719-literature-qa-requirement.md` | 新增需求文档 |
| `AICoding/FeatureDocs/20260719-literature-qa/20260719-literature-qa-design.md` | 新增技术方案文档 |
| `AICoding/FeatureDocs/20260719-literature-qa/20260719-literature-qa-task.md` | 新增并更新任务拆解 |
| `AICoding/FeatureDocs/20260719-literature-qa/20260719-literature-qa-check.md` | 新增自检文档 |
| `apps/api/app/schemas/qa.py` | 新增问答请求、响应、来源和 evidence map schema |
| `apps/api/app/schemas/retrieval.py` | 为 embedding provider 配置增加临时 API Key 字段 |
| `apps/api/app/services/llm/model_provider_service.py` | 新增 chat provider 配置归一化、请求级 API Key 和 LiteLLM chat completion 调用 |
| `apps/api/app/services/rag/answer_service.py` | 新增 RAG 问答生成、来源编号、prompt 构造、JSON 解析和 evidence map 校验 |
| `apps/api/app/api/routes/retrieval.py` | 新增 `/answers` route 和错误码映射 |
| `apps/api/app/api/routes/papers.py` | 向量入库入口透传临时 embedding API Key |
| `apps/web/src/features/papers/types/qa.ts` | 新增前端问答类型 |
| `apps/web/src/features/papers/types/retrieval.ts` | 为 embedding provider 类型增加临时 API Key 字段 |
| `apps/web/src/features/papers/services/qaService.ts` | 新增前端问答 API 封装和字段转换 |
| `apps/web/src/features/papers/services/retrievalService.ts` | 向量入库和检索请求支持临时 API Key |
| `apps/web/src/features/papers/components/LiteratureQaPanel.tsx` | 新增问答 UI |
| `apps/web/src/features/papers/components/RetrievalQueryPanel.tsx` | 检索面板支持临时 embedding API Key |
| `apps/web/src/features/papers/components/PaperUploadPanel.tsx` | 初始化 embedding API Key 配置字段 |
| `apps/web/src/app/papers/page.tsx` | 挂载问答面板 |

## 3. 验证方式

| 验证项 | 验证命令或方式 | 结果 |
| --- | --- | --- |
| 后端 Python 编译 | `uv run python -m compileall apps/api/app` | 通过 |
| 前端 lint | `pnpm run lint` | 通过 |
| 前端生产构建 | `pnpm run build` | 通过，API Key 字段调整后已重跑通过 |

## 4. 功能检查

- [x] 页面是否可访问：`/papers` 构建通过。
- [x] 表单校验是否正常：前端校验问题至少 2 个字符，后端 schema 校验 2-1000 字符。
- [x] API 是否返回预期结果：schema 和 route 编译通过，真实模型调用需配置 `.env` 后人工验证。
- [x] 后端 route 是否只做入口，复杂逻辑是否放在 service：问答逻辑在 `answer_service.py`。
- [x] 数据库迁移、索引、pgvector 字段是否符合已确认方案：本次无数据库变更。
- [x] RAG 检索结果是否保留 paper_id、chunk_id、页码、章节等来源信息：sources 保留对应字段。
- [x] 生成内容是否区分上传文献、联网搜索和模型归纳来源：第一版只返回 `uploaded_paper` 来源。
- [x] 引用、作者、年份、DOI、数据来源是否可追踪，是否不存在虚构引用：prompt 禁止虚构，evidence map 只保留本次来源 ID。
- [x] API Key、用户上传文件、论文草稿和完整 prompt 是否未进入前端或普通日志：API Key 可临时从前端发送，但不落库、不响应回显、不写普通日志；未填写时仍只后端读取。
- [x] 错误状态是否处理：前后端均返回友好错误。
- [x] 加载状态是否处理：问答中按钮展示 `回答中`。
- [x] 空状态是否处理：无来源时返回缺少依据提示。
- [x] 权限限制是否正确：本地单用户版本未新增权限，后端不接受文件路径。
- [x] 移动端基础布局是否正常：问答面板使用响应式 grid。

## 5. 测试结果

- `uv run python -m compileall apps/api/app`：通过。
- `pnpm run lint`：通过。
- `pnpm run build`：通过。

## 6. 已知问题

- 未做真实外部模型调用验证，因为需要可用的 provider API Key 和已有向量数据。
- 第一版不保存问答历史，刷新后结果不会保留。

## 7. 风险说明

- embedding/chat API Key 可临时经过浏览器发送到本地后端；第一版不保存，适合本地单用户部署。
- chat provider 会接收用户问题和检索到的文献片段；UI 已提示不会发送整篇 PDF。
- 模型可能返回不严格 JSON，后端会返回 `ANSWER_RESPONSE_INVALID`，后续可考虑更强的结构化输出约束。
- 不做 rerank，答案质量依赖现有 embedding 检索质量。

## 8. 待用户验收事项

- 可以在 UI 中临时填写 provider API Key，或配置 `.env` 中对应 provider 的 API Key。
- 确认已有文献完成解析、切分和向量入库。
- 在 `/papers` 页面输入问题，检查答案、来源和 evidence map 是否符合预期。
