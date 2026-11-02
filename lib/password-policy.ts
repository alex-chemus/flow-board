/**
 * Password strength rules for registration (see specs/user-auth/spec.md,
 * "Password Strength Validation"): at least 8 characters, at least one uppercase
 * letter, and at least one digit. Pure function — no I/O, easy to unit-check.
 */

export type PasswordValidationResult =
  | { valid: true }
  | { valid: false; errors: string[] };

export function validatePasswordStrength(password: string): PasswordValidationResult {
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
