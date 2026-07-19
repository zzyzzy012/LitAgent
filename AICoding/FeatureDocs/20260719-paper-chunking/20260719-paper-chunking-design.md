# 文档切分技术方案文档

## 1. 功能范围

本功能将 PDF 解析后的文本切分为适合 RAG 的 chunk。第一版聚焦后端切分逻辑、API 契约、前端触发与预览，不生成 embedding，不调用外部模型，不新增数据库 schema。

## 2. 页面路径设计

| 页面 | 路径 | 说明 |
| --- | --- | --- |
| 资料库 | `/papers` | 展示资料列表、解析状态、切分入口和 chunk 预览 |

## 3. API 设计

| 方法 | 路径 | 说明 | 是否需要登录 |
| --- | --- | --- | --- |
| `POST` | `/api/papers/{paper_id}/chunks` | 基于已解析结果重新生成 RAG chunks | 否 |
| `GET` | `/api/papers/{paper_id}/chunks` | 获取当前文档 chunk 预览 | 否 |

`POST /chunks` 不接收论文正文，只接收 `paper_id`，后端从已解析的页级文本或已有解析结果中构建 chunk。

`GET /chunks` 建议支持查询参数：

| 参数 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `limit` | int | `30` | 返回 chunk 数量上限 |
| `offset` | int | `0` | 分页偏移 |

## 4. 数据库设计

### 新增表

无。

### 修改表

无。

### 字段说明

复用现有 `paper_chunks`：

| 字段 | 用途 |
| --- | --- |
| `id` | chunk ID，后续引用和 evidence map 的来源 ID |
| `paper_id` | 来源文献 ID |
| `section_id` | 来源章节 ID |
| `chunk_index` | 文档内稳定顺序 |
| `section_title` | 章节标题 |
| `chunk_text` | chunk 文本 |
| `source_page_start` | 来源起始页 |
| `source_page_end` | 来源结束页 |
| `parse_quality` | chunk 质量标记 |

### 迁移、索引与 pgvector

- 不新增迁移。
- 不新增索引。
- 不新增 pgvector 字段。
- 后续 embedding 阶段再单独设计 `paper_embeddings`、向量维度、模型和距离函数。

### 来源追踪字段

RAG 后续检索必须沿用 `paper_chunks.id` 作为 `chunk_id`，并保留 `paper_id`、页码、章节和 `chunk_index`。

## 4.1 后端设计

| 类型 | 名称或路径 | 职责 |
| --- | --- | --- |
| route | `apps/api/app/api/routes/papers.py` | 增加 chunk 生成和查询入口 |
| schema | `apps/api/app/schemas/papers.py` | 增加 chunk 请求/响应 schema |
| service | `apps/api/app/services/rag/paper_chunk_service.py` | RAG 文档切分、质量判断、结果入库 |
| service | `apps/api/app/services/papers/paper_parse_service.py` | 调用 chunk service，避免解析 service 继续承载切分细节 |
| config | `apps/api/app/core/config.py` | 新增 RAG chunk 长度和 overlap 配置 |

### route 边界

- route 只校验请求入口、调用 service、转换响应。
- route 不直接拼 SQL、不处理切分算法。
- 错误使用稳定错误码，例如 `PAPER_NOT_PARSED`、`PAPER_CHUNK_EMPTY_TEXT`、`PAPER_CHUNK_FAILED`。

### schema 校验

建议新增：

| schema | 用途 |
| --- | --- |
| `PaperChunkResponse` | 返回单个 chunk |
| `PaperChunkListResponse` | 返回 chunk 列表、分页和总数 |
| `PaperChunkBuildResponse` | 返回重新切分后的 paper 和 chunk 摘要 |

### service 业务逻辑

`paper_chunk_service.py` 建议提供：

| 函数 | 职责 |
| --- | --- |
| `build_rag_chunks` | 根据已解析页文本和章节构建 chunk |
| `replace_paper_chunks` | 替换指定 paper 的 chunk |
| `list_paper_chunks` | 分页读取 chunk |
| `chunk_text_by_paragraphs` | 纯函数，执行段落合并和 overlap |
| `assess_chunk_quality` | 判断 chunk 质量 |

### 外部服务调用

无外部服务调用。

## 4.2 Agent / RAG / PDF / 引用设计

### Agent 步骤

本阶段不新增 Agent 编排。

### RAG 检索与来源保留

切分策略：

1. 优先按章节分组，避免 chunk 横跨不同章节。
2. 按段落合并，保持语义完整。
3. 目标长度建议 `800-1200` 字符。
4. 最大长度建议 `1600-1800` 字符。
5. overlap 建议 `100-200` 字符，只用于相邻 chunk 之间保留上下文。
6. 每个 chunk 保留页码范围、章节标题、文献 ID 和稳定顺序。

### PDF 解析质量标记

- 沿用已有 `parse_quality`。
- chunk 文本过短、乱码比例高或页码缺失时标记 `low`。
- 质量低的 chunk 后续不能作为高置信引用来源。

### 引用校验与 evidence map

本阶段不生成 evidence map，但必须为后续 evidence map 提供基础字段：

```txt
source_type: uploaded_paper
paper_id: paper_chunks.paper_id
chunk_id: paper_chunks.id
page_start: paper_chunks.source_page_start
page_end: paper_chunks.source_page_end
section_title: paper_chunks.section_title
```

### 多模型 provider 策略

不调用外部模型，不涉及 provider、fallback、成本统计。

## 5. 组件设计

| 组件名称 | 文件路径 | 职责 |
| --- | --- | --- |
| `PaperUploadPanel` | `apps/web/src/features/papers/components/PaperUploadPanel.tsx` | 在现有资料列表中增加切分按钮、状态和预览 |

