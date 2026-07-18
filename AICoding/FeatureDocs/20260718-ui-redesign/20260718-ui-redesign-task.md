# AI UI 与前端设计重构任务拆解文档

## 1. 关联文档

- 需求文档：`AICoding/FeatureDocs/20260718-ui-redesign/20260718-ui-redesign-requirement.md`
- 技术方案文档：`AICoding/FeatureDocs/20260718-ui-redesign/20260718-ui-redesign-design.md`

## 2. 分支信息

- 建议分支名：`feature/20260718-ui-redesign`
- 用户是否已确认：是

## 3. 任务列表

- [x] 创建 FeatureDocs 文档
- [x] 调整全局主题 token
- [x] 新增 `cn` 工具函数
- [x] 新增 shadcn 风格基础 UI 组件
- [x] 新增 Magic UI 风格轻量动效组件
- [x] 新增应用框架 `AppShell`
- [x] 将首页从文档说明式改为 Bento 工作台
- [x] 将资料库从文档说明式改为导入面板 + 资料列表工作区
- [x] 重构首页 `/`
- [x] 重构资料库 `/papers`
- [x] 重构 `PaperUploadPanel`
- [x] 运行前端 lint 和 build
- [x] 编写自检文档

## 4. 不做事项

- 不新增第三方依赖。
- 不修改后端 API。
- 不修改数据库 schema。
- 不实现完整深色模式。
- 不接入真实 Magic UI 包。

## 5. 风险点

- 动效过多会影响工具感和长期使用体验，需要保持克制。
- 低饱和绿色主题容易单调，需要控制色彩比例。
- 现有页面数据较少，设计不能依赖不存在的后端能力。
