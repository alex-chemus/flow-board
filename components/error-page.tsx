"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  digest,
  onRetry,
}: {
  digest?: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <h1 className="text-2xl font-semibold">Не получилось загрузить страницу</h1>
      <p className="max-w-md text-zinc-600 dark:text-zinc-400">
        Попробуйте ещё раз. Если ошибка повторится, обновите страницу.
      </p>
      {digest ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-500">Код: {digest}</p>
      ) : null}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button type="button" onClick={onRetry}>
          Повторить
        </Button>
        <Button variant="outline" render={<Link href="/" />}>
          На главную
        </Button>
      </div>
    </div>
  );
}
