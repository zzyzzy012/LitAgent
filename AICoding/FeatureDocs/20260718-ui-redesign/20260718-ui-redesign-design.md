# AI UI 与前端设计重构技术方案文档

## 1. 功能范围

本阶段只重构前端 UI、主题 token、本地基础组件和轻量动效组件。后端、数据库、API 路径和上传业务逻辑不变。

## 2. 页面路径设计

| 页面 | 路径 | 说明 |
| --- | --- | --- |
| 首页工作台 | `/` | 展示 LitAgent 工作台、状态和工作流入口 |
| 资料库 | `/papers` | 批量上传资料并查看资料列表 |

## 3. API 设计

不新增或修改 API。

| 方法 | 路径 | 说明 | 是否需要登录 |
| --- | --- | --- | --- |
| `GET` | `/api/health` | 读取后端状态 | 否 |
| `GET` | `/api/papers` | 读取资料列表 | 否 |
| `POST` | `/api/papers` | 批量上传资料 | 否 |

## 4. 数据库设计

### 新增表

无。

### 修改表

无。

### 字段说明

无。

### 迁移、索引与 pgvector

不涉及。

### 来源追踪字段

不涉及新增来源字段。资料库继续展示已有 `storage_key` 和文件元信息。

## 4.1 后端设计

不涉及后端变更。

## 4.2 Agent / RAG / PDF / 引用设计

不涉及 Agent、RAG、PDF 解析和引用追踪逻辑变更。页面文案会避免暗示上传资料已被解析或可直接作为引用证据。

## 5. 组件设计

| 组件名 | 文件路径 | 职责 |
| --- | --- | --- |
| `Button` | `apps/web/src/components/ui/Button.tsx` | shadcn 风格按钮 |
| `Card` | `apps/web/src/components/ui/Card.tsx` | shadcn 风格内容容器 |
| `Badge` | `apps/web/src/components/ui/Badge.tsx` | 状态和标签 |
| `Separator` | `apps/web/src/components/ui/Separator.tsx` | 分隔线 |
| `AppShell` | `apps/web/src/components/layout/AppShell.tsx` | 应用侧边栏和顶部状态栏 |
| `BlurFade` | `apps/web/src/components/magicui/BlurFade.tsx` | 轻量进入动效 |
| `AnimatedList` | `apps/web/src/components/magicui/AnimatedList.tsx` | 列表渐入动效 |
| `ShineBorder` | `apps/web/src/components/magicui/ShineBorder.tsx` | 克制边框高光 |
| `BentoGrid` / `BentoCard` | `apps/web/src/components/magicui/BentoGrid.tsx` | Magic UI 风格 Bento 布局 |
| `NumberTicker` | `apps/web/src/components/magicui/NumberTicker.tsx` | 数字展示组件 |
| `ProgressiveBlur` | `apps/web/src/components/magicui/ProgressiveBlur.tsx` | 渐隐遮罩 |
| `HomePage` | `apps/web/src/app/page.tsx` | 首页工作台 |
| `PapersPage` | `apps/web/src/app/papers/page.tsx` | 资料库页面容器 |
| `PaperUploadPanel` | `apps/web/src/features/papers/components/PaperUploadPanel.tsx` | 资料库上传和列表 |

## 5.1 文件变更清单

| 类型 | 路径 | 操作 | 用途 |
| --- | --- | --- | --- |
| 文档 | `AICoding/FeatureDocs/20260718-ui-redesign/*` | 新增 | 记录 UI 重构需求、方案、任务和自检 |
| 样式 | `apps/web/src/app/globals.css` | 修改 | Sage Garden 风格主题 token 和全局基础样式 |
| 工具 | `apps/web/src/lib/utils.ts` | 新增 | `cn` className 合并工具 |
| UI 组件 | `apps/web/src/components/ui/Button.tsx` | 新增 | 本地按钮组件 |
| UI 组件 | `apps/web/src/components/ui/Card.tsx` | 新增 | 本地卡片组件 |
| UI 组件 | `apps/web/src/components/ui/Badge.tsx` | 新增 | 本地徽标组件 |
| UI 组件 | `apps/web/src/components/ui/Separator.tsx` | 新增 | 本地分隔线组件 |
| 动效组件 | `apps/web/src/components/magicui/BlurFade.tsx` | 新增 | 轻量进入动效 |
| 动效组件 | `apps/web/src/components/magicui/AnimatedList.tsx` | 新增 | 列表动效 |
| 动效组件 | `apps/web/src/components/magicui/ShineBorder.tsx` | 新增 | 边框动效 |
| 动效组件 | `apps/web/src/components/magicui/BentoGrid.tsx` | 新增 | Bento Grid 布局 |
| 动效组件 | `apps/web/src/components/magicui/NumberTicker.tsx` | 新增 | 数字展示 |
| 动效组件 | `apps/web/src/components/magicui/ProgressiveBlur.tsx` | 新增 | 渐隐遮罩 |
| 布局组件 | `apps/web/src/components/layout/AppShell.tsx` | 新增 | 应用框架 |
| 页面 | `apps/web/src/app/page.tsx` | 修改 | 重构首页 |
| 页面 | `apps/web/src/app/papers/page.tsx` | 修改 | 优化资料库容器 |
| 业务组件 | `apps/web/src/features/papers/components/PaperUploadPanel.tsx` | 修改 | 重构资料上传 UI |

## 6. hooks 设计

本阶段不新增 hook。

## 7. service 设计

不修改 service 逻辑。

## 8. 类型设计

本阶段不新增业务类型。UI 组件 props 使用本地类型定义。

## 9. 表单校验

继续使用当前上传输入的 `accept` 和后端校验。UI 上加强支持类型、大小限制和部分失败说明。

## 10. 权限规则

不变。

## 11. 错误处理

前端继续展示后端返回的用户友好错误。视觉上将错误状态从硬红色提示改成低饱和、明确但不刺眼的反馈。

## 12. 安全与隐私

### API Key 和环境变量

不涉及 API Key。

### 用户上传文件与草稿

资料库文案强调本地保存和未解析前不可作为引用证据。页面不展示本地绝对路径。

### 日志与外部模型发送内容

不涉及日志和外部模型调用。

## 13. 测试方案

### 前端验证

- `pnpm --filter @litagent/web lint`
- `pnpm --filter @litagent/web build`
- 浏览器访问 `/` 和 `/papers`
- 检查桌面与移动端基础布局
- 检查上传成功、失败、空状态和加载状态

### 后端 API 验证

不新增后端逻辑，只做必要联调。

### 数据库验证

不涉及数据库变更。

### Agent / RAG / 引用验证

不涉及。

### 安全隐私验证

检查页面不展示本地绝对路径，不暗示资料已被解析为引用来源。

## 14. 命名确认清单

- 功能短名：`20260718-ui-redesign`
- 分支名：`feature/20260718-ui-redesign`
- 主题风格：`Sage Garden`
- 组件库方向：shadcn/ui 风格本地组件
- 动效方向：Magic UI 风格轻量本地实现

## 15. 风险与取舍

- 第一版不新增依赖，Magic UI 效果会是轻量近似实现，不追求完整组件库能力。
- 页面仍处于早期产品阶段，先保证设计系统方向和可用性，不一次性做完整应用框架。
- 使用低饱和绿色主题时需要避免页面变成单一绿色，因此会保留纸白、墨色、石灰灰和少量琥珀辅助色。

## 16. 待确认问题

已确认方案。后续如要完整引入 Magic UI 组件依赖，需要单独确认依赖变更。
