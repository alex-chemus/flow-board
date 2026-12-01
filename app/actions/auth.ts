"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { user } from "@/db/schema";
import { hasPassword, verifyPassword } from "@/lib/password";
import { createSession, deleteSession } from "@/lib/dal";
import { USERNAME_MAX_LENGTH } from "@/lib/constants/user";

export type AuthFormState = { error: string } | undefined;

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "23505"
  );
}

type PasswordValidationResult =
  | { valid: true }
  | { valid: false; errors: string[] };

function validatePasswordStrength(
  password: string,
): PasswordValidationResult {
  const errors: string[] = [];

  if (password.length < 8) {
    errors.push("Пароль должен быть не короче 8 символов.");
  }
  if (!/[A-Z]/.test(password)) {
    errors.push("Пароль должен содержать хотя бы одну заглавную букву.");
  }
  if (!/[0-9]/.test(password)) {
    errors.push("Пароль должен содержать хотя бы одну цифру.");
  }

  return errors.length === 0 ? { valid: true } : { valid: false, errors };
}

export async function register(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {

  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (!username || username.length > USERNAME_MAX_LENGTH) {
    return {
      error: `Имя пользователя обязательно и должно быть не длиннее ${USERNAME_MAX_LENGTH} символов.`,
    };
  }

  const passwordCheck = validatePasswordStrength(password);
  if (!passwordCheck.valid) {
    return { error: passwordCheck.errors.join(" ") };
  }

  if (password !== confirmPassword) {
    return { error: "Пароли не совпадают." };
  }

  const existing = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.username, username))
    .limit(1);

  if (existing.length > 0) {
    return { error: "Это имя пользователя уже занято." };
  }

  const passwordHash = await hasPassword(password);

  let newUserId: number;
  try {
    const inserted = await db
      .insert(user)
      .values({ username, password: passwordHash })
      .returning({ id: user.id });
    newUserId = inserted[0].id;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { error: "Это имя пользователя уже занято." };
    }
    throw error;
  }

  await createSession(newUserId);
  redirect("/");
}

const GENERIC_LOGIN_ERROR = "Неверное имя пользователя или пароль.";

export async function login(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {

  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!username || !password) {
    return { error: GENERIC_LOGIN_ERROR };
  }

  const rows = await db
    .select()
    .from(user)
    .where(eq(user.username, username))
    .limit(1);
  const existingUser = rows[0];

  if (!existingUser) {
    return { error: GENERIC_LOGIN_ERROR };
  }

  const passwordMatches = await verifyPassword(password, existingUser.password);

  if (!passwordMatches) {
    return { error: GENERIC_LOGIN_ERROR };
  }

  await createSession(existingUser.id);
  redirect("/");
}

export async function logout(): Promise<void> {
  await deleteSession();
  redirect("/login");
}
