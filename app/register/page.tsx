"use client";

import { startTransition, useActionState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  register as registerAccount,
  type AuthFormState,
} from "@/app/actions/auth";
import {
  ACTION_FAILED_MESSAGE,
  rethrowNavigationError,
} from "@/lib/action-error";
import { ActionAlert } from "@/components/ui/alert";
import { USERNAME_MAX_LENGTH } from "@/lib/constants/user";
import z from "zod";

export const passwordPolicySchema = z
  .string()
  .min(8, "Пароль должен быть не короче 8 символов")
  .regex(/[A-Z]/, "Пароль должен содержать хотя бы одну заглавную букву")
  .regex(/[0-9]/, "Пароль должен содержать хотя бы одну цифру");

export const usernameSchema = z
  .string()
  .trim()
  .min(1, "Введите имя пользователя")
  .max(
    USERNAME_MAX_LENGTH,
    `Имя пользователя должно быть не длиннее ${USERNAME_MAX_LENGTH} символов`,
  );

export const registerFormSchema = z
  .object({
    username: usernameSchema,
    password: passwordPolicySchema,
    confirmPassword: z.string().min(1, "Повторите пароль"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Пароли не совпадают",
    path: ["confirmPassword"],
  });

async function submitRegister(
  prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  try {
    return await registerAccount(prev, formData);
  } catch (error) {
    rethrowNavigationError(error);
    return { error: ACTION_FAILED_MESSAGE };
  }
}

export default function RegisterPage() {
  const [state, formAction, pending] = useActionState(
    submitRegister,
    undefined,
  );
  const {
    register,
    handleSubmit,
    getValues,
    trigger,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerFormSchema),
    mode: "onChange",
    defaultValues: { username: "", password: "", confirmPassword: "" },
  });

  const onSubmit = handleSubmit((values) => {
    const formData = new FormData();
    formData.set("username", values.username);
    formData.set("password", values.password);
    formData.set("confirmPassword", values.confirmPassword);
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
        data-testid="register-form"
        className="flex w-full max-w-sm flex-col gap-4"
      >
        <h1 className="text-2xl font-semibold">Регистрация</h1>

        <div className="flex flex-col gap-1">
          <label htmlFor="username">Имя пользователя</label>
          <input
            id="username"
            type="text"
            autoComplete="username"
            maxLength={20}
            className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
            data-testid="register-username"
            {...register("username")}
          />
          {errors.username?.message && (
            <p
              data-testid="register-username-error"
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
            autoComplete="new-password"
            className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
            {...register("password", {
              onChange: () => {
                if (getValues("confirmPassword")) {
                  void trigger("confirmPassword");
                }
              },
            })}
            data-testid="register-password"
          />
          <p className="text-xs text-zinc-500">
            Минимум 8 символов, включая одну заглавную букву и одну цифру.
          </p>
          {errors.password?.message && (
            <p
              data-testid="register-password-error"
              className="text-sm text-red-600"
            >
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="confirmPassword">Повторите пароль</label>
          <input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
            data-testid="register-confirm"
            {...register("confirmPassword")}
          />
          {errors.confirmPassword?.message && (
            <p
              data-testid="register-confirm-error"
              className="text-sm text-red-600"
            >
              {errors.confirmPassword.message}
            </p>
          )}
        </div>

        {state?.error && <ActionAlert message={state.error} />}

        <button
          type="submit"
          disabled={pending}
          data-testid="register-submit"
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
