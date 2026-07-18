import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function BentoGrid({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("grid auto-rows-[minmax(150px,auto)] grid-cols-1 gap-4 lg:grid-cols-6", className)}
      {...props}
    />
  );
}

export function BentoCard({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-border bg-card p-5 shadow-soft transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_22px_70px_hsl(var(--foreground)/0.11)]",
        className,
      )}
      {...props}
    />
  );
}
