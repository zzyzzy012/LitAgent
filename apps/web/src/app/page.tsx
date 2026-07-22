import { AppShell } from "@/components/layout/AppShell";
import { LiteratureQaPanel } from "@/features/papers/components/LiteratureQaPanel";

export default function HomePage() {
  return (
    <AppShell currentPath="home">
      <LiteratureQaPanel />
    </AppShell>
  );
}
