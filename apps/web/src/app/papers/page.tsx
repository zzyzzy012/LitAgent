import { PaperUploadPanel } from "@/features/papers/components/PaperUploadPanel";
import { LiteratureQaPanel } from "@/features/papers/components/LiteratureQaPanel";
import { AppShell } from "@/components/layout/AppShell";

export default function PapersPage() {
  return (
    <AppShell currentPath="papers">
      <div className="grid gap-5">
        <LiteratureQaPanel />
        <PaperUploadPanel />
      </div>
    </AppShell>
  );
}
