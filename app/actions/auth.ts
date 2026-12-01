"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { user } from "@/db/schema";
import { hasPassword, verifyPassword } from "@/lib/password";
import { createSession, deleteSession } from "@/lib/dal";
import { log } from "@/lib/utils";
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

/**
 * Password strength rules for registration (see specs/user-auth/spec.md,
 * "Password Strength Validation"): at least 8 characters, at least one uppercase
 * letter, and at least one digit. Pure function — no I/O, easy to unit-check.
 */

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

// [ANCHOR:register]
/**
 * CONTRACT: register
 * PURPOSE: Create a new user account from untrusted form input (username + password),
 *          hashing the password via lib/password.ts, and sign the new user in.
 * PRECONDITIONS: Called as a Server Action from the registration form; `formData` must
 *          be treated as fully untrusted.
 * POSTCONDITIONS: On success, inserts exactly one new `user` row with a securely hashed
 *          password (never the plaintext), issues a session for that user via
 *          lib/dal.ts#createSession, and redirects to "/". On failure, returns
 *          { error } and does not create a row or a session.
 * INVARIANTS: Username uniqueness is enforced authoritatively by the database's unique
 *          constraint on user.username (see db/schema.ts), not solely by the pre-check
 *          below, because the pre-check alone cannot close the race between two
 *          concurrent registrations for the same username (design.md Decision 6).
 * SIDE_EFFECTS: Writes one `user` row; calls lib/password.ts#hasPassword (argon2); sets
 *          the session cookie via lib/dal.ts#createSession.
 * FORBIDDEN_CHANGES: Never store or log the plaintext password (see lib/utils/log.ts calls
 *          below — only `username` and outcome are logged). Never skip hasPassword() and
 *          store a raw password. Never treat the pre-check as sufficient for uniqueness —
 *          a unique-constraint violation (Postgres code 23505) on insert must still be
 *          handled as a duplicate-username rejection. The `confirmPassword` field is a
 *          UX safety net only — it is checked but never persisted or used as the stored
 *          password; `password` is always the value that gets hashed (see design.md
 *          Decision 8).
 */
export async function register(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  log("ENTRY", "register", {});

  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (!username || username.length > USERNAME_MAX_LENGTH) {
    log("DECISION", "register", {
      result: "rejected",
      reason: "invalid_username",
    });
    log("EXIT", "register", { result: "rejected" });
    return {
      error: `Имя пользователя обязательно и должно быть не длиннее ${USERNAME_MAX_LENGTH} символов.`,
    };
  }

  const passwordCheck = validatePasswordStrength(password);
  if (!passwordCheck.valid) {
    log("DECISION", "register", {
      username,
      result: "rejected",
      reason: "weak_password",
    });
    log("EXIT", "register", { username, result: "rejected" });
    return { error: passwordCheck.errors.join(" ") };
  }

  // Defense-in-depth: the client (zod, see lib/validation/auth.ts) already enforces this,
  // but Server Actions are untrusted public entry points and must not rely solely on
  // client-side validation having run.
  if (password !== confirmPassword) {
    log("DECISION", "register", {
      username,
      result: "rejected",
      reason: "password_mismatch",
    });
    log("EXIT", "register", { username, result: "rejected" });
    return { error: "Пароли не совпадают." };
  }

  // Friendly pre-check for UX only — the DB unique constraint below is the
  // authoritative rejection path (see CONTRACT above / design.md Decision 6).
  const existing = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.username, username))
    .limit(1);

  if (existing.length > 0) {
    log("DECISION", "register", {
      username,
      result: "rejected",
      reason: "duplicate_username_precheck",
    });
    log("EXIT", "register", { username, result: "rejected" });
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
      log("DECISION", "register", {
        username,
        result: "rejected",
        reason: "duplicate_username_race",
      });
      log("EXIT", "register", { username, result: "rejected" });
      return { error: "Это имя пользователя уже занято." };
    }
    log("ERROR", "register", { username, reason: "insert_failed" });
    throw error;
  }

  log("DECISION", "register", {
    username,
    userId: newUserId,
    result: "created",
  });
  await createSession(newUserId);
  log("EXIT", "register", { username, userId: newUserId, result: "success" });
  redirect("/");
}
// [/ANCHOR:register]

