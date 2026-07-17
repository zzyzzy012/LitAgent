# 项目初始化技术方案文档

## 1. 功能范围

本阶段实现 LitAgent 基础工程初始化，包括前端、后端、数据库编排、环境变量示例和本地 storage 目录。

## 2. 页面路径设计

| 页面 | 路径 | 说明 |
| --- | --- | --- |
| 首页工作台 | `/` | 展示项目名称、阶段说明和后端连接状态 |

## 3. API 设计

| 方法 | 路径 | 说明 | 是否需要登录 |
| --- | --- | --- | --- |
| GET | `/api/health` | 后端服务健康检查 | 否 |

## 4. 数据库设计

### 新增表

本阶段不新增业务表。

### 修改表

无。

### 字段说明

无。

## 5. 组件设计

| 组件名 | 文件路径 | 职责 |
| --- | --- | --- |
| HomePage | `apps/web/src/app/page.tsx` | 首页工作台页面 |

## 5.1 文件变更清单

| 类型 | 路径 | 操作 | 用途 |
| --- | --- | --- | --- |
| 文档 | `AICoding/FeatureDocs/20260707-project-init/*` | 新增 | 记录项目初始化需求、方案和任务 |
| 配置 | `package.json` | 新增 | monorepo 根项目脚本 |
| 配置 | `pnpm-workspace.yaml` | 新增 | pnpm workspace 配置 |
| 配置 | `docker-compose.yml` | 新增 | PostgreSQL + pgvector 服务 |
| 配置 | `.env.example` | 新增 | 环境变量示例 |
| 配置 | `.gitignore` | 新增 | 排除依赖、构建产物、虚拟环境和敏感环境变量 |
| 文档 | `README.md` | 新增 | 项目启动说明 |
| 前端 | `apps/web/*` | 新增 | Next.js 前端应用 |
| 后端 | `apps/api/*` | 新增 | FastAPI 后端应用 |
| 存储 | `storage/uploads/.gitkeep` | 新增 | 上传文件目录占位 |
| 存储 | `storage/extracted/.gitkeep` | 新增 | 解析结果目录占位 |
| 存储 | `storage/exports/.gitkeep` | 新增 | 导出文件目录占位 |

## 6. hooks 设计

本阶段不新增独立 hook。

## 7. service 设计

| service | 文件路径 | 职责 |
| --- | --- | --- |
| apiClient | `apps/web/src/lib/apiClient.ts` | 前端统一请求 FastAPI |

## 8. 类型设计

| 类型名 | 文件路径 | 用途 |
| --- | --- | --- |
| HealthResponse | `apps/web/src/lib/apiClient.ts` | 描述健康检查响应 |

## 9. 表单校验

本阶段无表单。

## 10. 权限规则

本阶段为本地单用户模式，不做登录和权限控制。

## 11. 错误处理

- 前端请求健康检查失败时显示离线状态。
- 后端读取配置失败时应使用明确错误信息。
- 不在响应中暴露真实 API Key。
- `.gitignore` 必须覆盖 Node、Next.js、Python、uv、环境变量、日志和测试缓存等本地生成物。

## 12. 测试方案

- 启动后端并访问 `/api/health`。
- 启动前端并查看首页连接状态。
- 启动 Docker Compose 并确认数据库容器可运行。
- 检查 `.gitignore` 是否排除本地生成物和敏感环境变量。

## 13. 命名确认清单

- 功能短名：`20260707-project-init`
- 建议分支名：`feature/20260707-project-init`
- 前端目录：`apps/web`
- 后端目录：`apps/api`
- 本地存储目录：`storage`
- 健康检查 API：`/api/health`

## 14. 风险与取舍

- Node 运行环境可能受本机 Volta 权限影响，验证时需根据实际环境处理。
- Docker 需要用户本机已安装并可用。
- 本阶段只建立基础工程，不引入复杂业务表，降低初始化风险。
- 当前 `.git` 目录若不是有效仓库，不在本阶段自动初始化或修复，避免擅自改变版本管理状态。

## 15. 待确认问题

无。
