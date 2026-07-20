# Papers Library UI 任务拆解

## 1. 关联文档

- 需求文档：`AICoding/FeatureDocs/20260720-papers-library-ui/20260720-papers-library-ui-requirement.md`
- 技术方案：`AICoding/FeatureDocs/20260720-papers-library-ui/20260720-papers-library-ui-design.md`

## 2. 分支信息

- 分支名：`feature/20260720-papers-library-ui`
- 用户是否已确认：是

## 3. 任务列表

- [x] 调整首页 `/`，放置资料库问答入口
- [x] 调整 `/papers` 页面结构，只保留资料管理
- [x] 重构 `PaperUploadPanel` 为上传区 + 文件列表
- [x] 实现上传后自动解析、切分、向量入库串联
- [x] 保留查看分片能力
- [x] 新增前端删除资料请求
- [x] 新增后端删除资料 service
- [x] 新增 `DELETE /api/papers/{paper_id}` route
- [x] 更新前后端类型和 schema
- [x] 将资料列表升级为表格形式
- [x] 新增资料批量选择
- [x] 新增选中资料批量删除
- [x] 新增失败资料批量重试
- [x] 新增标题、作者、年份、文件名关键词搜索
- [x] 新增状态、文件类型、年份筛选
- [x] 记录第二阶段后端 ingest 流水线方向
- [x] 运行本地验证
- [x] 更新任务完成状态

## 4. 不做事项

- 不新增后台任务队列。
- 不新增数据库迁移。
- 不实现文件在线预览和下载。
- 不实现后端分页筛选。

## 5. 风险点

- 前端自动处理在页面关闭后会中断，当前阶段先接受这个边界。
- 删除资料会清理本地文件和关联 RAG 数据，已通过固定 storage root 限制删除路径。
- embedding provider 未配置时自动处理会失败，但文件会保留，用户可配置后重试处理。
- 前端筛选适合初版数据量，后续资料增多后应切换到后端分页查询。
