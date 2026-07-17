# 后端开发约束

本文档约束 LitAgent 的 FastAPI / Python 后端开发。后端代码的核心目标是保持分层清晰、接口契约稳定、错误可控、外部服务边界明确。

## 1. 分层原则

- `apps/api/app/api/routes/*` 只负责请求入口、参数接收、权限入口、调用 service 和返回响应。
- 复杂业务逻辑必须放在 `apps/api/app/services/*`，不得堆在 route 中。
- 请求、响应和业务数据校验必须放在 `apps/api/app/schemas/*` 或明确的 schema 模块。
- 数据库连接、事务、模型和迁移相关能力放在 `apps/api/app/db/*`。
- Agent 编排放在 `apps/api/app/agents/*`，不得混入普通 route。
- 工具函数放在 `apps/api/app/utils/*`，不得承载核心业务规则。

## 2. FastAPI route 约束

- route 函数应短小，只做入口编排。
- route 不直接拼接 SQL，不直接处理复杂 RAG、PDF 解析、引用追踪或多模型调用。
- route 不直接返回 ORM 对象、原始异常对象或数据库错误。
- route 必须声明明确的请求 schema 和响应 schema。
- route 涉及用户身份、项目权限、文件访问时，必须在入口处明确权限边界。
- route 不得读取散落的环境变量，配置统一从 `core/config.py` 或项目约定配置入口读取。

## 3. schema 约束

- 请求体、响应体、分页参数、筛选参数必须有 Pydantic schema。
- schema 命名使用 `PascalCase`，例如 `CreateProjectRequest`、`ProjectResponse`。
- 面向前端的响应字段必须稳定，不随数据库字段临时变化。
- 数据库字段到 API 字段的转换必须集中处理，不得散落在 route 或前端组件中。
- 可为空字段必须明确标注，避免用空字符串混淆缺失值。

## 4. service 约束

- service 承载业务规则、数据转换、外部服务调用和事务边界。
- service 函数应有清晰输入和输出，不依赖隐式全局状态。
- 涉及文件读写、PDF 解析、RAG 检索、引用校验、多模型调用时，必须保留必要来源信息。
- service 不得直接向前端返回技术异常，应抛出项目统一错误或返回统一错误结果。
- 复杂 service 应拆分为可测试的小函数，避免一个函数串联完整业务流程。

## 5. Python 写法

- 变量、函数、模块使用 `snake_case`。
- 类名使用 `PascalCase`。
- 常量使用 `UPPER_SNAKE_CASE`。
- 函数入参和返回值应尽量添加类型标注。
- 禁止无意义使用 `Any`；必须使用时，应说明原因。
- 不写裸 `except`，不得静默吞掉异常。
- 不在业务代码中硬编码路径、API Key、数据库地址或模型名称。

## 6. 错误处理

- 后端错误必须区分用户输入错误、权限错误、资源不存在、外部服务失败、内部错误。
- 展示给用户的错误信息应友好，日志中记录技术细节。
- 错误码使用稳定英文字符串，例如 `PAPER_NOT_FOUND`、`MODEL_PROVIDER_TIMEOUT`。
- 不把数据库异常、外部 SDK 异常、堆栈信息直接返回给前端。
- 外部服务调用必须设置 timeout，并说明失败后的业务处理方式。
- 不添加没有业务原因的兜底逻辑、兼容逻辑或防御性分支。

## 7. 外部服务调用

- 多模型调用必须走统一 provider service，不得在业务代码中散落调用厂商 SDK。
- Semantic Scholar、SerpAPI、Brave Search 等联网搜索必须走统一 search service。
- 外部服务调用必须记录 provider、请求用途、必要状态和错误分类。
- 日志不得记录 API Key、完整论文正文、完整 prompt、用户草稿全文。
- retry、fallback、成本统计、限流策略必须先在技术方案中说明，再实现。

## 8. 文件处理

- 上传文件、解析结果、导出文件必须通过统一 service 管理。
- 不得把本地绝对路径直接返回给前端。
- 文件路径必须经过规范化和权限检查，避免越权访问。
- PDF 解析结果必须保留原始文件 ID、页码、章节、段落顺序和解析质量。

## 9. 技术方案必答问题

涉及后端时，AI 必须在技术方案中回答：

```txt
新增或修改哪些 route？
每个 route 的请求 schema 和响应 schema 是什么？
核心业务逻辑在哪些 service？
是否访问数据库？事务边界在哪里？
是否调用外部服务？timeout、错误分类和日志策略是什么？
是否涉及文件读写、用户隐私或 API Key？
成功路径和失败路径如何验证？
```
