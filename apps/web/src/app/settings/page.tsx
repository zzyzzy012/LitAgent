import { AppShell } from "@/components/layout/AppShell";
import { ModelSettingsPanel } from "@/features/settings/components/ModelSettingsPanel";

// 设置页面只挂载模型配置面板，模型供应商表单和密钥保存流程集中在 feature 组件中。
export default function SettingsPage() {
  return (
    <AppShell currentPath="settings">
      <ModelSettingsPanel />
    </AppShell>
  );
}
