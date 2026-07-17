# 通用代码规范

本文档用于约束所有通用代码写法，不绑定具体业务。

项目专属的目录、路由、数据库表、组件命名等规则，应写在 `/AICoding/ProjectCode.md` 中。

后端 Python、数据库、Agent/RAG、安全隐私和验收规则分别写在：

- `/AICoding/BackendCode.md`
- `/AICoding/DatabaseCode.md`
- `/AICoding/AgentRAGCode.md`
- `/AICoding/SecurityPrivacy.md`
- `/AICoding/TestReview.md`

## 1. TypeScript

### 规范

- 必须开启 `strict`。
- 禁止无意义使用 `any`。
- 如因第三方库类型缺失必须使用 `any`，需要写明原因。
- 优先使用明确类型。
- 类型名称使用 `PascalCase`。
- 不在业务代码中直接使用魔法字符串。
- 函数入参和返回值应尽量明确。
- 不允许在多个文件重复定义同一个类型。
- 表达固定状态时，优先使用联合类型或常量对象。
- 可为空数据必须明确使用 `null` 或 `undefined`，不要混用。

### 推荐示例

```ts
type UserRole = "user" | "admin";

type RequestStatus = "idle" | "loading" | "success" | "error";

type UserProfile = {
  id: string;
  name: string;
  email: string | null;
  role: UserRole;
};

function canManageLinks(user: UserProfile): boolean {
  return user.role === "admin";
}

function getUserDisplayName(user: UserProfile): string {
  return user.name || "未命名用户";
}
```

### 不推荐示例

```ts
function canManageLinks(user: any) {
  return user.role === "admin";
}

const status = "loading";
```

## 2. 组件

### 规范

- 组件名使用 `PascalCase`。
- 一个组件只负责一个清晰职责。
- `props` 类型命名为 `组件名 + Props`。
- 页面组件只负责组合，不承载复杂业务逻辑。
- 单个组件不应同时负责数据请求、数据转换、表单校验和复杂 UI。
- 复杂逻辑不要直接塞进 JSX。
- 可复用组件不直接依赖具体业务接口。
- 公共组件应保持无业务依赖。
- 条件渲染复杂时，应提前提取变量或拆分子组件。
- 列表渲染必须使用稳定 `key`，不使用数组 `index` 作为 `key`，除非列表永远不会排序、删除、插入。

### 推荐示例

```tsx
type LinkCardProps = {
  title: string;
  description?: string;
  href: string;
};

export function LinkCard({ title, description, href }: LinkCardProps) {
  return (
    <article>
      <h3>{title}</h3>
      {description ? <p>{description}</p> : null}
      <a href={href}>查看链接</a>
    </article>
  );
}
```

复杂状态推荐提前返回：

```tsx
type ItemListPanelProps = {
  items: Array<{ id: string; name: string }>;
  isLoading: boolean;
  error?: string;
};

export function ItemListPanel({ items, isLoading, error }: ItemListPanelProps) {
  if (isLoading) {
    return <LoadingState />;
  }

  if (error) {
    return <ErrorState message={error} />;
  }

  if (items.length === 0) {
    return <EmptyState />;
  }

  return <ItemList items={items} />;
}
```

### 不推荐示例

```tsx
export function UserCard({ user, fetchUser, updateUser, validateUser }: any) {
  return (
    <div>
      <h3>{user.name}</h3>
      <button onClick={() => updateUser(user)}>更新</button>
    </div>
  );
}
```

复杂 JSX 不推荐层层嵌套：

```tsx
return (
  <div>
    {isLoading ? (
      <LoadingState />
    ) : items.length === 0 ? (
      <EmptyState />
    ) : error ? (
      <ErrorState />
    ) : (
      <ItemList items={items} />
    )}
  </div>
);
```

## 3. hooks

### 规范

- hooks 必须以 `use` 开头。
- hooks 只处理状态、请求、事件逻辑。
- hooks 不负责渲染 UI。
- hooks 不直接弹窗、跳转或显示全局提示，除非 hook 名称明确表达该副作用。
- hooks 返回值优先使用对象，避免数组顺序难以理解。
- hooks 内部的异步请求必须处理 `loading`、`error`、`data` 状态。
- hooks 不应隐藏重要业务规则，复杂业务规则应放到 service 或纯函数中。
- 返回值保持稳定和清晰。

### 推荐示例

