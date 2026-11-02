import { z } from "zod";

/**
 * Client-side mirror of the password policy enforced authoritatively by
 * lib/password-policy.ts inside the `register` Server Action. This schema exists only
 * to give immediate feedback in the browser before a round trip to the server — the
 * Server Action remains the single source of truth and re-validates independently
 * (Server Actions are untrusted public entry points; client validation can be bypassed).
 * Keep the two in sync by hand if the policy ever changes.
 */
export const passwordPolicySchema = z
  .string()
  .min(8, "Пароль должен быть не короче 8 символов")
  .regex(/[A-Z]/, "Пароль должен содержать хотя бы одну заглавную букву")
  .regex(/[0-9]/, "Пароль должен содержать хотя бы одну цифру");

// Matches db/schema.ts: username: varchar({ length: 20 })
export const usernameSchema = z
  .string()
  .trim()
  .min(1, "Введите имя пользователя")
  .max(20, "Имя пользователя должно быть не длиннее 20 символов");

export const loginFormSchema = z.object({
  username: z.string().trim().min(1, "Введите имя пользователя"),
  password: z.string().min(1, "Введите пароль"),
});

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

export type LoginFormErrors = {
  username?: string;
  password?: string;
};

export type RegisterFormErrors = {
  username?: string;
  password?: string;
  confirmPassword?: string;
};
