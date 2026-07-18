import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function ProgressiveBlur({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-card via-card/75 to-transparent",
        className,
      )}
      {...props}
    />
  );
}
