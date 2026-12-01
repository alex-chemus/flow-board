export const ACTION_FAILED_MESSAGE =
  "Не удалось выполнить действие. Попробуйте ещё раз.";

const NAVIGATION_DIGEST_PREFIXES = [
  "NEXT_REDIRECT",
  "NEXT_HTTP_ERROR_FALLBACK",
] as const;

export function rethrowNavigationError(error: unknown): void {
  if (typeof error !== "object" || error === null || !("digest" in error)) {
    return;
  }

  const digest = (error as { digest?: unknown }).digest;
  if (typeof digest !== "string") {
    return;
  }

  if (NAVIGATION_DIGEST_PREFIXES.some((prefix) => digest.startsWith(prefix))) {
    throw error;
  }
}
