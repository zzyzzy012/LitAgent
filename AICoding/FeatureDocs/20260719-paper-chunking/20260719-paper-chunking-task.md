# 文档切分任务拆解文档

## 1. 关联文档

- 需求文档：`AICoding/FeatureDocs/20260719-paper-chunking/20260719-paper-chunking-requirement.md`
- 技术方案文档：`AICoding/FeatureDocs/20260719-paper-chunking/20260719-paper-chunking-design.md`

## 2. 分支信息

- 建议分支名：`feature/20260719-paper-chunking`
- 用户是否已确认：是

## 3. 任务列表

- [x] 确认进入 Executor Mode
- [x] 确认分支名和文件变更清单
- [x] 创建或切换到 `feature/20260719-paper-chunking`
- [x] 在 `apps/api/app/core/config.py` 增加 RAG chunk 长度和 overlap 配置
- [x] 新增 `apps/api/app/services/rag/paper_chunk_service.py`
- [x] 将 RAG 切分逻辑从解析 service 中拆出或改为调用 chunk service
- [x] 在 `apps/api/app/schemas/papers.py` 增加 chunk 响应 schema
- [x] 在 `apps/api/app/api/routes/papers.py` 增加 chunk 生成和查询 API
- [x] 在 `apps/web/src/features/papers/types/paper.ts` 增加前端 chunk 类型
- [x] 在 `apps/web/src/features/papers/services/paperService.ts` 增加 chunk API 封装
- [x] 在 `apps/web/src/features/papers/components/PaperUploadPanel.tsx` 增加切分交互和预览
- [x] 添加或更新后端切分纯函数测试
- [x] 本地验证 API 成功和失败路径
- [x] 本地验证前端 `/papers` 基础交互
- [x] 更新自检文档

## 4. 不做事项

- 不新增数据库表或字段。
- 不新增迁移文件。
- 不生成 embedding。
- 不新增 pgvector 字段或索引。
- 不调用外部模型。
- 不调用联网搜索。
- 不引入新依赖。
- 不创建 commit、merge、push 或部署。

## 5. 风险点

- 现有 `paper_parse_service.py` 已包含 `_build_chunks`，拆分时需要保持现有解析 API 行为不破坏。
- 重新切分会替换 `paper_chunks`，需要确保同一事务内更新 chunk 和 `papers.chunk_count`。
- overlap 可能导致重复文本，后续检索阶段需要考虑去重。
- 低质量 PDF 的页码、章节识别可能不稳定，必须保留质量标记。
