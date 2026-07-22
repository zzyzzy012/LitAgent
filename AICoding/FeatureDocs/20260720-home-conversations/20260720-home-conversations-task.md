# 任务拆解文档

## 1. 关联文档

- 需求文档：`AICoding/FeatureDocs/20260720-home-conversations/20260720-home-conversations-requirement.md`
- 技术方案文档：`AICoding/FeatureDocs/20260720-home-conversations/20260720-home-conversations-design.md`

## 2. 分支信息

- 建议分支名：`feature/20260720-home-conversations`
- 用户是否已确认：是

## 3. 任务列表

- [x] 创建 FeatureDocs
- [x] 创建或调整数据库 schema
- [x] 创建或调整后端 ORM model
- [x] 创建或调整后端 schema 校验
- [x] 创建或调整后端 service
- [x] 创建或调整后端 route
- [x] 注册 API route
- [x] 调整前端类型
- [x] 调整前端 service
- [x] 调整首页问答组件
- [x] 调整首页页面文案
- [x] 增加会话重命名和删除
- [x] 固定会话窗口内部滚动
- [x] 增加右侧问题定位目录
- [x] 增加 Enter 发送与 Shift + Enter 换行
- [x] 增强空白问题校验
- [x] 本地验证
- [x] AI 自检

## 4. 不做事项

- 不新增依赖。
- 不新增登录、多用户权限。
- 不实现流式输出。
- 不实现会话归档。
- 不修改资料库上传、解析、embedding 流程。

## 5. 风险点

- 数据库迁移需要和 ORM 模型保持一致。
- AI 生成失败时必须保存错误状态，避免用户问题丢失。
- 联网搜索 query 必须固定为用户问题，避免把额外搜索词发送给第三方服务。
- 来源快照必须保留可追踪字段，避免历史回答无法复核。
