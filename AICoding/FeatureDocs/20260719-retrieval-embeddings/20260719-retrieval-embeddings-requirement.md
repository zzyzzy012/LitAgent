# 向量入库与文献检索功能需求文档

## 1. 功能名称

向量入库与文献检索（Retrieval Embeddings）

## 2. 功能背景

LitAgent 已完成文档上传、PDF 解析和 RAG chunk 切分。当前文献库已经能保存可追踪的 `paper_chunks`，但用户还不能输入问题并从文献库中检索相关片段。

本需求进入 RAG 的向量阶段：对文献 chunk 生成 embedding 并写入 pgvector，用户输入问题后生成 query embedding，再从本地向量库中检索相关片段。第一版只返回相关片段和来源信息，不调用 chat 模型生成回答。

## 3. 功能目标

- 支持将已切分的 `paper_chunks` 生成 embedding 并写入 `paper_embeddings`。
- 支持用户输入问题，从文献库中检索相关 chunk。
- 检索结果必须保留 `paper_id`、`chunk_id`、页码、章节、相似度分数和 embedding 模型信息。
- provider 调用统一走后端封装，第一版通过 `.env` 配置云端 API Key。
- 预留后续兼容多 provider 和 chat provider 的结构。
- 不生成回答、不虚构引用、不编造作者、年份、DOI、数据来源或研究结论。

## 4. 页面需求

- 第一版可在 `/papers` 页面增加基础检索面板。
- 用户可以输入问题并点击检索。
- 页面展示相关 chunk 列表、来源文献 ID、页码、章节和相似度分数。
- 对未配置 provider、未生成 embedding、检索结果为空、provider 调用失败等场景展示用户可理解提示。

## 5. 数据需求

新增 `paper_embeddings` 表，用于保存 chunk 向量。

必须保存：

- `id`
- `paper_id`
- `chunk_id`
- `embedding`
- `embedding_model`
- `embedding_dimension`
- `model_provider`
- `created_at`
- `updated_at`

第一版 query embedding 不入库，减少用户问题长期保存带来的隐私风险。

## 6. 权限需求

当前阶段仍为本地单用户版本，不新增登录和多用户权限。

后端 API 仍以 `paper_id`、`chunk_id` 和本地数据库记录作为资源边界，不返回本地绝对文件路径。后续多用户版本必须在项目、文献、chunk 和 embedding 查询中加入用户或项目权限边界。

## 7. 边界情况

- 未配置 embedding provider：提示需要配置 provider。
- provider API Key 无效：返回稳定错误码，不暴露密钥。
- 文献尚未解析或尚未切分：无法生成 embedding。
- 文献没有 chunk：无法生成 embedding。
- chunk 质量低：可以入库，但检索结果应保留 `parse_quality`，后续生成阶段不得把低质量 chunk 当作高置信来源。
- embedding 维度和表定义不一致：拒绝写入，避免混用不同维度向量。
- 检索结果为空或分数低：提示缺少足够依据，不让模型补全事实。

## 8. 暂不实现内容

- 不生成 chat 回答。
- 不做 Agent 编排。
- 不做联网搜索。
- 不做 rerank。
- 不做上下文压缩。
- 不做 evidence map 生成，只返回 evidence map 所需的来源字段。
- 不做设置页保存 API Key，第一版先从 `.env` 读取 provider 配置。
- 不做 API Key 加密入库。
- 不做本地 embedding 模型下载或部署。

## 9. 待确认问题

- 是否确认第一版新增 `paper_embeddings` 表和 pgvector 向量字段。
- 是否确认第一版 provider 配置先走 `.env`，不做设置页。
- 是否确认第一版只调用 embedding provider，不调用 chat provider 生成回答。
- 是否确认默认使用 LiteLLM 作为 provider 抽象层。
- 是否确认分支名为 `feature/20260719-retrieval-embeddings`。
