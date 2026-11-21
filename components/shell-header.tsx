import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function ShellHeader({
  children,
  className,
  testId,
}: {
  children: ReactNode;
  className?: string;
  testId?: string;
}) {
  return (
    <header
      data-testid={testId}
      className={cn(
        "flex items-center gap-3 border-b border-zinc-200 px-6 py-3 dark:border-zinc-800",
        className,
      )}
    >
      {children}
    </header>
  );
}
