import { PaperUploadPanel } from "@/features/papers/components/PaperUploadPanel";
import { AppShell } from "@/components/layout/AppShell";

export default function PapersPage() {
  return (
    <AppShell currentPath="papers">
      <PaperUploadPanel />
    </AppShell>
  );
}
