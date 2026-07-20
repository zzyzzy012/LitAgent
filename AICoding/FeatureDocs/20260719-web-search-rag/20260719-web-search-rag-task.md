# 联网搜索增强问答任务拆解文档

## 1. 关联文档

- 需求文档：`AICoding/FeatureDocs/20260719-web-search-rag/20260719-web-search-rag-requirement.md`
- 技术方案文档：`AICoding/FeatureDocs/20260719-web-search-rag/20260719-web-search-rag-design.md`

## 2. 分支信息

- 建议分支名：`feature/20260719-web-search-rag`
- 用户是否已确认：是

## 3. 任务列表

- [x] 创建并切换到 `feature/20260719-web-search-rag`
- [x] 创建 FeatureDocs 需求、方案和任务文档
- [x] 新增后端联网搜索 schema
- [x] 新增 Brave Search service
- [x] 新增可选搜索调试 route 并注册
- [x] 扩展问答 schema 支持 `web_search_config` 和 `web_search` sources
- [x] 扩展 answer service 合并本地文献与联网来源
- [x] 扩展前端搜索类型和 service
- [x] 扩展 `LiteratureQaPanel` 联网搜索配置
- [x] 本地验证后端编译和前端 lint/build
- [x] 编写自检文档

## 4. 不做事项

- 不新增数据库表。
- 不新增数据库迁移。
- 不保存搜索历史。
- 不接入 Semantic Scholar。
- 不接入 SerpAPI。
- 不自动判断是否搜索。
- 不抓取网页全文。
- 不新增依赖。
- 不 commit、merge、push 或部署。

## 5. 风险点

- 搜索 query 会发送给 Brave，应避免包含完整论文、完整草稿和完整 prompt。
- 搜索摘要可能不完整，政策文件细节需要用户打开 URL 复核。
- Brave API Key 必须不落库、不回显、不写普通日志。
