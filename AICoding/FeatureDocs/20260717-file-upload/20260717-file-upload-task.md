# 资料文件上传任务拆解文档

## 1. 关联文档

- 需求文档：`AICoding/FeatureDocs/20260717-file-upload/20260717-file-upload-requirement.md`
- 技术方案文档：`AICoding/FeatureDocs/20260717-file-upload/20260717-file-upload-design.md`

## 2. 分支信息

- 建议分支名：`feature/20260717-file-upload`
- 用户是否已确认：是

## 3. 任务列表

- [x] 创建 FeatureDocs 文档
- [x] 创建数据库模型和迁移 SQL
- [x] 创建后端 schema
- [x] 创建后端上传 service
- [x] 创建后端 papers route 并注册
- [x] 创建前端资料类型和 API service
- [x] 创建 `/papers` 页面和上传组件
- [x] 支持多文件批量上传
- [x] 优化资料库页面为日系极简黑白风格
- [x] 优化数据库不可用时的错误提示
- [x] 运行本地验证
- [x] 编写自检文档

## 4. 不做事项

- 不做 PDF 解析。
- 不做 OCR。
- 不写入 RAG chunk 或 embedding。
- 不调用外部模型或联网搜索。
- 不实现文件下载、预览、删除和覆盖。

## 5. 风险点

- 数据库迁移需要用户在本地环境执行 SQL 或后续补齐 Alembic 流程。
- 上传文件属于隐私数据，API 不能返回本地绝对路径。
- 上传资料未解析前不能作为可引用证据。
