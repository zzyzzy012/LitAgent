# Papers Library UI 技术方案

## 1. 功能范围

本次重构首页与资料库页面信息架构。首页承载资料库问答；资料库页面聚焦批量上传、自动处理、资料表格管理、筛选、查看分片、批量重试和批量删除。

后端本阶段只新增资料删除能力，不引入任务队列、不新增数据库迁移。

## 2. 页面路径设计

| 页面 | 路径 | 说明 |
| --- | --- | --- |
| 首页 | `/` | 放置向资料库提问 |
| 资料库 | `/papers` | 上传、自动处理、表格管理、筛选、查看分片、删除 |

## 3. API 设计

| 方法 | 路径 | 说明 | 是否新增 |
| --- | --- | --- | --- |
| POST | `/api/papers` | 批量上传 | 否 |
| POST | `/api/papers/{paper_id}/parse` | 解析 PDF | 否 |
| POST | `/api/papers/{paper_id}/chunks` | 重建 chunk | 否 |
| POST | `/api/papers/{paper_id}/embeddings` | 向量入库 | 否 |
| GET | `/api/papers/{paper_id}/chunks` | 查看分片 | 否 |
| DELETE | `/api/papers/{paper_id}` | 删除资料及关联数据 | 是 |

## 4. 数据库设计

不新增表、不新增字段、不新增迁移。

删除资料依赖现有外键 cascade：

- `paper_sections.paper_id -> papers.id`
- `paper_chunks.paper_id -> papers.id`
- `paper_embeddings.paper_id -> papers.id`

后端删除 service 删除 `Paper` ORM 行并提交，由数据库 cascade 清理关联数据。

## 5. 后端设计

| 类型 | 名称或路径 | 职责 |
| --- | --- | --- |
| route | `apps/api/app/api/routes/papers.py` | 新增 DELETE 入口 |
| schema | `apps/api/app/schemas/papers.py` | 新增删除响应 |
| service | `apps/api/app/services/papers/paper_delete_service.py` | 删除数据库记录和本地文件目录 |

### route 边界

route 只接收 `paper_id`、调用 service、转换错误为 HTTP 响应。

### service 逻辑

- 查询 paper，不存在返回 `PAPER_NOT_FOUND`。
- 删除 `storage/uploads/{paper_id}` 目录。
- 删除 `storage/extracted/{paper_id}` 目录。
- 删除数据库 `papers` 行。
- 提交事务。

文件目录删除必须校验 resolved path 位于对应 storage root 内，不返回本地绝对路径。

## 6. Agent / RAG / PDF 设计

- 上传后自动处理仍走现有 parse、chunks、embeddings API。
- RAG 数据继续保留 `paper_id`、`chunk_id`、页码、章节等来源字段。
- 首页 QA 只发送问题和命中片段给 chat provider，不发送整篇 PDF。
- 联网搜索只发送 query。
- 后续 ingest 流水线应将 parse、chunk、embedding 放入后端任务，避免页面关闭导致中断。

## 7. 组件设计

| 组件 | 文件路径 | 职责 |
| --- | --- | --- |
| LiteratureQaPanel | `apps/web/src/features/papers/components/LiteratureQaPanel.tsx` | 首页问答入口 |
| PaperUploadPanel | `apps/web/src/features/papers/components/PaperUploadPanel.tsx` | 资料库上传、自动处理、表格、筛选、批量操作、分片查看 |

## 8. PaperUploadPanel 状态设计

- `papers`：当前资料列表。
- `processingByPaperId`：前端临时处理状态。
- `chunkResults`：已展开的分片预览。
- `selectedPaperIds`：表格勾选状态。
- `deletingPaperIds`：删除中的资料。
- `searchQuery`：关键词搜索。
- `statusFilter`：状态筛选。
- `typeFilter`：文件类型筛选。
- `yearFilter`：年份筛选。

## 9. 筛选规则

- 关键词：匹配原始文件名、标题、作者、年份。
- 状态：全部、处理中、可提问、处理失败、待处理、已归档。
- 类型：全部、PDF、其他格式。
- 年份：全部、已识别年份、年份未知。

第一阶段全部在前端基于 `GET /api/papers` 返回值筛选。后续数据量变大后再迁移到后端分页与查询参数。

## 10. 表格操作规则

- 正在处理中的资料不允许勾选删除。
- 只有 PDF 且处理失败的资料允许重试。
- “重试全部失败项”不依赖勾选。
- 查看分片仅在 `chunkCount > 0` 时启用。
- 删除前使用浏览器确认框二次确认。

## 11. 文件变更清单

| 类型 | 路径 | 操作 | 用途 |
| --- | --- | --- | --- |
| 前端页面 | `apps/web/src/app/page.tsx` | 修改 | 首页放 QA |
| 前端页面 | `apps/web/src/app/papers/page.tsx` | 修改 | 资料库只放管理页 |
| 前端组件 | `apps/web/src/features/papers/components/PaperUploadPanel.tsx` | 重构 | 新资料库管理 UI |
| 前端组件 | `apps/web/src/features/papers/components/LiteratureQaPanel.tsx` | 修改 | 更新 API Key 提示 |
| 前端 service | `apps/web/src/features/papers/services/paperService.ts` | 修改 | 新增 deletePaper |
| 前端 types | `apps/web/src/features/papers/types/paper.ts` | 修改 | 新增删除响应类型 |
| 后端 route | `apps/api/app/api/routes/papers.py` | 修改 | 新增 DELETE |
| 后端 schema | `apps/api/app/schemas/papers.py` | 修改 | 新增删除响应 |
| 后端 service | `apps/api/app/services/papers/paper_delete_service.py` | 新增 | 删除资料 |

## 12. 安全与隐私

- 前端不接触 API Key 和本地绝对路径。
- 上传文件保存于本地 storage。
- 删除 service 必须校验删除路径在 storage root 内。
- 普通日志不记录 PDF 全文、chunk 全文或 API Key。

## 13. 测试方案

- 后端：`uv run python -m compileall app`
- 前端：`pnpm run lint`
- 前端：`pnpm exec tsc --noEmit --incremental false`
- 前端：`pnpm run build`
- 手工：访问 `/` 确认 QA 可展示；访问 `/papers` 确认上传区、筛选、批量选择、批量删除、批量重试、查看分片可用。

## 14. 后续 ingest 方案

第二阶段新增：

- `paper_ingest_jobs` 表记录任务状态、阶段、错误、重试次数。
- `POST /api/papers/{paper_id}/ingest` 创建或重试任务。
- paper list 返回 ingest 状态。
- 后端 worker 执行 parse、chunk、embedding。
- 前端轮询状态，不再直接串联长耗时处理接口。
