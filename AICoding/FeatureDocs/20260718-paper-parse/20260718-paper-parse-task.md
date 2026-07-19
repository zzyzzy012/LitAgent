# 文档上传后拆解解析任务拆解文档

## 1. 关联文档

- 需求文档：`AICoding/FeatureDocs/20260718-paper-parse/20260718-paper-parse-requirement.md`
- 技术方案文档：`AICoding/FeatureDocs/20260718-paper-parse/20260718-paper-parse-design.md`

## 2. 分支信息

- 建议分支名：`feature/20260718-paper-parse`
- 用户是否已确认：是

## 3. 任务列表

- [x] 创建并切换 feature 分支
- [x] 创建 FeatureDocs 文档
- [x] 新增 `pymupdf4llm` 依赖
- [x] 新增数据库迁移 SQL
- [x] 调整 SQLAlchemy 模型
- [x] 新增解析 schema
- [x] 新增 PDF 解析 service
- [x] 新增解析 route
- [x] 调整前端资料类型
- [x] 调整前端 paper service
- [x] 调整 `PaperUploadPanel` 解析交互
- [x] 运行本地验证
- [x] 编写自检文档

## 4. 不做事项

- 不做 OCR。
- 不做 embedding。
- 不做 RAG 检索。
- 不调用外部模型或联网搜索。
- 不解析非 PDF 文件。
- 不生成引用、作者、年份、DOI 或研究结论。

## 5. 风险点

- 数据库迁移需要本地执行。
- 新依赖安装可能需要联网。
- 扫描版或复杂版式 PDF 解析质量不可保证。
- 当前同步解析后续可能需要后台任务化。
