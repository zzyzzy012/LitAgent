# Paper Ingest Pipeline 技术方案

## 1. 功能范围

新增基于 PostgreSQL 的轻量 ingest 任务表和 FastAPI 进程内 worker。上传 PDF 后创建任务，由后端执行解析、切分和向量入库。前端只负责发起上传、查看任务状态和重试失败任务。

## 2. 页面路径设计

| 页面 | 路径 | 说明 |
| --- | --- | --- |
| 资料库 | `/papers` | 上传资料、查看 ingest 状态、失败重试、查看分片、删除 |

## 3. API 设计

| 方法 | 路径 | 说明 | 是否新增 |
| --- | --- | --- | --- |
| POST | `/api/papers` | 上传资料；PDF 自动创建 ingest job | 修改 |
| GET | `/api/papers` | 返回资料列表和 latest ingest job | 修改 |
| POST | `/api/papers/{paper_id}/ingest` | 创建或重试 ingest job | 新增 |
| GET | `/api/papers/{paper_id}/ingest-jobs` | 查看单篇资料任务历史 | 新增 |
| GET | `/api/papers/ingest-jobs` | 按状态查看任务列表 | 新增 |
| DELETE | `/api/papers/{paper_id}` | running job 存在时拒绝删除 | 修改 |

## 4. 数据库设计

### 新增表

`paper_ingest_jobs`

| 字段 | 类型 | 可空 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| id | varchar(36) | 否 | 无 | 主键 |
| paper_id | varchar(36) | 否 | 无 | 关联 papers.id |
| status | varchar(32) | 否 | queued | queued/running/succeeded/failed/canceled |
| stage | varchar(32) | 否 | queued | queued/parsing/chunking/embedding/completed |
| attempt_count | integer | 否 | 0 | 已尝试次数 |
| max_attempts | integer | 否 | 3 | 最大尝试次数 |
| error_code | varchar(64) | 是 | null | 稳定错误码 |
| error_message | text | 是 | null | 面向用户的错误信息 |
| embedding_config_id | varchar(36) | 是 | null | 指定 embedding 配置，null 表示默认配置 |
| started_at | timestamptz | 是 | null | 开始时间 |
| finished_at | timestamptz | 是 | null | 结束时间 |
| locked_at | timestamptz | 是 | null | worker 锁定时间 |
| created_at | timestamptz | 否 | now() | 创建时间 |
| updated_at | timestamptz | 否 | now() | 更新时间 |

### 索引

- `ix_paper_ingest_jobs_paper_id`
- `ix_paper_ingest_jobs_status`
- `ix_paper_ingest_jobs_status_created_at`

### 迁移影响

新增表和索引，不回填已有数据。已有 papers、chunks、embeddings 数据不修改。

## 5. 后端设计

| 类型 | 路径 | 职责 |
| --- | --- | --- |
| model | `apps/api/app/db/models.py` | 新增 `PaperIngestJob` ORM |
| migration | `apps/api/app/db/migrations/20260720_create_paper_ingest_jobs.sql` | 新增任务表 |
| schema | `apps/api/app/schemas/paper_ingest.py` | 任务请求和响应 |
| schema | `apps/api/app/schemas/papers.py` | paper 响应携带 latest job |
| service | `apps/api/app/services/papers/paper_ingest_service.py` | 创建、查询、锁定、执行和更新 job |
| worker | `apps/api/app/tasks/paper_ingest_worker.py` | 后台循环拉取 queued job |
| route | `apps/api/app/api/routes/papers.py` | 新增 ingest API 并接入上传 |
| startup | `apps/api/app/main.py` | FastAPI lifespan 启停 worker |

## 6. Ingest 状态机

```text
queued -> running/parsing -> running/chunking -> running/embedding -> succeeded/completed
queued -> running/* -> failed
running 超时且 attempt_count < max_attempts -> queued
```

stage 只表示当前阶段，status 表示任务总状态。

## 7. Worker 设计

- worker 每隔 2 秒扫描一条 queued job。
- 每次锁定 job 后新建数据库 session。
- 执行顺序为 parse、chunk、embedding。
- embedding provider 在 worker 内通过默认配置解析。
- 捕获业务错误后写入 `error_code/error_message`。
- 日志只记录 job id、paper id、stage 和错误码，不记录 PDF 全文、chunk 全文或 API Key。

## 8. Agent / RAG / PDF 设计

- parse 继续使用 `paper_parse_service.parse_paper`。
- chunk 继续使用 `paper_chunk_service.rebuild_paper_chunks`。
- embedding 继续使用 `embedding_service.build_paper_embeddings`。
- chunk 和 embedding 仍保留 paper_id、chunk_id、页码、章节、模型和维度字段。
- 外部 embedding provider 只接收 chunk 文本，不接收整篇 PDF。

## 9. 前端设计

| 文件 | 职责 |
| --- | --- |
| `apps/web/src/features/papers/types/paper.ts` | 新增 ingest 类型 |
| `apps/web/src/features/papers/services/paperService.ts` | 新增 startPaperIngest/listPaperIngestJobs |
| `apps/web/src/features/papers/components/PaperUploadPanel.tsx` | 上传后不再前端串联处理，改为轮询 job 状态 |

## 10. 错误处理

- `PAPER_NOT_FOUND` 返回 404。
- `PAPER_INGEST_RUNNING` 返回 409。
- `PAPER_INGEST_UNSUPPORTED_TYPE` 返回 400。
- provider/embedding 失败标记 job failed，不删除资料。
- 数据库异常返回统一 503 或 500。

## 11. 安全与隐私

- API Key 只在后端 provider config service 读取。
- 前端不携带 provider API Key。
- 日志不记录 PDF 全文、chunk 全文、完整 prompt 或 API Key。
- 文件路径不返回前端。
- 删除资料时需检查 running job，避免并发写入和删除冲突。

## 12. 验证方案

- 执行数据库迁移。
- `uv run python -m compileall app`
- 前端 `pnpm run lint`
- 前端 `pnpm exec tsc --noEmit --incremental false`
- 前端 `pnpm run build`
- 手工验证上传 PDF 后生成 job，关闭前端页面后后端继续处理。
- 手工验证失败 job 可重试。
- 手工验证 running job 删除会被拒绝。

## 13. 命名确认清单

- 分支：`feature/20260720-paper-ingest-pipeline`
- FeatureDocs：`AICoding/FeatureDocs/20260720-paper-ingest-pipeline`
- 数据表：`paper_ingest_jobs`
- ORM：`PaperIngestJob`
- schema：`paper_ingest.py`
- service：`paper_ingest_service.py`
- worker：`paper_ingest_worker.py`
- API：`POST /api/papers/{paper_id}/ingest`

## 14. 风险与取舍

- 进程内 worker 不适合多实例部署，第一版面向本地轻量单实例。
- API 进程重启会中断当前执行步骤，但 job 状态保留在数据库，可恢复重试。
- 长耗时 embedding 仍占用 API 进程资源，后续可迁移 Celery/Redis。
