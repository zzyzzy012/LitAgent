# 数据库开发约束

本文档约束 LitAgent 的 PostgreSQL、pgvector、迁移、索引和来源追踪设计。数据库变更属于高风险变更，必须在技术方案阶段明确列出并经用户确认。

## 1. 高风险边界

以下操作未经确认不得执行：

- 新建、删除、重命名表。
- 新建、删除、重命名字段。
- 修改字段类型、可空性、默认值或唯一约束。
- 新建、删除或修改索引。
- 新建、删除或修改 pgvector 字段。
- 新建、删除或修改迁移文件。
- 执行数据回填、清洗、删除或批量更新。
- 引入软删除、归档、分区、触发器或复杂约束。

## 2. 命名规则

- 表名使用复数 `snake_case`，例如 `papers`、`paper_chunks`。
- 字段名使用 `snake_case`。
- 外键字段使用 `{entity}_id`，例如 `project_id`、`paper_id`。
- 时间字段使用 `created_at`、`updated_at`，必要时使用 `deleted_at`。
- 状态字段使用稳定字符串枚举，不使用随意中文值。
- 数据库字段和前端字段转换必须集中处理，不得在组件中临时转换。

## 3. 基础字段

业务表默认应包含：

```txt
id
created_at
updated_at
```

如不包含，必须在技术方案中说明原因。

涉及用户、项目、文献、草稿、模型配置的表，应明确权限边界字段，例如：

```txt
user_id
project_id
paper_id
```

## 4. RAG 来源追踪

用于 RAG、引用、PDF 解析和生成依据的数据表，必须保存可追踪来源，不允许只保存纯文本。

`paper_chunks` 建议至少保留：

```txt
paper_id
section_title
chunk_text
chunk_index
source_page_start
source_page_end
parse_quality
created_at
updated_at
```

`paper_embeddings` 建议至少保留：

```txt
paper_id
chunk_id
embedding
embedding_model
embedding_dimension
created_at
updated_at
```

联网搜索结果建议至少保留：

```txt
query
title
url
source_name
authors
published_year
accessed_at
raw_metadata
```

## 5. pgvector 约束

- 向量字段维度必须和 embedding model 明确绑定。
- 表中必须记录 `embedding_model` 和 `embedding_dimension`。
- 相似度算法、索引类型和阈值必须在技术方案中说明。
- 不得混用不同维度的 embedding。
- 重新嵌入、模型切换、批量回填属于高风险变更，必须单独确认。
- 查询结果必须返回 chunk ID 和来源信息，不能只返回文本。

## 6. 迁移约束

- 每个迁移必须对应明确需求或技术方案。
- 迁移文件命名应表达业务含义，不使用 `update_db`、`fix` 等模糊名称。
- 迁移必须说明是否影响已有数据。
- 需要回填时，必须说明回填范围、失败处理和验证方式。
- 不得在未确认的情况下删除字段或表。
- 生产数据不可逆变更必须单独提示风险。

## 7. 索引约束

- 外键、常用筛选字段、排序字段和向量检索字段应评估索引。
- 新增索引必须说明查询场景和维护成本。
- 不为了“看起来更快”随意添加索引。
- pgvector 索引必须说明类型、距离函数和适用规模。

## 8. 数据安全

- 不在数据库中明文保存 API Key，除非技术方案明确说明本地部署场景、加密方式和访问边界。
- 用户上传文献、解析文本、草稿和搜索记录属于隐私数据。
- 删除用户数据、清空解析结果、重建 embedding 必须二次确认。
- 日志和迁移输出不得包含用户论文全文、草稿全文或密钥。

## 9. 技术方案必答问题

涉及数据库时，AI 必须在技术方案中回答：

```txt
新增或修改哪些表？
字段名、类型、是否可空、默认值是什么？
是否新增索引？索引用于什么查询？
是否涉及迁移？是否影响已有数据？
是否涉及 pgvector？维度、模型、距离函数和索引是什么？
RAG、引用、PDF 解析是否保留 paper_id、chunk_id、页码、章节等来源字段？
是否涉及数据删除、回填、加密或权限边界？
如何验证迁移和查询结果？
```