```tsx
import { useState } from "react";

type UseSearchKeywordResult = {
  keyword: string;
  setKeyword: (value: string) => void;
  resetKeyword: () => void;
};

export function useSearchKeyword(): UseSearchKeywordResult {
  const [keyword, setKeyword] = useState("");

  return {
    keyword,
    setKeyword,
    resetKeyword: () => setKeyword(""),
  };
}
```

### 不推荐示例

```tsx
export function useSearchKeyword() {
  const [keyword, setKeyword] = useState("");

  return [keyword, setKeyword, () => setKeyword("")];
}
```

## 4. API

### 规范

- API 路径使用小写 `kebab-case`。
- API 路径使用名词复数。
- API 路径不使用动词表达资源。
- HTTP 方法表达动作。
- 请求参数必须校验。
- 返回结构必须统一。
- 错误信息必须统一。
- 错误码使用稳定字符串，不使用随意中文作为错误码。
- API 不直接返回数据库错误或原始异常对象。

### 推荐示例

```txt
GET    /api/reports
POST   /api/tarot-readings
GET    /api/reports/:id
POST   /api/dream-readings
POST   /api/daily-fortunes
```

推荐响应结构：

```ts
type ApiSuccess<T> = {
  success: true;
  data: T;
};

type ApiFailure = {
  success: false;
  error: {
    code: string;
    message: string;
  };
};

type ApiResponse<T> = ApiSuccess<T> | ApiFailure;
```

### 不推荐示例

```txt
GET  /api/getReports
POST /api/createTarotReading
POST /api/useFreeChance
```

```ts
return {
  ok: false,
  msg: "数据库炸了",
};
```

## 5. 文件与目录命名

### 规范

- 目录名使用 `kebab-case`。
- 组件文件使用 `PascalCase`。
- hooks 文件使用 `camelCase`，并以 `use` 开头。
- 工具函数文件使用 `camelCase`。
- 类型文件使用 `camelCase` 或按模块命名。
- 不使用无意义名称，例如 `common2`、`utils2`、`newFile`。

### 推荐示例

```txt
components/
  UserCard.tsx

hooks/
  useUserList.ts

utils/
  formatDate.ts

features/
  user-profile/
```

### 不推荐示例

```txt
components/
  usercard.tsx
  Card2.tsx

utils/
  tools.ts
  helper.ts
  new.js
```

## 6. 错误处理

### 规范

- 不允许静默吞掉错误。
- 用户可感知操作必须提供错误反馈。
- 日志中可以记录技术错误，但展示给用户的错误信息必须友好。
- 不在 UI 中直接展示原始异常对象。
- 异步函数必须处理失败情况。
- 不添加不必要的兜底逻辑、兼容逻辑或防御性分支。
- 只有当外部服务、用户输入、权限状态、网络请求等确实存在可预期失败场景时，才添加明确的错误处理。
- 兜底逻辑必须有清晰业务原因；如果只是为了“看起来更稳”，不应添加。

### 推荐示例

```ts
try {
  await submitForm(values);
  message.success("提交成功");
} catch (error) {
  console.error(error);
  message.error("提交失败，请稍后重试");
}
```

### 不推荐示例

```ts
try {
  await submitForm(values);
} catch (error) {}
```

```tsx
<p>{String(error)}</p>
```

## 7. 表单校验

### 规范

- 表单输入必须有校验规则。
- 前端校验不能替代服务端校验。
- 表单错误信息必须面向用户，而不是技术描述。
- 表单 schema 应独立放置，不写在大型组件内部。

### 推荐示例

```ts
const loginSchema = z.object({
  email: z.string().email("请输入有效邮箱"),
  password: z.string().min(8, "密码至少 8 位"),
});
```

### 不推荐示例

```ts
if (!email.includes("@")) {
  throw new Error("invalid email");
}
```

## 8. 样式规范

### 规范

- 样式应服务于组件结构，不用大量重复 `className` 堆叠。
- 不使用内联 `style`，除非值来自运行时计算。
- 不随意写全局样式。
- 响应式布局必须考虑移动端。
- 颜色、间距、圆角、阴影应使用统一设计 token 或统一约定。

### 推荐示例

```tsx
<section className="mx-auto max-w-5xl px-4 py-6">
  <h1 className="text-2xl font-semibold">标题</h1>
</section>
```

### 不推荐示例

