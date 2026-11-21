"use client";

import type { ReactNode } from "react";

export function BoardSection({
  heading,
  empty,
  children,
  testId,
  emptyTestId,
}: {
  heading: string;
  empty: boolean;
  children: ReactNode;
  testId: string;
  emptyTestId: string;
}) {
  return (
    <section data-testid={testId} className="flex flex-col gap-1">
      <h2 className="px-2 text-sm font-medium">{heading}</h2>
      {empty ? (
        <p data-testid={emptyTestId} className="px-2 text-sm text-zinc-500">
          Нет досок
        </p>
      ) : (
        children
      )}
    </section>
  );
}
