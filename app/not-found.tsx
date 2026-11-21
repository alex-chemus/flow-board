import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div data-testid="not-found-page" className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <h1 data-testid="not-found-title" className="text-2xl font-semibold">Страница не найдена</h1>
      <p data-testid="not-found-message" className="max-w-md text-zinc-600 dark:text-zinc-400">Такой страницы нет.</p>
      <Button data-testid="not-found-home" variant="outline" render={<Link href="/" />}>
        На главную
      </Button>
    </div>
  );
}
