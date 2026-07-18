# AI UI 与前端设计重构自检文档

## 1. 本次完成内容

- 新增 UI 重构需求、技术方案、任务和自检文档。
- 将全局主题调整为低饱和 Sage Garden 风格。
- 新增 shadcn/ui 风格本地基础组件。
- 新增不依赖第三方库的 Magic UI 风格轻量动效组件。
- 重构首页 `/` 为 LitAgent 工作台首页。
- 重构资料库 `/papers` 和 `PaperUploadPanel`。
- 根据验收反馈移除长文档式呈现，改成 AppShell、Bento Grid、导入面板和资料工作区。
- 新增更多 Magic UI 风格组件：`BentoGrid`、`NumberTicker`、`ProgressiveBlur`。

## 2. 修改文件列表

| 文件 | 修改说明 |
| --- | --- |
| `AICoding/FeatureDocs/20260718-ui-redesign/*` | 新增 UI 重构过程文档 |
| `apps/web/src/app/globals.css` | 调整全局主题 token 和基础样式 |
| `apps/web/tailwind.config.ts` | 增加主题颜色、阴影和轻量动效 |
| `apps/web/src/lib/utils.ts` | 新增 `cn` 工具函数 |
| `apps/web/src/components/ui/Button.tsx` | 新增按钮组件 |
| `apps/web/src/components/ui/Card.tsx` | 新增卡片组件 |
| `apps/web/src/components/ui/Badge.tsx` | 新增徽标组件 |
| `apps/web/src/components/ui/Separator.tsx` | 新增分隔线组件 |
| `apps/web/src/components/magicui/BlurFade.tsx` | 新增进入动效组件 |
| `apps/web/src/components/magicui/AnimatedList.tsx` | 新增列表动效组件 |
| `apps/web/src/components/magicui/ShineBorder.tsx` | 新增边框高光组件 |
| `apps/web/src/components/magicui/BentoGrid.tsx` | 新增 Bento Grid 组件 |
| `apps/web/src/components/magicui/NumberTicker.tsx` | 新增数字展示组件 |
| `apps/web/src/components/magicui/ProgressiveBlur.tsx` | 新增渐隐遮罩组件 |
| `apps/web/src/components/layout/AppShell.tsx` | 新增应用框架 |
| `apps/web/src/app/page.tsx` | 重构首页工作台 |
| `apps/web/src/app/papers/page.tsx` | 调整资料库页面容器 |
| `apps/web/src/features/papers/components/PaperUploadPanel.tsx` | 重构资料库上传和列表 UI |

## 3. 验证方式

| 验证项 | 验证命令或方式 | 结果 |
| --- | --- | --- |
| 前端 lint | `pnpm --filter @litagent/web lint` | 通过 |
| 前端生产构建 | `pnpm --filter @litagent/web build` | 通过 |
| 本地页面访问 | `http://localhost:3000/`、`http://localhost:3000/papers` | 通过 |
| CSS 加载检查 | 首页 HTML 包含 `_next/static/css` | 通过 |

## 4. 功能检查

- [x] 首页 `/` 可构建。
- [x] 资料库 `/papers` 可构建。
- [x] 批量上传入口、刷新、加载、空状态、成功和失败反馈仍保留。
- [x] 页面未新增后端、数据库或外部模型调用。
- [x] 页面不展示本地绝对路径。
- [x] 主题基于 `globals.css` token，不散落硬编码主题色。
- [x] 第一版未新增第三方依赖。
- [x] 页面已从说明文档形式调整为应用工作台形式。

## 5. 测试结果

前端 lint 和生产构建通过。

## 6. 已知问题

- 第一版 Magic UI 风格动效为本地轻量实现，不是完整 Magic UI 官方组件。
- 当前还未做完整深色模式。

## 7. 风险说明

- 后续如果引入 Magic UI 官方组件或 motion 依赖，需要单独确认依赖变更。
- 页面设计已尽量克制，但仍需要用户在真实上传和阅读场景中验收可读性。

## 8. 待用户验收事项

- 打开 `/` 和 `/papers` 检查视觉风格。
- 在资料库上传 PDF，确认成功/失败状态和列表体验。
- 确认是否进入下一轮依赖增强，引入更完整的 Magic UI 组件。
