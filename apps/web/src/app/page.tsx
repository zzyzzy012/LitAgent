import { AppShell } from "@/components/layout/AppShell";
import { LiteratureQaPanel } from "@/features/home/components/LiteratureQaPanel";

// 首页作为工作台入口，只组装全局壳和资料库问答工作区，具体会话逻辑放在 LiteratureQaPanel。
export default function HomePage() {
  return (
    <AppShell currentPath="home">
      <LiteratureQaPanel />
    </AppShell>
  );
}
