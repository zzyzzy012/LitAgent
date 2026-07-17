import { Activity, Database, FileText, Server } from "lucide-react";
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

  const statusItems = [
    {
      label: "前端应用",
      value: "Next.js App Router",
      icon: Activity,
    },
    {
      label: "后端服务",
      value: apiStatus.message,
      icon: Server,
    },
    {
      label: "数据库",
      value: "PostgreSQL + pgvector",
      icon: Database,
    },
    {
      label: "文献工作流",
      value: "Project Init",
      icon: FileText,
    },
  ];

  return (
    <main className="min-h-screen px-6 py-10">
      <section className="mx-auto flex max-w-5xl flex-col gap-8">
        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium text-primary">LitAgent</p>
          <h1 className="max-w-3xl text-3xl font-semibold tracking-normal text-foreground sm:text-4xl">
            本地优先的学术文献写作 Agent
          </h1>
          <p className="max-w-3xl text-base leading-7 text-muted-foreground">
            当前阶段完成基础工程初始化，先确保前端、后端、数据库和本地运行环境能够稳定联通。
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {statusItems.map((item) => {
            const Icon = item.icon;

            return (
              <article
                className="rounded-lg border border-border bg-white p-5 shadow-sm"
                key={item.label}
              >
                <div className="flex items-start gap-3">
                  <div className="rounded-md bg-muted p-2 text-primary">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-medium text-muted-foreground">
                      {item.label}
                    </h2>
                    <p className="mt-1 text-base font-semibold text-foreground">
                      {item.value}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className="rounded-lg border border-border bg-white p-5">
          <div className="flex items-center gap-3">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                apiStatus.isOnline ? "bg-emerald-500" : "bg-amber-500"
              }`}
            />
            <p className="text-sm text-muted-foreground">
              API 状态：{apiStatus.message}
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
