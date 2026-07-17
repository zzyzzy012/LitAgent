# Git分支管理

不允许直接在 main 开发

AI 不得直接在 main 分支开发功能。除非用户明确要求，否则所有功能、修复、文档、工程配置都必须从独立分支开始。

```
feature/YYYYMMDD-short-name
fix/YYYYMMDD-short-name
docs/YYYYMMDD-short-name
chore/YYYYMMDD-short-name
```

比如：

```
main                 只放稳定版本
chore/20260615-project-init       项目初始化
feature/20260615-home-ui          首页和基础 UI
feature/20260616-tarot-reading    塔罗抽牌
feature/20260617-ai-reading-api   AI 解读接口
feature/20260618-report-history   报告保存和历史记录
fix/20260619-usage-limit          次数限制修复
docs/20260620-workflow            协作规范文档
```

提交信息用中文 Conventional Commits：

```
feat: 新功能
fix: 修复问题
docs: 文档变更
style: 样式调整，不影响逻辑
refactor: 重构，不新增功能也不修 bug
test: 测试相关
chore: 工程配置、依赖、构建脚本
perf: 性能优化
build: 构建系统相关
ci: CI/CD 配置
revert: 回滚提交
```

示例：

```
feat: 添加塔罗抽牌功能
fix: 修复每日免费次数判断异常
docs: 更新 AI 协作工作流
chore: 配置 ESLint 和 Prettier
```

关于哪些文件不进 Git，必须确认后加入 `.gitignore`。常见需要忽略：

```
node_modules/
.next/
out/
dist/
.env
.env.local
.env.*.local
.vercel/
.DS_Store
*.log
coverage/
```

尤其注意：

```
.env.local
.env.production
.env
```

这些通常包含数据库地址、鉴权密钥、API Key，绝不能提交。
