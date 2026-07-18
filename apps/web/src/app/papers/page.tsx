import { PaperUploadPanel } from "@/features/papers/components/PaperUploadPanel";

export default function PapersPage() {
  return (
    <main className="min-h-screen bg-white px-6 py-10 sm:px-10">
      <div className="mx-auto max-w-6xl">
        <PaperUploadPanel />
      </div>
    </main>
  );
}
