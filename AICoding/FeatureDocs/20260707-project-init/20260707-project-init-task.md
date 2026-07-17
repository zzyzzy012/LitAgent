# 项目初始化任务拆解文档

## 1. 关联文档

- 需求文档：`AICoding/FeatureDocs/20260707-project-init/20260707-project-init-requirement.md`
- 技术方案文档：`AICoding/FeatureDocs/20260707-project-init/20260707-project-init-design.md`

## 2. 分支信息

- 建议分支名：`feature/20260707-project-init`
- 用户是否已确认：是

## 3. 任务列表

- [x] 创建 FeatureDocs 文档
- [x] 创建 monorepo 根配置
- [x] 创建 Next.js 前端应用骨架
- [x] 创建 FastAPI 后端应用骨架
- [x] 配置 uv 后端依赖管理
- [x] 配置 PostgreSQL + pgvector Docker Compose
- [x] 配置 `.env.example`
- [x] 配置 `.gitignore`
- [x] 创建本地 storage 目录占位
- [x] 添加 README 启动说明
- [x] 安装依赖
- [x] 本地验证基础命令

## 3.1 验证记录

| 验证项 | 命令或方式 | 结果 |
| --- | --- | --- |
| uv 可用性 | `uv --version` | 通过 |
| pnpm 可用性 | `pnpm --version` | 通过 |
| 后端依赖安装 | `uv sync` | 通过 |
| 前端依赖安装 | `pnpm install` | 通过 |
| 后端健康检查 | `uv run python -c "... TestClient ..."` | 通过，返回 200 |
| 前端 lint | `pnpm run lint` | 通过 |
| 前端构建 | `pnpm run build` | 通过 |
| Docker 可用性 | `docker compose config` | 未通过，本机未识别 `docker` 命令 |
| `.gitignore` 配置 | 检查文件内容 | 通过 |

## 4. 不做事项

无。

## 5. 风险点

- 依赖安装需要网络访问。
- Docker 服务验证依赖用户本机 Docker 环境。
- Node 命令可能受本机 Volta 权限配置影响。
