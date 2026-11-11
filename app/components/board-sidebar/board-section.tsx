"use client";

import type { ReactNode } from "react";

export function BoardSection({
  heading,
  empty,
  children,
}: {
  heading: string;
  empty: boolean;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-1">
      <h2 className="px-2 text-sm font-medium">{heading}</h2>
      {empty ? <p className="px-2 text-sm text-zinc-500">Нет досок</p> : children}
    </section>
  );
}
