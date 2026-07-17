# Agent 与 RAG 开发约束

本文档约束 LitAgent 的 Agent 工作流、RAG 检索、PDF 解析、引用追踪、多模型调用和联网搜索。核心目标是可追踪、可复核、可解释，不虚构来源。

## 1. 基本原则

- Agent 必须按可解释步骤执行，不写成不可追踪的一次性大 prompt。
- 每个关键步骤应有明确输入、输出、来源和失败处理。
- 生成内容必须区分上传文献依据、联网搜索依据和模型归纳内容。
- 涉及事实、数据、作者观点、年份、结论时，必须尽量绑定可追踪来源。
- 不得虚构参考文献、DOI、作者、期刊、页码、数据来源和研究结论。
- 引用检查失败时，应提示缺失来源，不得自动编造引用。

## 2. Agent 工作流

- Agent 编排放在 `apps/api/app/agents/*`。
- Agent 工具命名应表达动作和对象，例如 `retrieve_project_context`、`check_citation_grounding`。
- Agent 不得绕过 service 直接访问数据库、文件系统或外部 provider。
- Agent 步骤必须能被日志或结构化记录复核，但日志不得泄露隐私内容。
- 长文写作必须按模块生成，例如引言、文献综述、方法、讨论，不默认一次性生成完整论文。

## 3. RAG 检索

- 检索结果必须保留 `paper_id`、`chunk_id`、页码、章节、标题等来源信息。
- 检索、重排、上下文压缩必须保留来源映射。
- 不得把 PDF 原文大段直接拼进 prompt，应先切分、检索、压缩和引用。
- 检索结果不足时，应提示缺少依据，而不是让模型补全事实。
- RAG 输出给写作模块时，必须携带可用于引用校验的来源结构。

## 4. evidence map

生成内容建议携带 evidence map，用来追踪每个关键观点的依据。

建议结构：

```txt
claim: 生成的观点或句子
source_type: uploaded_paper / web_search / model_summary
source_ids: paper_id、chunk_id、url、search_record_id 等
confidence: high / medium / low
note: 证据边界或人工复核提示
```

规则：

- `uploaded_paper` 必须能追踪到文献、chunk 和页码。
- `web_search` 必须能追踪到 URL、标题、访问时间或来源标识。
- `model_summary` 只能用于归纳、过渡、语言组织，不得伪装成外部事实来源。
- 无来源事实不得进入最终引用结论。

## 5. PDF 解析

- PDF 上传后应保存原始文件路径和文件元信息。
- 解析结果应保留页码、章节标题、段落顺序、来源文件 ID 和解析质量。
- PyMuPDF4LLM 优先输出 Markdown 或 JSON，便于后续切分和 RAG。
- 对扫描版 PDF、乱码 PDF、双栏 PDF 应明确标记解析质量。
- OCR 属于耗时增强能力，不默认承诺所有扫描件都能完美识别。
- PDF 解析失败或质量低时，应把质量状态传递给后续写作和引用模块。

## 6. 引用追踪

- 引用候选必须来自上传文献、结构化检索结果或用户明确提供来源。
- 生成参考文献条目时，不得补造作者、年份、DOI、期刊、卷期、页码。
- DOI、作者、年份冲突时，应提示用户复核，不自动选择看似合理的一项。
- 引用检查失败时，应返回缺失来源、来源冲突或证据不足的原因。
- 正文中的事实性句子应尽量关联 evidence map。

## 7. 多模型调用

- 多模型调用统一走 LiteLLM 或项目封装的 provider service。
- 业务代码不得散落调用 OpenAI、DeepSeek、Kimi、Gemini、MiniMax 等厂商 SDK。
- provider service 必须记录 provider、model_name、用途、超时和错误分类。
- API Key 只能在服务端安全读取，不得暴露到前端。
- fallback、retry、成本统计、token 统计和限流策略必须先在技术方案中说明。
- 本地 Ollama 是可选能力，不作为第一版强依赖。

## 8. 联网搜索

- 学术检索优先使用 Semantic Scholar API。
- 通用搜索可使用 SerpAPI 或 Brave Search API。
- 搜索工具只负责补充资料和发现来源，不得把搜索摘要直接当成可靠论文结论。
- 搜索结果进入正文前，必须经过来源筛选和引用追踪。
- 免费额度有限的 API 必须避免无意义重复请求。
- 搜索记录应保留 query、URL、标题、来源、访问时间和必要元数据。

## 9. prompt 管理

- 重要 prompt 应集中管理，不散落在多个 service 或 route 中。
- prompt 必须明确要求模型不得虚构引用和数据来源。
- prompt 中应区分系统约束、用户输入、检索上下文和输出格式。
- 不把完整用户论文、完整草稿或超长 PDF 原文无筛选地放入 prompt。

## 10. 技术方案必答问题

涉及 Agent / RAG / PDF / 引用 / 多模型时，AI 必须在技术方案中回答：

```txt
Agent 分为哪些步骤？每步输入输出是什么？
检索来源是什么？是否保留 paper_id、chunk_id、页码、章节？
生成内容如何绑定 evidence map？
引用失败、来源冲突、检索不足时如何处理？
PDF 解析质量如何标记并传递？
是否调用外部模型？provider、model、timeout、fallback、成本统计如何处理？
是否调用联网搜索？搜索结果如何筛选、保存和引用？
如何验证不存在虚构引用、虚构 DOI、虚构作者或虚构数据来源？
```
