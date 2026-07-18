import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function ShineBorder({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-0 rounded-[inherit] border border-transparent bg-[linear-gradient(110deg,transparent,hsla(var(--primary),0.22),transparent)] bg-[length:200%_100%] p-px opacity-70 [mask:linear-gradient(#000_0_0)_content-box,linear-gradient(#000_0_0)] [mask-composite:exclude] animate-shine-border",
        className,
      )}
      {...props}
    />
  );
}
