import { AppShell } from "@/components/layout/AppShell";
import { ModelSettingsPanel } from "@/features/settings/components/ModelSettingsPanel";

export default function SettingsPage() {
  return (
    <AppShell currentPath="settings">
      <ModelSettingsPanel />
    </AppShell>
  );
}
