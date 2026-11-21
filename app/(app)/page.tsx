export default function Home() {
  return (
    <div className="flex flex-1 items-center justify-center px-6 py-16 text-center">
      <p data-testid="home-prompt" className="max-w-md text-lg text-zinc-600 dark:text-zinc-400">
        Выберите или создайте доску, чтобы начать работать
      </p>
    </div>
  );
}
