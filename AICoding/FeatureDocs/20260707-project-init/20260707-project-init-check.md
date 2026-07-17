# 项目初始化自检文档

## 1. 本次完成内容

- 创建 LitAgent monorepo 基础结构。
- 创建 Next.js 前端应用骨架。
- 创建 FastAPI 后端应用骨架。
- 配置 uv 后端依赖管理。
- 配置 pnpm workspace。
- 配置 PostgreSQL + pgvector Docker Compose。
- 创建环境变量示例和本地 storage 目录占位。
- 配置 `.gitignore`，排除本地生成物和敏感环境变量。
- 添加 README 启动说明。
- 完成后端健康检查和前端构建验证。

## 2. 修改文件列表

| 文件 | 修改说明 |
| --- | --- |
| `package.json` | 新增根项目脚本和 pnpm 版本声明 |
| `pnpm-workspace.yaml` | 新增 workspace 与构建脚本安全配置 |
| `pnpm-lock.yaml` | 新增前端依赖锁定文件 |
| `docker-compose.yml` | 新增 PostgreSQL + pgvector 服务 |
| `.env.example` | 新增环境变量示例 |
| `.gitignore` | 新增版本管理忽略规则 |
| `README.md` | 新增项目启动说明，并补充 Docker 和 Git 状态说明 |
| `apps/web/*` | 新增 Next.js 前端应用骨架 |
| `apps/api/*` | 新增 FastAPI 后端应用骨架和 uv 配置 |
| `storage/uploads/.gitkeep` | 新增本地上传目录占位 |
| `storage/extracted/.gitkeep` | 新增解析结果目录占位 |
| `storage/exports/.gitkeep` | 新增导出目录占位 |
| `AICoding/FeatureDocs/20260707-project-init/*` | 新增项目初始化过程文档 |

## 3. 验证方式

| 验证项 | 验证命令或方式 | 结果 |
| --- | --- | --- |
| uv 可用性 | `uv --version` | 通过 |
| pnpm 可用性 | `pnpm --version` | 通过 |
| 后端依赖安装 | `uv sync` | 通过 |
| 前端依赖安装 | `pnpm install` | 通过 |
| 后端健康检查 | FastAPI TestClient 请求 `/api/health` | 通过 |
| 前端 lint | `pnpm run lint` | 通过 |
| 前端构建 | `pnpm run build` | 通过 |
| Docker 可用性 | `docker compose config` | 未通过，本机未识别 `docker` 命令 |
| `.gitignore` 配置 | 检查文件内容 | 通过 |

## 4. 功能检查

- [x] 前端基础页面可通过 lint 和构建。
- [x] 后端健康检查可返回 200。
- [x] 环境变量示例不包含真实密钥。
- [x] `.gitignore` 已排除本地生成物和敏感环境变量。
- [x] 本地 storage 目录已创建占位。
- [x] uv 后端虚拟环境和锁文件已生成。
- [x] pnpm 前端锁文件已生成。

## 5. 测试结果

后端健康检查返回：

```json
{
  "status": "ok",
  "service": "litagent-api"
}
```

前端 `pnpm run lint` 和 `pnpm run build` 通过。

`.gitignore` 已覆盖 `node_modules`、`.next`、`.venv`、`.env` 和本地 storage 生成文件，并保留 storage 目录中的 `.gitkeep` 占位文件。

## 6. 已知问题

- 当前机器未识别 `docker` 命令，因此尚未实际启动 PostgreSQL + pgvector 容器。
- FastAPI TestClient 输出 Starlette 弃用警告，不影响当前健康检查功能。
- 当前 `.git` 目录为空，不是有效 Git 仓库；本阶段不自动初始化 Git 或创建分支。

## 7. 风险说明

数据库服务需要用户本机安装 Docker Desktop 或兼容 Docker CLI 后再验证。

## 8. 待用户验收事项

- 安装或确认 Docker 环境后运行 `docker compose up -d postgres`。
- 运行 `pnpm dev:api` 和 `pnpm dev:web` 进行本地联调。
