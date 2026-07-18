import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

type AnimatedListProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode[];
};

export function AnimatedList({ children, className, ...props }: AnimatedListProps) {
  return (
    <div className={cn("flex flex-col", className)} {...props}>
      {children.map((child, index) => (
        <div
          className="animate-blur-fade"
          key={index}
          style={{ animationDelay: `${index * 70}ms` }}
        >
          {child}
        </div>
      ))}
    </div>
  );
}
