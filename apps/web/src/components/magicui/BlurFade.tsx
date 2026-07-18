import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type BlurFadeProps = HTMLAttributes<HTMLDivElement> & {
  delay?: "none" | "sm" | "md" | "lg";
};

const delayClassNames: Record<NonNullable<BlurFadeProps["delay"]>, string> = {
  none: "delay-0",
  sm: "delay-100",
  md: "delay-200",
  lg: "delay-300",
};

export function BlurFade({ className, delay = "none", ...props }: BlurFadeProps) {
  return (
    <div
      className={cn("animate-blur-fade", delayClassNames[delay], className)}
      {...props}
    />
  );
}
