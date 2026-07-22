import { FileText, Home, Leaf, Settings } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type AppShellProps = {
  children: ReactNode;
  currentPath?: "home" | "papers" | "settings";
};

const navigationItems = [
  {
    href: "/",
    icon: Home,
    key: "home",
    label: "工作台",
  },
  {
    href: "/papers",
    icon: FileText,
    key: "papers",
    label: "资料库",
  },
  {
    href: "/settings",
    icon: Settings,
    key: "settings",
    label: "设置",
  },
] as const;

/**
 * 全局应用壳只负责固定导航、顶部品牌信息和页面内容容器。
 * 各页面的业务数据加载和交互逻辑放在 features 目录，避免 layout 组件变成业务入口。
 */
export function AppShell({ children, currentPath = "home" }: AppShellProps) {
  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-20 border-r border-border bg-card/80 backdrop-blur-xl lg:flex lg:flex-col lg:items-center lg:py-5">
        <Link
          aria-label="LitAgent"
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-soft"
          href="/"
        >
          <Leaf aria-hidden="true" className="h-5 w-5" />
        </Link>
        <nav className="mt-8 flex flex-1 flex-col gap-3">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.key === currentPath;

            return (
              <Link
                aria-label={item.label}
                className={cn(
                  "flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                  isActive && "bg-muted text-foreground",
                )}
                href={item.href}
                key={item.key}
                title={item.label}
              >
                <Icon aria-hidden="true" className="h-5 w-5" />
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="lg:pl-20">
        <header className="sticky top-0 z-10 border-b border-border bg-background/85 px-5 py-4 backdrop-blur-xl sm:px-8 lg:px-10">
          <div className="mx-auto flex max-w-7xl items-center">
            <div>
              <p className="text-sm font-semibold text-foreground">LitAgent</p>
              <p className="text-xs text-muted-foreground">
                本地运行，面向学术论文、小论文、课程论文和研究报告写作的文献写作 Agent
              </p>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-5 py-6 sm:px-8 lg:px-10">{children}</main>
      </div>
    </div>
  );
}
