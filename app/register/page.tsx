"use client";

import { useActionState, useState, type FormEvent } from "react";
import Link from "next/link";
import { register } from "@/app/actions/auth";
import { registerFormSchema, type RegisterFormErrors } from "@/lib/validation/auth";

export default function RegisterPage() {
  const [state, formAction, pending] = useActionState(register, undefined);
  const [clientErrors, setClientErrors] = useState<RegisterFormErrors>({});

  // Client-side mirror of the server-side password policy (lib/password-policy.ts),
  // for immediate feedback. The Server Action re-validates everything independently —
  // this only saves a round trip for the common case, it is not the security boundary.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const formData = new FormData(event.currentTarget);
    const result = registerFormSchema.safeParse({
      username: formData.get("username"),
      password: formData.get("password"),
      confirmPassword: formData.get("confirmPassword"),
    });

    if (!result.success) {
      event.preventDefault();
      const fieldErrors = result.error.flatten().fieldErrors;
      setClientErrors({
        username: fieldErrors.username?.[0],
        password: fieldErrors.password?.[0],
        confirmPassword: fieldErrors.confirmPassword?.[0],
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
        <h1 className="text-2xl font-semibold">Регистрация</h1>

        <div className="flex flex-col gap-1">
          <label htmlFor="username">Имя пользователя</label>
          <input
            id="username"
            name="username"
            type="text"
            autoComplete="username"
            required
            maxLength={20}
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
            autoComplete="new-password"
            required
            className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
          />
          <p className="text-xs text-zinc-500">
            Минимум 8 символов, включая одну заглавную букву и одну цифру.
          </p>
          {clientErrors.password && (
            <p className="text-sm text-red-600">{clientErrors.password}</p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="confirmPassword">Повторите пароль</label>
          <input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
          />
          {clientErrors.confirmPassword && (
            <p className="text-sm text-red-600">{clientErrors.confirmPassword}</p>
          )}
        </div>

        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}

        <button
          type="submit"
          disabled={pending}
          className="rounded bg-foreground px-4 py-2 text-background disabled:opacity-50"
        >
          {pending ? "Создаём аккаунт..." : "Зарегистрироваться"}
        </button>

        <p className="text-sm">
          Уже есть аккаунт?{" "}
          <Link href="/login" className="underline">
            Войти
          </Link>
        </p>
      </form>
    </div>
  );
}
