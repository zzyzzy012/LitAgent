# 文献问答任务拆解文档

## 1. 关联文档

- 需求文档：`AICoding/FeatureDocs/20260719-literature-qa/20260719-literature-qa-requirement.md`
- 技术方案文档：`AICoding/FeatureDocs/20260719-literature-qa/20260719-literature-qa-design.md`

## 2. 分支信息

- 建议分支名：`feature/20260719-literature-qa`
- 用户是否已确认：是

## 3. 任务列表

- [x] 创建并切换到 `feature/20260719-literature-qa`
- [x] 创建 FeatureDocs 需求、方案和任务文档
- [x] 新增后端问答 schema
- [x] 扩展 chat provider 配置和 LiteLLM 调用
- [x] 新增 RAG 问答 service
- [x] 新增 `/api/retrieval/answers` API
- [x] 新增前端问答类型
- [x] 新增前端问答 API service
- [x] 新增 `LiteratureQaPanel` 组件
- [x] 在 `/papers` 页面挂载问答面板
- [x] 本地验证后端导入和前端 lint/build
- [x] 编写自检文档
- [x] 支持 embedding/chat 请求级临时 API Key
- [x] 更新前端配置输入和隐私提示

## 4. 不做事项

- 不新增数据库表。
- 不新增数据库迁移。
- 不保存问答历史。
- 不做多轮对话。
- 不做联网搜索。
- 不做 rerank。
- 不做 API Key 持久化保存。
- 不新增依赖。
- 不 commit、merge、push 或部署。

## 5. 风险点

- chat provider 会接收用户问题和检索 chunk，需要确保 API Key、完整 PDF、本地路径不泄露。
- 请求级 API Key 会经过浏览器发送到本地后端，必须确保不落库、不返回、不写日志。
- 模型输出可能不符合 JSON，需要稳定错误处理和来源校验。
- 检索不足时必须提示缺少依据，不能让模型补全事实。
