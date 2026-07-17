# AGENTS

## 项目说明

LitAgent 是一个面向学术论文、小论文、课程论文和研究报告写作的文献写作 Agent。产品定位是帮助用户完成 PDF 文献解析、文献结构化、RAG 检索、引用追踪、联网资料搜索、多模型调用和分模块精细化写作。

项目强调本地优先和隐私保护，默认支持通过 API Key 调用 DeepSeek、OpenAI、Kimi、MiniMax、Gemini 等云端模型，并保留 Ollama 本地模型作为可选能力。生成内容必须可追踪来源，不得虚构引用、作者、年份、DOI、数据来源或研究结论。

技术方向：Next.js App Router + TypeScript + Tailwind CSS + shadcn/ui + FastAPI + PostgreSQL + pgvector + PyMuPDF4LLM + LangChain + LiteLLM + Docker Compose。

## AI 基础必读文档

AI 在执行任何任务前，必须先阅读：

- `/AICoding/AGENTSWorkflow.md`
- `/AICoding/Workflow.md`
- `/AICoding/GitManage.md`
- `/AICoding/GeneralCode.md`
- `/AICoding/ProjectCode.md`

## AI 按需读取文档

AI 必须根据当前任务涉及的技术域追加读取对应专项文档，不得无差别读取全部专项文档：

- 涉及 FastAPI / Python / API / route / schema / service / 外部服务调用时，读取 `/AICoding/BackendCode.md`。
- 涉及数据库 / PostgreSQL / pgvector / migration / schema / 索引 / 数据回填时，读取 `/AICoding/DatabaseCode.md`。
- 涉及 Agent / RAG / PDF 解析 / 引用追踪 / 多模型调用 / 联网搜索 / evidence map 时，读取 `/AICoding/AgentRAGCode.md`。
- 涉及 API Key / 用户上传文件 / 论文草稿 / 日志 / 文件路径 / 外部模型发送内容 / 隐私风险时，读取 `/AICoding/SecurityPrivacy.md`。
- 涉及 Reviewer Mode / review / 测试 / 验收 / 自检时，读取 `/AICoding/TestReview.md`。

如果任务同时涉及多个技术域，必须读取所有相关专项文档；如果任务不涉及某个技术域，不读取对应专项文档。

## AI 专项规范文档索引

以下文档作为专项规范，按需读取：

- `/AICoding/BackendCode.md`
- `/AICoding/DatabaseCode.md`
- `/AICoding/AgentRAGCode.md`
- `/AICoding/SecurityPrivacy.md`
- `/AICoding/TestReview.md`

## 当前工作模式

AI 必须根据用户明确指定的模式工作：

- Planner Mode：只做需求分析、方案设计、风险评估，不修改文件。
- Executor Mode：只执行已确认方案，可以修改文件和运行命令。
- Reviewer Mode：只做测试、审查、验收，不直接修改代码。

如果用户没有明确指定模式，默认进入 Planner Mode。

## 最高优先级规则

1. 未收到明确编码指令前，不得创建、修改或删除代码文件。
2. 创建目录、创建文件、修改已确认文件清单之外的文件前，必须先向用户说明名称、路径和用途，并等待用户确认。
3. 编码前必须先确认分支名、文件清单、页面/API/数据库/组件/hooks/service/types 等关键命名。
4. 未收到明确确认前，不得创建 Git 分支。
5. 未收到明确确认前，不得 commit、merge、push。
6. 未收到明确确认前，不得部署 preview 或 production。
7. 不得擅自新增依赖、修改数据库 schema、重构无关代码。
8. 不得添加不必要的兜底逻辑、兼容逻辑或防御性分支；确需添加时必须说明原因并获得确认。
9. 重点代码必须添加简洁中文注释，尤其是 Agent 工作流、RAG 检索、PDF 解析、引用追踪、多模型调用、联网搜索、数据转换、错误处理、外部服务调用等位置；不写重复代码表面含义的废话注释。
10. 如果规范文档与用户当前明确指令冲突，以用户当前明确指令为准。
11. 涉及后端 API、数据库、Agent/RAG、PDF 解析、多模型调用、联网搜索、文件存储、API Key、用户上传文献和论文草稿时，必须在技术方案阶段说明边界、来源追踪、隐私风险和验证方式。
12. 任何生成引用、作者、年份、DOI、期刊、页码、数据来源或研究结论的功能，必须能追踪到用户上传文献、联网检索结果或明确的模型归纳来源；引用缺失时不得自动编造。
