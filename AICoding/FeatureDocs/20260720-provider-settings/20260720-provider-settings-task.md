# Provider Settings 任务拆解

## 1. 关联文档

- 需求文档：`AICoding/FeatureDocs/20260720-provider-settings/20260720-provider-settings-requirement.md`
- 技术方案文档：`AICoding/FeatureDocs/20260720-provider-settings/20260720-provider-settings-design.md`

## 2. 分支信息

- 建议分支名：`feature/20260720-provider-settings`
- 用户是否已确认：是

## 3. 任务列表

- [x] 创建 `model_configs` 数据表迁移
- [x] 新增 `api_key_ciphertext` 密文字段迁移
- [x] 创建后端 ORM model
- [x] 创建配置 schema
- [x] 创建配置 service
- [x] 创建配置 API route
- [x] 接入 FastAPI main
- [x] 改造 embedding 入库 API，默认读取 embedding 配置
- [x] 改造 retrieval query API，默认读取 embedding 配置
- [x] 改造 literature answer API，默认读取 embedding、chat、search 配置
- [x] 改造 web search API，默认读取 search 配置
- [x] 移除业务面板中的 API Key 输入
- [x] 重构设置页为 chat、embedding、search 三个主配置区块
- [x] 为每个配置区块补充详细文字引导
- [x] 补充 provider 多样化预设选择
- [x] 支持已有配置查看、编辑、更新和设置默认
- [x] 运行后端编译检查
- [x] 运行前端 lint 与 TypeScript 检查

## 4. 不做事项

- 不实现 API Key 轮换、密钥导出、密钥迁移。
- 不支持非 OpenAI-compatible 自定义 provider adapter。
- 不修改 `paper_embeddings.embedding VECTOR(768)`。

## 5. 风险点

- 如果未执行迁移，设置页和业务默认配置会显示为空或报数据库不可用。
- 如果设置页未保存 API Key，业务调用会失败，但不会泄露真实密钥。
- 如果 `storage/keys/model_config.key` 丢失，已有数据库密文无法解密。
- 搜索 provider 预设不等于所有 provider 已完成 search adapter；初版已接入 Brave，其他搜索 adapter 可后续扩展。
