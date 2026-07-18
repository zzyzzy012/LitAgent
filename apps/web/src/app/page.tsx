import {
  ArrowRight,
  Database,
  FileText,
  Library,
  PenLine,
  Search,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { BentoCard, BentoGrid } from "@/components/magicui/BentoGrid";
import { BlurFade } from "@/components/magicui/BlurFade";
import { NumberTicker } from "@/components/magicui/NumberTicker";
import { ProgressiveBlur } from "@/components/magicui/ProgressiveBlur";
import { ShineBorder } from "@/components/magicui/ShineBorder";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Separator } from "@/components/ui/Separator";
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

  const flowItems = [
    { icon: Library, label: "资料上传", status: "ready" },
    { icon: FileText, label: "PDF 解析", status: "next" },
    { icon: Search, label: "RAG 检索", status: "planned" },
    { icon: PenLine, label: "分段写作", status: "planned" },
  ];

  return (
    <AppShell currentPath="home" status={apiStatus.isOnline ? "online" : "offline"}>
      <div className="grid gap-5">
        <BlurFade>
          <section className="relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-soft sm:p-8">
            <ShineBorder />
            <div className="relative z-[1] grid gap-8 lg:grid-cols-[1fr_360px] lg:items-end">
              <div>
                <Badge variant="muted">Sage Garden Workspace</Badge>
                <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-tight tracking-normal text-foreground sm:text-6xl">
                  把文献、证据和草稿收进一张清爽的研究桌面。
                </h1>
                <p className="mt-5 max-w-2xl text-base leading-8 text-muted-foreground">
                  先从资料归档开始。文件、来源和后续写作会沿着可追踪的路径推进，而不是散落在多个窗口里。
                </p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <Button asChild size="lg">
                    <Link href="/papers">
                      进入资料库
                      <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </Link>
                  </Button>
                  <Button asChild size="lg" variant="outline">
                    <Link href="/settings">检查配置</Link>
                  </Button>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-background/70 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  Current stack
                </p>
                <div className="mt-4 space-y-3">
                  <StatusRow label="API" value={apiStatus.message} />
                  <StatusRow label="DB" value="PostgreSQL + pgvector" />
                  <StatusRow label="Storage" value="Local uploads" />
                </div>
              </div>
            </div>
          </section>
        </BlurFade>

        <BentoGrid>
          <BentoCard className="lg:col-span-2">
            <Database aria-hidden="true" className="h-5 w-5 text-primary" />
            <p className="mt-8 text-4xl font-semibold text-foreground">
              <NumberTicker value={4} />
            </p>
            <p className="mt-2 text-sm text-muted-foreground">当前已完成上传链路，可保存资料元信息。</p>
          </BentoCard>

          <BentoCard className="lg:col-span-2">
            <ShieldCheck aria-hidden="true" className="h-5 w-5 text-primary" />
            <p className="mt-8 text-lg font-semibold text-foreground">本地优先</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              上传文件先留在本机，未解析前不会作为引用证据。
            </p>
          </BentoCard>

          <BentoCard className="lg:col-span-2">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Next</p>
            <p className="mt-8 text-lg font-semibold text-foreground">解析与检索工作流</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              下一步会围绕页码、章节和 chunk 建立来源映射。
            </p>
          </BentoCard>

          <BentoCard className="min-h-[260px] lg:col-span-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  Research flow
                </p>
                <h2 className="mt-2 text-xl font-semibold text-foreground">从资料到草稿</h2>
              </div>
              <Badge variant="outline">Traceable</Badge>
            </div>
            <div className="mt-6 grid gap-3 sm:grid-cols-4">
              {flowItems.map((item) => {
                const Icon = item.icon;

                return (
                  <div className="rounded-xl bg-muted p-4" key={item.label}>
                    <Icon aria-hidden="true" className="h-5 w-5 text-primary" />
                    <p className="mt-4 text-sm font-medium text-foreground">{item.label}</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.14em] text-muted-foreground">
                      {item.status}
                    </p>
                  </div>
                );
              })}
            </div>
          </BentoCard>

          <BentoCard className="relative min-h-[260px] lg:col-span-2">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Notes</p>
            <div className="mt-5 space-y-3">
              {["不虚构 DOI", "不伪造作者年份", "保留上传来源", "区分模型归纳"].map((item) => (
                <div className="rounded-lg bg-muted px-3 py-2 text-sm text-foreground" key={item}>
                  {item}
                </div>
              ))}
            </div>
            <ProgressiveBlur />
          </BentoCard>
        </BentoGrid>
      </div>
    </AppShell>
  );
}

function StatusRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="max-w-[220px] truncate font-medium text-foreground">{value}</span>
      </div>
      <Separator className="mt-3" />
    </div>
  );
}
