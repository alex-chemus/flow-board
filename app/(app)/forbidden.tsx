import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Forbidden() {
  return (
    <div data-testid="forbidden-page" className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <h1 data-testid="forbidden-title" className="text-2xl font-semibold">Доска недоступна</h1>
      <p data-testid="forbidden-message" className="max-w-md text-zinc-600 dark:text-zinc-400">У вас нет доступа к этой доске.</p>
      <Button data-testid="forbidden-home" nativeButton={false} variant="outline" render={<Link href="/" />}>
        На главную
      </Button>
    </div>
  );
}