## 5.1 文件变更清单

| 类型 | 路径 | 操作 | 用途 |
| --- | --- | --- | --- |
| 文档 | `AICoding/FeatureDocs/20260719-paper-chunking/*` | 新增 | 记录需求、方案、任务和自检 |
| 后端 route | `apps/api/app/api/routes/papers.py` | 修改 | 新增 chunk API |
| 后端 schema | `apps/api/app/schemas/papers.py` | 修改 | 新增 chunk 响应类型 |
| 后端 service | `apps/api/app/services/rag/paper_chunk_service.py` | 新增 | RAG 切分业务 |
| 后端 service | `apps/api/app/services/papers/paper_parse_service.py` | 修改 | 调用切分 service |
| 后端 config | `apps/api/app/core/config.py` | 修改 | 新增 chunk 参数 |
| 前端 types | `apps/web/src/features/papers/types/paper.ts` | 修改 | 新增 chunk 类型 |
| 前端 service | `apps/web/src/features/papers/services/paperService.ts` | 修改 | 新增 chunk API |
| 前端组件 | `apps/web/src/features/papers/components/PaperUploadPanel.tsx` | 修改 | 增加切分交互和预览 |

## 6. hooks 设计

不新增 hook。第一版沿用现有组件内部状态，若后续资料库交互继续变复杂，再拆分 `usePaperChunks`。

## 7. service 设计

| service | 文件路径 | 职责 |
| --- | --- | --- |
| `paperChunkService` | `apps/web/src/features/papers/services/paperService.ts` | 前端 API 封装 |
| `paper_chunk_service.py` | `apps/api/app/services/rag/paper_chunk_service.py` | 后端 RAG chunk 构建 |

## 8. 类型设计

| 类型名称 | 文件路径 | 用途 |
| --- | --- | --- |
| `PaperChunk` | `apps/web/src/features/papers/types/paper.ts` | 前端 chunk 结构 |
| `PaperChunkListResponse` | `apps/api/app/schemas/papers.py` | 后端 chunk 列表响应 |
| `PaperChunkBuildResponse` | `apps/api/app/schemas/papers.py` | 后端切分响应 |

## 9. 表单校验

无表单。

`GET /chunks` 的 `limit` 和 `offset` 由后端校验：

- `limit` 最小 1，最大不超过 100。
- `offset` 最小 0。

## 10. 权限规则

当前本地单用户版本不新增登录权限。

后端仍以 `paper_id` 查询文献，不返回本地绝对路径，不依赖前端隐藏按钮作为访问控制。

## 11. 错误处理

| 错误码 | 场景 | HTTP |
| --- | --- | --- |
| `PAPER_NOT_FOUND` | 文献不存在 | 404 |
| `PAPER_NOT_PARSED` | 文献尚未完成解析 | 400 |
| `PAPER_CHUNK_EMPTY_TEXT` | 已解析文本为空 | 400 |
| `PAPER_CHUNK_FAILED` | 切分失败 | 500 |
| `DATABASE_UNAVAILABLE` | 数据库不可用或迁移未执行 | 503 |

## 12. 安全与隐私

### API Key 和环境变量

不涉及 API Key，不新增环境变量密钥。

### 用户上传文件与草稿

涉及用户上传 PDF 的解析文本。后端只读取本地已解析文本或已有解析结构，不向外部 provider 发送内容。

### 日志与外部模型发送内容

- 不调用外部模型。
- 不调用联网搜索。
- 普通日志不得记录完整论文正文、完整 chunk 列表或本地绝对路径。
- API 响应返回 chunk 预览属于用户主动查看资料内容，仍不返回本地文件路径。

## 13. 测试方案

### 前端验证

- 访问 `/papers`。
- 上传并解析 PDF 后，触发切分。
- 检查切分按钮、加载状态、失败状态和 chunk 预览。

### 后端 API 验证

- `POST /api/papers/{paper_id}/chunks` 对已解析 PDF 返回成功。
- 未解析文档调用切分返回 `PAPER_NOT_PARSED`。
- `GET /api/papers/{paper_id}/chunks?limit=30&offset=0` 返回稳定顺序 chunk。

### 数据库验证

- 验证 `paper_chunks.paper_id`、`chunk_index`、页码、章节标题和质量字段完整。
- 重新切分同一文档后，旧 chunk 被替换，`papers.chunk_count` 更新。

### Agent / RAG / 引用验证

- 抽查 chunk 是否保留 `paper_id`、`chunk_id`、页码和章节。
- 验证 chunk 不跨无关章节。
- 验证低质量 chunk 标记不会丢失。

### 安全隐私验证

- API 响应不包含本地绝对路径。
- 日志不包含完整论文正文、完整 prompt、API Key 或数据库连接串。

## 14. 命名确认清单

- 功能短名：`20260719-paper-chunking`
- 分支名：`feature/20260719-paper-chunking`
- API：`/api/papers/{paper_id}/chunks`
- 表：复用 `paper_chunks`
- service：`paper_chunk_service.py`
- 前端类型：`PaperChunk`

## 15. 风险与取舍

- 第一版不新增数据库字段，降低迁移风险，但无法记录 chunk 策略版本和 overlap 元数据。
- 第一版不调用模型做语义切分，避免隐私和成本问题，但对复杂双栏、脚注、公式密集 PDF 的语义边界识别有限。
- overlap 会提升检索连续性，但也可能带来重复内容，后续 embedding 阶段需要控制召回去重。

## 16. 待确认问题

- 是否确认允许创建分支 `feature/20260719-paper-chunking`。
- 是否确认允许修改文件变更清单中的业务代码文件。
- 是否确认暂不新增数据库 schema。
