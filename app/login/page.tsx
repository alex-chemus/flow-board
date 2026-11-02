"use client";

import { useActionState, useState, type FormEvent } from "react";
import Link from "next/link";
import { login } from "@/app/actions/auth";
import { loginFormSchema, type LoginFormErrors } from "@/lib/validation/auth";

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(login, undefined);
  const [clientErrors, setClientErrors] = useState<LoginFormErrors>({});

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const formData = new FormData(event.currentTarget);
    const result = loginFormSchema.safeParse({
      username: formData.get("username"),
      password: formData.get("password"),
    });

    if (!result.success) {
      event.preventDefault();
      const fieldErrors = result.error.flatten().fieldErrors;
      setClientErrors({
        username: fieldErrors.username?.[0],
        password: fieldErrors.password?.[0],
      });
      return;
    }

    setClientErrors({});
  }

  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <form
        action={formAction}
        onSubmit={handleSubmit}
        className="flex w-full max-w-sm flex-col gap-4"
      >
        <h1 className="text-2xl font-semibold">Вход</h1>

        <div className="flex flex-col gap-1">
          <label htmlFor="username">Имя пользователя</label>
          <input
            id="username"
            name="username"
            type="text"
            autoComplete="username"
            required
            className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
          />
          {clientErrors.username && (
            <p className="text-sm text-red-600">{clientErrors.username}</p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="password">Пароль</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
          />
          {clientErrors.password && (
            <p className="text-sm text-red-600">{clientErrors.password}</p>
          )}
        </div>

        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}

        <button
          type="submit"
          disabled={pending}
          className="rounded bg-foreground px-4 py-2 text-background disabled:opacity-50"
        >
          {pending ? "Входим..." : "Войти"}
        </button>

        <p className="text-sm">
          Нет аккаунта?{" "}
          <Link href="/register" className="underline">
            Зарегистрироваться
          </Link>
        </p>
      </form>
    </div>
  );
}
