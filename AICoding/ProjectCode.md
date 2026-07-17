# LitAgent 项目代码规范

## 1. 项目定位

LitAgent 是一个面向学术论文、小论文、课程论文和研究报告写作的文献写作 Agent。

项目目标不是替用户一次性生成完整论文，而是围绕“文献理解、资料检索、引用追踪、分模块写作、风格参考和草稿迭代”构建一个可控、可追溯、可解释的学术写作辅助系统。

产品应支持用户上传 PDF 文献，并结合大模型自身理解能力、用户提供资料和外部联网搜索结果，按引言、文献综述、理论机制、方法、数据、结果、讨论、结论等模块进行精细化写作。

项目定位强调：

- 面向所有学科，默认提供通用论文写作流程，后续可扩展学科模板。
- 同时支持中文与英文写作。
- 支持云端 API 模型优先，本地模型作为可选能力。
- 支持本地优先部署，重视用户文献、草稿和 API Key 的隐私保护。
- 强调引用可追踪，不允许模型虚构文献、作者、年份、DOI 或数据来源。

## 2. 技术栈

- 前端：Next.js App Router
- 前端语言：TypeScript
- 样式：Tailwind CSS
- UI 组件：shadcn/ui
- 后端：FastAPI
- 数据库：PostgreSQL
- 向量检索：pgvector
- PDF 解析：PyMuPDF4LLM，必要时补充 PyMuPDF 底层能力
- Agent 框架：LangChain
- 多模型接入：LiteLLM
- 联网搜索：Semantic Scholar API、SerpAPI、Brave Search API
- 文件存储：本地磁盘起步，后续可扩展 S3 或 MinIO
- 部署：Docker + Docker Compose
- 后台任务：第一版可暂不引入，后续优先考虑 Celery + Redis
- 本地模型：Ollama 作为可选能力，不作为第一版强依赖

## 3. 推荐目录结构

推荐结构：

```txt
LitAgent/
  AICoding/
    Workflow.md
    GitManage.md
    GeneralCode.md
    ProjectCode.md
    BackendCode.md
    DatabaseCode.md
    AgentRAGCode.md
    SecurityPrivacy.md
    TestReview.md
    FeatureDocs/
      YYYYMMDD-short-name/
        YYYYMMDD-short-name-requirement.md
        YYYYMMDD-short-name-design.md
        YYYYMMDD-short-name-task.md
        YYYYMMDD-short-name-check.md

  apps/
    web/
      src/
        app/
          layout.tsx
          page.tsx
          globals.css

          projects/
            page.tsx
            [projectId]/
              page.tsx
          papers/
            page.tsx
            [paperId]/
              page.tsx
          writing/
            page.tsx
          settings/
            page.tsx

        components/
          ui/
          layout/
            AppHeader.tsx
            AppSidebar.tsx
          common/
            EmptyState.tsx
            LoadingState.tsx
            ErrorState.tsx

        features/
          projects/
            components/
            services/
            types/
          papers/
            components/
            services/
            types/
          writing/
            components/
            services/
            types/
          citations/
            components/
            services/
            types/
          settings/
            components/
            services/
            types/

        lib/
          apiClient.ts
          constants.ts
          env.ts

        hooks/
        utils/
        types/

    api/
      app/
        main.py
        api/
          routes/
            projects.py
            papers.py
            writing.py
            citations.py
            search.py
            models.py
        core/
          config.py
          errors.py
          logging.py
        db/
          session.py
          models.py
          migrations/
        services/
          papers/
          rag/
          writing/
          citations/
          search/
          llm/
        schemas/
        agents/
        tasks/
        utils/

  storage/
    uploads/
    extracted/
    exports/

  docker-compose.yml
```

核心原则：

```txt
apps/web/      放 Next.js 前端应用
apps/api/      放 FastAPI 后端服务
storage/       放本地上传文件、解析结果和导出文件
features/      放前端业务模块
services/      放后端业务能力
agents/        放 Agent 工作流和工具编排
schemas/       放请求、响应和数据校验结构
db/            放数据库连接、模型和迁移
```

