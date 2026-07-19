# 文档切分功能需求文档

## 1. 功能名称

文档切分（Paper Chunking）

## 2. 功能背景

LitAgent 已完成文档上传和 PDF 文档解析，当前解析流程会从 PDF 提取 Markdown 文本、识别章节，并生成基础 `paper_chunks`。后续 RAG 检索、引用追踪和分模块写作需要更稳定、更适合向量化的文档片段。

本需求将现有“解析时顺手切片”的能力升级为独立的 RAG 文档切分阶段，重点保证片段语义完整、长度适中、来源可追踪、质量可判断。

## 3. 功能目标

- 将已解析文档切成适合 RAG 的文本片段。
- 切分结果复用 `paper_chunks`，保留 `paper_id`、`chunk_id`、章节、页码、顺序和解析质量。
- 支持重新切分已解析文档，便于后续调整 chunk 策略。
- 为后续 embedding、检索、引用追踪和 evidence map 提供稳定来源基础。
- 不虚构引用、作者、年份、DOI、页码或研究结论。

## 4. 页面需求

- `/papers` 资料库页面在资料完成解析后，可以触发文档切分。
- 展示切分状态、chunk 数量、解析质量和前若干 chunk 预览。
- 对未解析、解析失败或非 PDF 文档，给出用户可理解的状态提示。

## 5. 数据需求

- 第一版不新增数据库表和字段。
- 复用 `paper_chunks` 保存切分结果。
- 切分结果必须保留：
  - `id`
  - `paper_id`
  - `section_id`
  - `chunk_index`
  - `section_title`
  - `chunk_text`
  - `source_page_start`
  - `source_page_end`
  - `parse_quality`
  - `created_at`
  - `updated_at`
- `papers.chunk_count` 应反映当前有效 chunk 数。

## 6. 权限需求

当前阶段仍为本地单用户版本，不新增登录和多用户权限。

后端 API 仍以 `paper_id` 作为资源边界，不返回本地绝对文件路径，为后续多用户权限扩展保留接口结构。

## 7. 边界情况

- 文档未上传：无法切分。
- 文档不是 PDF：第一版不处理。
- 文档尚未解析：提示需要先解析。
- 文档解析失败：提示需要重新解析或检查 PDF。
- 解析文本为空：不生成 chunk。
- 章节识别不稳定：允许回退到整篇文档级章节，但必须保留页码。
- 超短片段、乱码比例高或页码缺失：标记为低质量，后续 RAG 不应作为高置信来源。

## 8. 暂不实现内容

- 不新增 embedding 生成。
- 不新增 pgvector 字段或 `paper_embeddings` 表。
- 不调用外部模型做语义切分。
- 不做 OCR。
- 不做多用户权限系统。
- 不做联网搜索和引用生成。

## 9. 待确认问题

- 是否确认第一版复用 `paper_chunks`，不新增数据库字段。
- 是否确认默认 chunk 策略为“章节优先、段落合并、轻度 overlap”。
- 是否确认进入 Executor Mode 后使用分支 `feature/20260719-paper-chunking`。
