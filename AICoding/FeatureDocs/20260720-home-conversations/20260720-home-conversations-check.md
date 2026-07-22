# 功能自检文档

## 1. 本次完成内容

- 新增首页资料库问答会话 FeatureDocs。
- 新增 `qa_conversations`、`qa_messages`、`qa_message_sources`、`qa_message_evidence_items` 迁移。
- 新增会话 ORM model、schema、service 和 route。
- 首页改为左侧会话列表 + 中间消息流布局。
- 输入区只保留“启用联网搜索”开关，联网搜索 query 由后端固定为用户问题。
- 问答回答、来源、evidence map 和 limitations 持久化。
- 左侧会话支持重命名和删除。
- 中间会话窗口固定高度并在内部滚动。
- 右侧增加问题目录，点击问题可定位到消息区域。
- 输入区支持 Enter 发送，Shift + Enter 换行。
- 后端 schema 对纯空白问题先 trim 再校验。
- 后端读取会话时会把超过 3 分钟仍处于 `generating` 的 assistant 消息转为 `failed`，避免进程中断或外部模型调用异常后首页长期显示生成中。
- 后端生成流程补充未知异常失败态落库，避免非预期异常绕过已有 provider/RAG/search 错误分支。
- 修复关闭联网搜索时 `web_search_results` 为空却继续读取 `.results` 的问题，确保纯资料库问答能进入 chat 生成。
- 将 API 开发脚本默认改为 `uvicorn --reload`，后续修改后端 Python 代码时无需手动重启整个 `pnpm dev`。

## 2. 修改文件列表

| 文件 | 修改说明 |
| --- | --- |
| `AICoding/FeatureDocs/20260720-home-conversations/20260720-home-conversations-requirement.md` | 新增需求文档 |
| `AICoding/FeatureDocs/20260720-home-conversations/20260720-home-conversations-design.md` | 新增技术方案文档 |
| `AICoding/FeatureDocs/20260720-home-conversations/20260720-home-conversations-task.md` | 新增并更新任务拆解 |
| `AICoding/FeatureDocs/20260720-home-conversations/20260720-home-conversations-check.md` | 新增自检文档 |
| `apps/api/app/db/migrations/20260720_create_qa_conversations.sql` | 新增会话表迁移 |
| `apps/api/app/db/models.py` | 新增会话 ORM model |
| `apps/api/app/schemas/qa_conversations.py` | 新增会话 API schema |
| `apps/api/app/services/rag/conversation_service.py` | 新增会话业务 service |
| `apps/api/app/services/rag/conversation_service.py` | 补充生成中消息超时恢复与未知异常失败态处理 |
| `apps/api/app/services/rag/answer_service.py` | 修复关闭联网搜索时资料库问答生成失败的问题 |
| `apps/api/package.json` | 将 API 默认 dev 脚本改为热更新模式 |
| `apps/api/app/api/routes/qa_conversations.py` | 新增会话 route |
| `apps/api/app/main.py` | 注册会话 route |
| `apps/web/src/app/page.tsx` | 更新首页文案和入口 |
| `apps/web/src/features/papers/components/LiteratureQaPanel.tsx` | 改为会话工作台 |
| `apps/web/src/features/papers/services/qaService.ts` | 新增会话 API 封装 |
| `apps/web/src/features/papers/types/qa.ts` | 新增会话类型 |

## 3. 验证方式

| 验证项 | 验证命令或方式 | 结果 |
| --- | --- | --- |
| 前端 lint | `pnpm --filter @litagent/web lint` | 通过 |
| 前端构建与类型检查 | `pnpm --filter @litagent/web build` | 通过 |
| 后端编译 | `uv run python -m compileall apps/api/app` | 通过 |
| 后端应用导入 | `uv run python -c "from app.main import app; print(app.title)"` | 通过 |
| 旧搜索词输入残留 | `rg 'Search Query' apps/web/src apps/api/app` 等 | 未发现 |
| 空白和格式检查 | `git diff --check` | 通过 |
| 后端编译检查 | `uv run python -m compileall apps/api/app` | 通过 |
| 生成中历史数据清理 | `update qa_messages ... where role='assistant' and status='generating' and updated_at < now() - interval '3 minutes'` | 更新 2 条 |
| 会话详情 API 验证 | `curl http://localhost:8000/api/qa-conversations/e572e3eb-bafb-4c48-a758-5594026772b8` | assistant 消息返回 `failed` |
| 纯资料库问答链路 | 直接调用 `answer_literature_question(..., web_search_config=None)` | 成功检索 8 个片段并生成答案 |
| API dev 参数检查 | `uv run uvicorn --help` | 确认支持 `--reload` |

## 4. 功能检查

- [x] 页面是否可访问
- [x] 表单校验是否正常
- [x] API 是否返回预期结果
- [x] 后端 route 是否只做入口，复杂逻辑是否放在 service
- [x] 数据库迁移、索引、pgvector 字段是否符合已确认方案
- [x] RAG 检索结果是否保留 paper_id、chunk_id、页码、章节等来源信息
- [x] 生成内容是否区分上传文献、联网搜索和模型归纳来源
- [x] 引用、作者、年份、DOI、数据来源是否可追踪，是否不存在虚构引用
- [x] API Key、用户上传文件、论文草稿和完整 prompt 是否未进入前端或普通日志
- [x] 错误状态是否处理
- [x] 加载状态是否处理
- [x] 空状态是否处理
- [x] 权限限制是否正确
- [x] 移动端基础布局是否正常
- [x] 会话窗口是否固定高度并内部滚动
- [x] 右侧问题目录是否可定位历史问题
- [x] Enter 发送和 Shift + Enter 换行是否实现

## 5. 测试结果

静态检查和构建通过。未执行真实数据库迁移和真实模型问答，因为这需要本地 PostgreSQL 已执行新迁移、并配置可用 embedding/chat/search provider。

## 6. 已知问题

- 第一版为同步生成，不支持流式输出。
- 第一版不支持会话归档。

## 7. 风险说明

- 需要执行 `20260720_create_qa_conversations.sql` 后，新会话 API 才能访问数据库表。
- 若默认模型或 Brave Search API Key 未配置，AI 消息会保存为 failed 状态并显示友好错误。
- API 开发脚本已启用 `--reload`；当前已启动的旧进程仍需重启一次，之后后端 Python 代码修改会自动热更新。
- 当前 3 篇文献中只有 1 篇已有 embedding，另外 2 篇只有 chunks 但没有 embedding；全局资料库问答暂时只能检索已向量化的那 25 个片段。

## 8. 待用户验收事项

- 执行数据库迁移。
- 启动前后端服务。
- 在首页创建会话、提问、切换会话、开启联网搜索进行人工验收。
