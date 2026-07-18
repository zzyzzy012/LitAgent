import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type NumberTickerProps = HTMLAttributes<HTMLSpanElement> & {
  value: number;
  suffix?: string;
};

export function NumberTicker({ className, suffix = "", value, ...props }: NumberTickerProps) {
  return (
    <span className={cn("tabular-nums", className)} {...props}>
      {value}
      {suffix}
    </span>
  );
}
