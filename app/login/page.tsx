"use client";

import { startTransition, useActionState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { login, type AuthFormState } from "@/app/actions/auth";
import {
  ACTION_FAILED_MESSAGE,
  rethrowNavigationError,
} from "@/lib/action-error";
import { ActionAlert } from "@/components/ui/alert";
import z from "zod";

export const loginFormSchema = z.object({
  username: z.string().trim().min(1, "Введите имя пользователя"),
  password: z.string().min(1, "Введите пароль"),
});

async function submitLogin(
  prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  try {
    return await login(prev, formData);
  } catch (error) {
    rethrowNavigationError(error);
    return { error: ACTION_FAILED_MESSAGE };
  }
}

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(submitLogin, undefined);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginFormSchema),
    mode: "onChange",
    defaultValues: { username: "", password: "" },
  });

  const onSubmit = handleSubmit((values) => {
    const formData = new FormData();
    formData.set("username", values.username);
    formData.set("password", values.password);
    startTransition(() => {
      formAction(formData);
    });
  });

  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <form
        action={formAction}
        onSubmit={onSubmit}
        noValidate
        data-testid="login-form"
        className="flex w-full max-w-sm flex-col gap-4"
      >
        <h1 className="text-2xl font-semibold">Вход</h1>

        <div className="flex flex-col gap-1">
          <label htmlFor="username">Имя пользователя</label>
          <input
            id="username"
            type="text"
            autoComplete="username"
            className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
            data-testid="login-username"
            {...register("username")}
          />
          {errors.username?.message && (
            <p
              data-testid="login-username-error"
              className="text-sm text-red-600"
            >
              {errors.username.message}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="password">Пароль</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
            data-testid="login-password"
            {...register("password")}
          />
          {errors.password?.message && (
            <p
              data-testid="login-password-error"
              className="text-sm text-red-600"
            >
              {errors.password.message}
            </p>
          )}
        </div>

        {state?.error && <ActionAlert message={state.error} />}

        <button
          type="submit"
          disabled={pending}
          data-testid="login-submit"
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
