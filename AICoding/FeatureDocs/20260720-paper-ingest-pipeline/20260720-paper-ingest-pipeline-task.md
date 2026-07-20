# Paper Ingest Pipeline 任务拆解

## 1. 关联文档

- 需求文档：`AICoding/FeatureDocs/20260720-paper-ingest-pipeline/20260720-paper-ingest-pipeline-requirement.md`
- 技术方案：`AICoding/FeatureDocs/20260720-paper-ingest-pipeline/20260720-paper-ingest-pipeline-design.md`

## 2. 分支信息

- 分支名：`feature/20260720-paper-ingest-pipeline`
- 用户是否已确认：是

## 3. 任务列表

- [x] 新增 `paper_ingest_jobs` 迁移
- [x] 新增 `PaperIngestJob` ORM
- [x] 新增 ingest schema
- [x] 新增 ingest service
- [x] 新增后台 worker
- [x] FastAPI lifespan 启停 worker
- [x] 上传 PDF 后自动创建 ingest job
- [x] 新增 ingest 查询和重试 API
- [x] `GET /api/papers` 返回 latest ingest job
- [x] 删除资料时拒绝 running job
- [x] 前端类型和 service 改造
- [x] 前端上传后取消串联处理
- [x] 前端状态展示改为 latest ingest job
- [x] 前端 queued/running 状态轮询
- [x] 失败项批量重试改为调用 ingest API
- [x] 执行数据库迁移
- [x] 运行本地验证
- [x] 更新任务完成状态

## 4. 不做事项

- 不引入 Redis。
- 不引入 Celery/RQ/Dramatiq。
- 不实现取消任务按钮。
- 不实现分布式 worker。
- 不修改 pgvector 维度。

## 5. 风险点

- 进程内 worker 仅适合当前单实例轻量部署。
- API 重启会中断正在执行的步骤，但任务可通过数据库状态恢复。
- embedding provider 未配置时 job 会失败，用户需要先在设置页配置 provider。
