# Paper Ingest Pipeline 需求文档

## 1. 功能名称

后端资料 ingest 流水线。

## 2. 功能背景

当前 PDF 上传后由前端串联调用解析、切分和向量入库接口。用户关闭页面或浏览器刷新时，处理链路会中断，失败状态也只能停留在前端临时状态中。

第二阶段需要把处理链路迁移到后端，让用户上传后即使关闭页面，任务也能继续执行，并在重新打开资料库时看到最新状态。

## 3. 功能目标

- 上传 PDF 后自动创建后端 ingest job。
- 后端 worker 执行 parse、chunk、embedding。
- 前端不再直接串联长耗时处理接口。
- 前端通过任务状态展示队列、处理中、成功、失败。
- 失败任务支持单个和批量重试。
- API 重启后可以恢复未完成任务。
- 删除资料时，如果存在 running job，后端拒绝删除。

## 4. 页面需求

- `/papers` 上传成功后展示“已加入处理队列”。
- 表格状态基于 latest ingest job 展示。
- 存在 queued/running job 时，前端自动轮询刷新。
- 失败项重试调用后端 ingest API。

## 5. 数据需求

- 新增 `paper_ingest_jobs` 表记录任务状态。
- `GET /api/papers` 返回每篇资料最新 ingest job。
- 不修改 pgvector 字段维度。
- 不修改已有 paper chunk 和 embedding 来源字段。

## 6. 权限需求

当前为本地单用户版本，不新增登录权限。后续多用户能力引入后，paper 和 ingest job 查询必须加用户或工作区边界。

## 7. 边界情况

- 非 PDF 上传后只归档，不创建 ingest job。
- embedding provider 未配置或密钥缺失时，job 标记 failed，资料保留。
- API 重启后，旧 running job 可恢复为 queued 并重试。
- 达到最大重试次数后不再自动恢复。
- 删除 running job 对应资料时返回错误。

## 8. 暂不实现内容

- 不引入 Redis。
- 不引入 Celery / RQ / Dramatiq。
- 不实现分布式 worker。
- 不实现取消任务按钮。
- 不实现后端分页筛选。
