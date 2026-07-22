# LitAgent

LitAgent 是一个本地优先的学术文献写作 Agent，面向 PDF 文献解析、RAG 检索、引用追踪、多模型调用和分模块写作场景。

## 技术栈

- Frontend: Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui
- Backend: FastAPI, uv, SQLAlchemy
- Database: PostgreSQL + pgvector
- AI: DeepSeek first, LiteLLM-ready
- Runtime: Docker Compose

## 本地启动

复制环境变量示例：

```powershell
Copy-Item .env.example .env
```

启动数据库：

```powershell
docker compose up -d postgres
```

如果系统提示无法识别 `docker` 命令，请先安装并启动 Docker Desktop，或确认 Docker CLI 已加入系统 PATH。

安装依赖：

```powershell
pnpm install
Set-Location apps/api
uv sync
Set-Location ../..
```

启动后端：

```powershell
pnpm dev:api
```

启动前端：

```powershell
pnpm dev:web
```

访问：

```txt
http://localhost:3000
```

后端健康检查：

```txt
http://localhost:8000/api/health
```

## 版本管理说明

项目根目录已配置 `.gitignore`，会排除 `node_modules`、`.next`、`.venv`、`.env`、日志、缓存和本地上传/解析/导出文件。

如果当前目录还不是有效 Git 仓库，请在确认后再执行 Git 初始化和分支创建。

## 界面说明

### 首页：资料库问答工作区

首页聚焦和全局资料库连续对话。用户可以围绕已入库文献提问，系统会展示会话历史、回答内容、来源片段和 evidence map；开启联网搜索时，只会把当前问题作为搜索词发送给搜索服务。

![](.\storage\imgs\home_page.jpg)

### 资料库页：上传、解析、切分与入库状态

资料库页用于管理上传资料。PDF 上传后会进入后端处理队列，依次完成解析、切分和向量入库；页面会展示处理状态、失败原因、分片数量，并支持查看可追溯的 chunk 预览。

![](.\storage\imgs\papers_page.jpg)

### 设置页：模型配置

设置页用于配置 `embedding`、`chat`、`search` 三类供应商。embedding 配置控制文献向量检索，chat 配置控制问答生成，search 配置控制联网补充资料；API Key 会提交给本地后端加密保存，前端不会回显明文。

![](.\storage\imgs\settings_page.jpg)
