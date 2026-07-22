import { PaperUploadPanel } from "@/features/papers/components/PaperUploadPanel";
import { AppShell } from "@/components/layout/AppShell";

// 资料库页面保持薄入口，上传、筛选、任务轮询和分片预览逻辑由 PaperUploadPanel 承担。
export default function PapersPage() {
  return (
    <AppShell currentPath="papers">
      <PaperUploadPanel />
    </AppShell>
  );
}