```txt
page.tsx 只做页面组装，不写复杂业务逻辑
前端 service 只封装 API 请求，不承载核心业务规则
FastAPI route 只做请求入口、参数校验、调用 service、返回响应
复杂业务逻辑放在 apps/api/app/services/*
Agent 编排放在 apps/api/app/agents/*
RAG 检索、PDF 解析、引用追踪、多模型调用必须拆成独立 service
```

后端详细约束以 `/AICoding/BackendCode.md` 为准。FastAPI route 只做入口，复杂业务逻辑必须进入 service；请求和响应必须经过 schema；外部服务调用、文件读写和模型调用必须有明确边界。

## 4. 页面路由命名

页面路由推荐：

```txt
/                         项目首页或工作台
/projects                 文献写作项目列表
/projects/[projectId]     单个写作项目详情
/papers                   文献库
/papers/[paperId]         文献详情与解析结果
/writing                  分模块写作工作台
/settings                 模型、搜索、存储等配置
```

不推荐：

```txt
/list
/detail
/test
/chat
/agent-page
```

## 5. API 命名

API 路径使用小写 kebab-case，并优先使用资源名词。

FastAPI 推荐：

```txt
GET    /api/projects
POST   /api/projects
GET    /api/projects/{project_id}
POST   /api/papers
GET    /api/papers/{paper_id}
POST   /api/papers/{paper_id}/parse
POST   /api/retrieval/query
POST   /api/writing/drafts
POST   /api/citations/check
POST   /api/search/scholarly
GET    /api/models
POST   /api/models/test
```

不推荐：

```txt
POST /api/getPapers
POST /api/writeIntro
POST /api/doAgent
POST /api/searchSomething
```

## 6. 数据库命名

数据库命名规则：

```txt
数据库表名使用复数 snake_case
数据库字段使用 snake_case
Python 业务代码变量使用 snake_case
TypeScript 业务代码变量使用 camelCase
数据库字段和前端字段转换必须集中处理，不在组件里临时转换
```

首批业务表建议命名：

```txt
projects
papers
paper_sections
paper_chunks
paper_embeddings
writing_tasks
drafts
citations
model_configs
search_records
```

常见字段建议：

```txt
id
project_id
paper_id
section_type
chunk_text
embedding
source_page
source_title
source_authors
source_year
model_provider
model_name
status
created_at
updated_at
```

数据库 schema、pgvector 字段、索引、迁移文件属于高风险变更，必须在技术方案阶段列出并经用户确认后才能创建或修改。

数据库详细约束以 `/AICoding/DatabaseCode.md` 为准。凡涉及表结构、字段、索引、迁移、pgvector、数据回填、软删除、来源追踪的变更，必须同时遵守该文档。

## 7. 后端模块命名

后端业务模块推荐：

```txt
papers
parsing
rag
writing
citations
search
llm
models
projects
exports
```

service 命名推荐：

```txt
paper_parser_service.py
paper_chunk_service.py
embedding_service.py
retrieval_service.py
writing_agent_service.py
citation_trace_service.py
search_service.py
model_provider_service.py
```

Agent 工具命名推荐：

```txt
retrieve_project_context
search_scholarly_sources
extract_citation_candidates
generate_section_outline
generate_section_draft
check_citation_grounding
revise_academic_style
```

## 8. 前端模块命名

业务模块推荐：

```txt
projects
papers
writing
citations
search
models
settings
```

组件命名推荐：

```txt
ProjectListPanel
PaperUploadPanel
PaperParseStatus
PaperSectionViewer
WritingWorkspace
SectionDraftEditor
CitationTracePanel
ModelSelector
SearchSourceList
```

hooks 命名推荐：

```txt
useProjectList
usePaperUpload
usePaperParseStatus
useWritingTask
useCitationTrace
useModelConfig
```

## 9. Agent 与 RAG 约束

Agent、RAG、PDF 解析、引用追踪、多模型调用和联网搜索的详细约束以 `/AICoding/AgentRAGCode.md` 为准。

- Agent 必须按可解释步骤执行，不写成不可追踪的一次性大 prompt。
- RAG 检索结果必须保留来源信息，包括文献 ID、标题、页码、章节、chunk ID。
- 生成正文时必须区分“用户上传文献依据”“联网搜索依据”“模型归纳内容”。
- 涉及事实、数据、作者观点、年份、结论时，必须尽量绑定可追踪来源。
- 不得虚构参考文献、DOI、作者、期刊、页码和数据来源。
- 引用检查失败时，应向用户提示缺失来源，而不是自动编造引用。
- 外部联网搜索结果进入正文前，必须保留 URL、标题、访问时间或来源标识。
- 长文写作必须按模块生成，不允许默认一次性生成完整论文。

