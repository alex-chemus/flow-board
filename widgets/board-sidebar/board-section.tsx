"use client";

import type { ReactNode } from "react";
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export function BoardSection({
  value,
  heading,
  empty,
  children,
  testId,
  emptyTestId,
  triggerTestId,
  listTestId,
}: {
  value: string;
  heading: string;
  empty: boolean;
  children: ReactNode;
  testId: string;
  emptyTestId: string;
  triggerTestId: string;
  listTestId: string;
}) {
  return (
    <AccordionItem
      value={value}
      data-testid={testId}
      className="flex shrink-0 flex-col not-last:border-b-0 data-open:min-h-0 data-open:flex-1"
    >
      <AccordionTrigger
        data-testid={triggerTestId}
        className="cursor-pointer px-2 py-1.5 text-sm font-medium hover:bg-muted hover:no-underline dark:hover:bg-muted/50"
      >
        {heading}
      </AccordionTrigger>
      <AccordionContent fill data-testid={listTestId} className="flex flex-col gap-1">
        {empty ? (
          <p data-testid={emptyTestId} className="px-2 text-sm text-zinc-500">
            Нет досок
          </p>
        ) : (
          children
        )}
      </AccordionContent>
    </AccordionItem>
  );
}
