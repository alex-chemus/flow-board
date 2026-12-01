/**
 * Structured logging for anchored business logic (see .cursor/rules/02-semantic-code-markup.mdc
 * and .cursor/rules/03-ai-logging.mdc).
 *
 * Every anchored block should emit ENTRY/EXIT/BRANCH/DECISION/ERROR events tagged with its
 * anchor id via this single helper, so behavior can be traced from logs alone.
 *
 * Never pass raw passwords, password hashes, or session tokens in `data` — log ids
 * (userId, username, etc.) and outcomes instead.
 */

export type LogEventKind = "ENTRY" | "EXIT" | "BRANCH" | "DECISION" | "ERROR";

export function log(
  kind: LogEventKind,
  anchorId: string,
  data: Record<string, unknown> = {},
): void {
  const entry = {
    kind,
    anchor: anchorId,
    timestamp: new Date().toISOString(),
    ...data,
  };

  if (kind === "ERROR") {
    console.error(JSON.stringify(entry));
  } else {
    console.log(JSON.stringify(entry));
  }
}
