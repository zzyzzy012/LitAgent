# Provider Settings 需求文档

## 1. 功能名称

模型与搜索供应商配置集中管理。

## 2. 功能背景

当前资料库、检索、问答业务面板中存在临时填写 provider、model、API Key 的入口，导致模型配置和业务动作混在一起。用户需要在设置页集中管理 chat、embedding、search 三类供应商配置，业务端只使用默认配置或配置 ID，不再携带 API Key。

## 3. 功能目标

- 设置页分为 Chat Provider、Embedding Provider、Search Provider 三个主配置区域。
- 每个区域提供清晰文字引导，说明用途、发送内容、API Key 存储方式和常见 provider。
- 支持常见 provider 预设，也支持 OpenAI-compatible 自定义 provider。
- 真实 API Key 通过设置页提交到本地后端，后端加密后保存到数据库。
- 业务 API 不再从前端请求体接收明文 API Key。
- embedding 初版固定 `VECTOR(768)`，只允许 768 维 embedding 配置。

## 4. 页面需求

- `/settings` 页面作为模型与搜索供应商配置主入口。
- 三个配置区块按顺序展示：chat、embedding、search。
- 每个区块内直接完成新增、查看、编辑和设为默认，不再使用“左侧列表 + 右侧新增”的分离布局。
- 已有配置展示当前 provider、model、base url 和 API Key 是否已加密保存。
- 已为默认时，默认按钮置灰；需要调整配置时通过更新按钮进入编辑状态。

## 5. 数据需求

- 新增 `model_configs` 表保存配置元信息和加密后的 API Key 密文。
- 本地 `storage/keys/model_config.key` 保存加密主密钥，该文件不得提交到 Git。

## 6. 权限需求

当前本地单用户阶段不新增账号权限，但后端仍保持配置读取在服务端完成，避免前端接触真实 API Key。

## 7. 边界情况

- 未保存 API Key 时，设置页显示 Need key，业务调用返回明确错误。
- embedding 维度不是 768 时禁止保存。
- 自定义 provider 初版仅支持 OpenAI-compatible 形态，不为非兼容 provider 增加 adapter。
- Ollama 可用于 chat 和 embedding；本地调用通常不需要真实 API Key，可以留空。

## 8. 暂不实现内容

- API Key 轮换、密钥导出、密钥迁移。
- 非 OpenAI-compatible 自定义 provider adapter。
- 多 embedding 维度共存。

## 9. 待确认问题

无。用户已确认升级为数据库加密保存 Key、固定 768 维、自定义 provider 仅支持 OpenAI-compatible。
