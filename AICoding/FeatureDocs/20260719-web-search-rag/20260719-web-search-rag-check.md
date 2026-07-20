# 联网搜索增强问答功能自检文档

## 1. 本次完成内容

- 在现有文献问答 API 中增加 `web_search_config`。
- 新增 Brave Search service 和可选调试 API：`POST /api/search/web`。
- 问答 sources 支持 `uploaded_paper` 和 `web_search`。
- answer service 合并本地文献来源 `P*` 和联网来源 `W*` 后生成答案。
- evidence map 支持 `uploaded_paper`、`web_search` 和 `model_summary`。
- 前端问答面板增加“启用联网搜索”开关、Brave API Key、搜索 query、结果数量和 timeout 配置。
- 未新增数据库表、迁移、依赖或搜索历史保存。

## 2. 修改文件列表

| 文件 | 修改说明 |
| --- | --- |
| `AICoding/FeatureDocs/20260719-web-search-rag/20260719-web-search-rag-requirement.md` | 新增需求文档 |
| `AICoding/FeatureDocs/20260719-web-search-rag/20260719-web-search-rag-design.md` | 新增技术方案文档 |
| `AICoding/FeatureDocs/20260719-web-search-rag/20260719-web-search-rag-task.md` | 新增并更新任务拆解 |
| `AICoding/FeatureDocs/20260719-web-search-rag/20260719-web-search-rag-check.md` | 新增自检文档 |
| `apps/api/app/core/config.py` | 增加 Brave API Key 环境变量读取 |
| `apps/api/app/main.py` | 注册 search router |
| `apps/api/app/schemas/search.py` | 新增联网搜索请求和响应 schema |
| `apps/api/app/services/search/search_service.py` | 新增 Brave Search 调用和结果标准化 |
| `apps/api/app/api/routes/search.py` | 新增独立搜索调试 API |
| `apps/api/app/schemas/qa.py` | 问答请求和 sources 支持联网搜索 |
| `apps/api/app/services/rag/answer_service.py` | 合并本地文献与联网来源 |
| `apps/api/app/api/routes/retrieval.py` | 问答入口透传搜索配置并处理搜索错误 |
| `apps/web/src/features/papers/types/search.ts` | 新增联网搜索前端类型 |
| `apps/web/src/features/papers/services/searchService.ts` | 新增联网搜索前端 service 和配置映射 |
| `apps/web/src/features/papers/types/qa.ts` | 问答类型支持联网来源 |
| `apps/web/src/features/papers/services/qaService.ts` | 问答请求透传 `webSearchConfig` |
| `apps/web/src/features/papers/components/LiteratureQaPanel.tsx` | 增加联网搜索 UI 和联网来源展示 |

## 3. 验证方式

| 验证项 | 验证命令或方式 | 结果 |
| --- | --- | --- |
| 后端 Python 编译 | `uv run python -m compileall apps/api/app` | 通过 |
| 前端 lint | `pnpm run lint` | 通过 |
| 前端生产构建 | `pnpm run build` | 通过 |

## 4. 功能检查

- [x] 页面是否可访问：`/papers` 构建通过。
- [x] 表单校验是否正常：搜索 query、count、timeout 前后端均有限制。
- [x] API 是否返回预期结果：schema、route 和 service 编译通过；真实 Brave 调用需配置 API Key 后验收。
- [x] 后端 route 是否只做入口，复杂逻辑是否放在 service：Brave 调用在 `search_service.py`，问答合并在 `answer_service.py`。
- [x] 数据库迁移、索引、pgvector 字段是否符合已确认方案：本次无数据库变更。
- [x] RAG 检索结果是否保留 paper_id、chunk_id、页码、章节等来源信息：本地来源仍保留。
- [x] 生成内容是否区分上传文献、联网搜索和模型归纳来源：source type 支持三类。
- [x] 引用、作者、年份、DOI、数据来源是否可追踪，是否不存在虚构引用：prompt 和 evidence map 校验要求来源 ID 必须来自本次 sources。
- [x] API Key、用户上传文件、论文草稿和完整 prompt 是否未进入前端或普通日志：Brave API Key 不落库、不回显；联网搜索只发送 query。
- [x] 错误状态是否处理：新增稳定搜索错误码。
- [x] 加载状态是否处理：沿用问答加载状态。
- [x] 空状态是否处理：搜索为空时可继续本地文献问答；全部为空不生成事实性答案。
- [x] 权限限制是否正确：本地单用户版本未新增权限。
- [x] 移动端基础布局是否正常：联网搜索配置使用响应式 grid。

## 5. 测试结果

- `uv run python -m compileall apps/api/app`：通过。
- `pnpm run lint`：通过。
- `pnpm run build`：通过。

## 6. 已知问题

- 未做真实 Brave API 调用验证，因为需要可用 Brave API Key 和网络访问。
- 第一版不保存搜索历史，刷新后无法复现同批联网结果。
- 第一版不抓网页全文，搜索结果只包含标题、URL 和摘要。

## 7. 风险说明

- 搜索 query 会发送给 Brave，用户应避免输入完整论文、完整草稿或敏感个人信息。
- 搜索摘要可能不完整，政策细节需要打开原始 URL 复核。
- 不自动判断是否需要联网搜索，用户需要手动打开开关。

## 8. 待用户验收事项

- 填写 Brave API Key，或在 `.env` 配置 `BRAVE_API_KEY`。
- 在 `/papers` 页面开启联网搜索，输入政策类问题。
- 检查 sources 中是否出现 `W1/W2` 联网来源，并确认答案 evidence map 能追踪到 `web_search`。