## 10. PDF 解析约束

- PDF 上传后应保存原始文件路径和文件元信息。
- 解析结果应保留页码、章节标题、段落顺序和来源文件 ID。
- PyMuPDF4LLM 优先输出 Markdown 或 JSON，便于后续切分和 RAG。
- 对扫描版 PDF、乱码 PDF、双栏 PDF 应明确标记解析质量。
- OCR 属于耗时能力，第一版可以作为可选增强，不默认承诺所有扫描件都能完美识别。
- 不把 PDF 原文大段直接拼进 prompt，应先切分、检索、压缩和引用。

## 11. 多模型接入约束

- 多模型调用统一走 LiteLLM 或项目封装的 provider service。
- 业务代码不得直接散落调用 OpenAI、DeepSeek、Kimi、Gemini、MiniMax 等厂商 SDK。
- API Key 只能存放在服务端环境变量或本地安全配置中，不得暴露到前端。
- 模型配置必须记录 provider、model_name、base_url、是否启用、用途说明。
- 支持云端模型为默认能力，Ollama 本地模型只作为可选配置。
- 涉及成本统计、fallback、重试和超时策略时，必须在技术方案中说明后再实现。

## 12. 联网搜索约束

- 学术检索优先使用 Semantic Scholar API。
- 通用搜索可使用 SerpAPI 或 Brave Search API。
- 搜索工具只负责补充资料和发现来源，不得把搜索摘要直接当成可靠论文结论。
- 联网搜索结果必须经过来源筛选和引用追踪。
- 免费额度有限的 API 必须避免无意义重复请求。

## 13. 样式规范

- 页面布局优先使用 Tailwind CSS。
- 组件基础能力优先使用 shadcn/ui。
- 图标优先使用 lucide-react。
- 不随意覆盖 shadcn/ui 全局样式。
- 颜色、间距、圆角应基于 `globals.css` 中的设计 token。
- 工具型界面应清晰、安静、适合长时间阅读和编辑。
- 不做营销落地页式的大 hero，不用装饰性过强的渐变和卡片堆叠。
- 写作工作台应优先保证可读性、编辑效率、引用可见性和状态反馈。

## 14. 学术写作边界

- LitAgent 是学术写作辅助工具，不是论文代写承诺工具。
- 系统应帮助用户理解、组织和表达资料，而不是替用户制造不存在的研究贡献。
- 不得生成虚假实验、虚假数据、虚假访谈、虚假政策文件或虚假引用。
- 对外部资料和用户上传文献的使用应强调可追踪、可复核。
- 医学、法律、金融、伦理等高风险学科内容必须提示用户自行核验专业规范。
- 生成内容默认是草稿，必须鼓励用户复核事实、引用和学术规范。

## 14.1 安全与隐私边界

安全与隐私详细约束以 `/AICoding/SecurityPrivacy.md` 为准。

- API Key、数据库地址、用户上传 PDF、解析文本、论文草稿、完整 prompt 和模型响应不应进入前端 bundle 或普通日志。
- 外部模型调用前，必须明确哪些用户内容会被发送到外部 provider。
- 文件下载、导出、预览和解析结果访问必须考虑权限边界，不直接暴露本地文件路径。
- 本地优先部署默认保护用户文献、草稿和模型配置，不为了调试便利牺牲隐私。

## 15. 重点中文注释要求

AI 编写代码时，以下重点代码必须添加简洁中文注释：

- Agent 工作流步骤编排
- RAG 检索、重排、上下文压缩逻辑
- PDF 解析、章节识别、文本切分逻辑
- 引用追踪、引用校验、来源绑定逻辑
- 多模型 provider 选择、fallback、重试和成本统计逻辑
- 联网搜索结果筛选和可信来源处理
- 数据库字段转换、向量写入和相似度查询
- 外部服务调用、错误处理和超时处理
- 涉及隐私、安全、API Key、文件路径的逻辑

注释应说明“为什么这样做”“业务边界是什么”“哪里容易误改”，不写逐行翻译式废话注释。