const GENERIC_LOGIN_ERROR = "Неверное имя пользователя или пароль.";

// [ANCHOR:login]
/**
 * CONTRACT: login
 * PURPOSE: Authenticate an existing user by username + password and, on success, issue
 *          a session for them.
 * PRECONDITIONS: Called as a Server Action from the login form; `formData` must be
 *          treated as fully untrusted.
 * POSTCONDITIONS: On success, issues a session via lib/dal.ts#createSession and
 *          redirects to "/". On failure (unknown username OR wrong password), returns
 *          the same generic { error } so the caller cannot tell which was wrong.
 * INVARIANTS: Must call lib/password.ts#verifyPassword to check the password — never
 *          compare plaintext passwords directly.
 * SIDE_EFFECTS: Sets the session cookie via lib/dal.ts#createSession on success.
 * FORBIDDEN_CHANGES: Never return a different error message for "unknown username" vs
 *          "wrong password" (that would allow username enumeration — see
 *          specs/user-auth/spec.md "Invalid credentials rejected"). Never log the
 *          plaintext password (see lib/utils/log.ts calls below — only `username` and the
 *          outcome are logged).
 */
export async function login(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  log("ENTRY", "login", {});

  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!username || !password) {
    log("DECISION", "login", { result: "rejected", reason: "missing_fields" });
    log("EXIT", "login", { result: "rejected" });
    return { error: GENERIC_LOGIN_ERROR };
  }

  const rows = await db
    .select()
    .from(user)
    .where(eq(user.username, username))
    .limit(1);
  const existingUser = rows[0];

  if (!existingUser) {
    log("DECISION", "login", {
      username,
      result: "rejected",
      reason: "unknown_username",
    });
    log("EXIT", "login", { username, result: "rejected" });
    return { error: GENERIC_LOGIN_ERROR };
  }

  const passwordMatches = await verifyPassword(password, existingUser.password);

  if (!passwordMatches) {
    log("DECISION", "login", {
      username,
      result: "rejected",
      reason: "wrong_password",
    });
    log("EXIT", "login", { username, result: "rejected" });
    return { error: GENERIC_LOGIN_ERROR };
  }

  log("DECISION", "login", {
    username,
    userId: existingUser.id,
    result: "authenticated",
  });
  await createSession(existingUser.id);
  log("EXIT", "login", {
    username,
    userId: existingUser.id,
    result: "success",
  });
  redirect("/");
}
// [/ANCHOR:login]

// [ANCHOR:logout]
/**
 * CONTRACT: logout
 * PURPOSE: End the current browser's session on demand.
 * PRECONDITIONS: None — safe to call whether or not a session currently exists.
 * POSTCONDITIONS: The session cookie is cleared for this browser; subsequent requests
 *          from it are treated as unauthenticated. Per the accepted design tradeoff
 *          (design.md Decision 4 / specs/user-auth/spec.md "Logout does not revoke
 *          other copies of the session"), this does NOT invalidate the underlying JWT —
 *          a copy of the same token on another device/browser remains valid until it
 *          naturally expires.
 * INVARIANTS: Must not attempt any server-side token revocation (no such mechanism
 *          exists by design — see design.md Decision 1).
 * SIDE_EFFECTS: Clears the session cookie via lib/dal.ts#deleteSession; redirects to
 *          "/login".
 * FORBIDDEN_CHANGES: Do not silently add server-side revocation here without updating
 *          the design/spec first — this behavior is an explicit, documented tradeoff,
 *          not an oversight.
 */
export async function logout(): Promise<void> {
  log("ENTRY", "logout", {});
  await deleteSession();
  log("EXIT", "logout", { result: "success" });
  redirect("/login");
}
// [/ANCHOR:logout]
