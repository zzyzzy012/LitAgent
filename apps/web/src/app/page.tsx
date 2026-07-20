import Link from "next/link";
import { ArrowRight, Library } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { LiteratureQaPanel } from "@/features/papers/components/LiteratureQaPanel";
import { getHealthStatus } from "@/lib/apiClient";

type ApiStatus = {
  isOnline: boolean;
  message: string;
};

async function loadApiStatus(): Promise<ApiStatus> {
  try {
    const health = await getHealthStatus();

    return {
      isOnline: health.status === "ok",
      message: `${health.service} 已连接`,
    };
  } catch {
    return {
      isOnline: false,
      message: "后端 API 暂未连接",
    };
  }
}

export default async function HomePage() {
  const apiStatus = await loadApiStatus();

  return (
    <AppShell currentPath="home" status={apiStatus.isOnline ? "online" : "offline"}>
      <div className="grid gap-5">
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Badge variant="muted">Workspace</Badge>
            <h1 className="mt-4 text-3xl font-semibold tracking-normal text-foreground sm:text-5xl">向资料库提问</h1>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground">
              上传到资料库的 PDF 会被解析、切分并写入向量库。首页只负责提问和查看可追溯回答，资料管理请进入资料库。
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/papers">
              <Library aria-hidden="true" className="h-4 w-4" />
              管理资料库
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </Button>
        </section>

        <LiteratureQaPanel />

        <p className="text-xs text-muted-foreground">API 状态：{apiStatus.message}</p>
      </div>
    </AppShell>
  );
}