```tsx
<section style={{ margin: "0 auto", padding: "24px", color: "#123456" }}>
  <h1 style={{ fontSize: 31 }}>标题</h1>
</section>
```

## 9. 注释规范

### 中文注释要求

AI 编写代码时，重点代码必须提供简洁、完整、准确的中文注释。

注释不是逐行解释代码，而是说明这段代码的用途、业务原因、边界条件或关键取舍。

以下情况必须添加中文注释：

- 复杂业务规则
- 权限判断
- 数据转换
- 数据库查询条件较复杂时
- 错误处理策略
- 外部服务调用
- Agent 工作流编排
- RAG 检索、重排、上下文压缩
- PDF 解析、章节识别、文本切分
- 引用追踪、引用校验、来源绑定
- 多模型 provider 选择、fallback、重试、成本统计
- 联网搜索结果筛选和可信来源处理
- 向量写入、向量相似度查询
- 涉及隐私、安全、API Key、文件路径的逻辑
- 临时兼容逻辑
- 非直观的性能优化
- 重要配置项
- 容易被误改的代码

注释优先解释“为什么这样做”“业务边界是什么”“哪里容易误改”，不要只复述代码表面含义。

以下情况不需要添加注释：

- 变量赋值含义已经清楚
- 简单 JSX 结构
- 简单函数调用
- 类型定义本身已经足够清晰
- 注释只是重复代码表面意思
- 简单 UI 组合和样式布局
- 显而易见的兜底判断
- 为了显得“规范”而添加的空泛说明

禁止添加废话注释，例如：

- “渲染按钮”
- “定义变量”
- “返回结果”
- “判断是否为空”
- “调用函数”

### 推荐示例

```typescript
// AI 报告只有在生成成功后才进入 completed 状态，避免生成失败的内容出现在历史记录中。
const reportStatus: ReportStatus = "completed";
```

```typescript
// 统一补全外部链接协议，避免用户输入 example.com 时被浏览器当作站内相对路径。
function normalizeExternalUrl(url: string): string {
  if (url.startsWith("http")) {
    return url;
  }

  return `https://${url}`;
}
```

```typescript
// 只允许管理员执行审核操作，普通用户即使构造请求也不能绕过服务端权限检查。
if (currentUser.role !== "admin") {
  return forbiddenResponse();
}
```

```python
# 检索结果必须保留 chunk_id 和页码，后续生成引用时才能追踪到原始文献位置。
retrieved_chunks = retrieval_service.search(project_id=project_id, query=user_query)
```

### 不推荐示例

```ts
// 定义 status
const status = "pending";
// 判断用户是不是管理员
if (currentUser.role !== "admin") {
  return forbiddenResponse();
}
```

## 10. 测试规范

### 规范

- 纯函数、校验逻辑、关键业务规则必须优先测试。
- API 的成功和失败路径都应测试。
- 后端 service、数据库查询、RAG 检索、引用校验、多模型 provider 选择等关键路径必须优先测试或提供可复核验证方式。
- 涉及 PDF 解析、联网搜索、外部模型调用和文件存储时，必须说明测试样本、失败路径和人工复核点。
- 测试名称应描述行为，而不是实现细节。
- 不为了覆盖率测试无意义实现。

### 推荐示例

```ts
it("returns false when url is not valid", () => {
  expect(isValidUrl("abc")).toBe(false);
});
```

### 不推荐示例

```ts
it("test function", () => {
  expect(isValidUrl("abc")).toBe(false);
});
```

## 11. 环境变量规范

### 规范

- 不在代码中硬编码密钥、数据库地址、API Key。
- 环境变量必须集中读取和校验。
- 客户端可访问变量必须使用 `NEXT_PUBLIC_` 前缀。
- 不提交 `.env`、`.env.local`、`.env.production`。
- 应提供 `.env.example` 说明必需变量。

### 推荐示例

```ts
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}
```

### 不推荐示例

```ts
const databaseUrl = "postgres://user:password@example.com/db";
```

## 12. 依赖管理规范

### 规范

- 不得擅自新增依赖。
- 新增依赖前必须说明用途、替代方案、维护情况和体积影响。
- 能用项目已有能力解决的，不新增依赖。
- 不引入功能重复的库。

### 推荐说明

```txt
建议新增 zod：
用途：统一表单和 API 输入校验
原因：类型推导清晰，适合 TypeScript
替代方案：手写校验，但维护成本更高
```

### 不推荐说明

```txt
我顺手装了一个库。
```
