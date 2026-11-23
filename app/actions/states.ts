"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { DELETED_USER_ID, board, state } from "@/db/schema";
import { requireUser } from "@/lib/dal";
import { boardAccessCheck } from "@/lib/board-access";
import { BLANK_TITLE, DUPLICATE_TITLE, NO_ACCESS } from "@/lib/constants/add-state";
import { POSTGRES_INTEGER_MAX } from "@/lib/constants/postgres";
import { log } from "@/lib/log";

const TITLE_CONSTRAINT = "state_board_title";

export type AddBoardStateReason = "blank_title" | "duplicate_title" | "no_access" | "not_author";

export type AddBoardStateResult = { error: string; reason: AddBoardStateReason } | undefined;

type InsertOutcome =
  | { kind: "no_access" }
  | { kind: "not_author" }
  | { kind: "duplicate_title" }
  | { kind: "inserted"; stateId: number };

function postgresDetails(error: unknown): { code?: string; constraint?: string } {
  const seen = new Set<unknown>();
  let current: unknown = error;
  let code: string | undefined;
  let constraint: string | undefined;
  while (typeof current === "object" && current !== null && !seen.has(current)) {
    seen.add(current);
    if ("code" in current && typeof current.code === "string" && code === undefined) {
      code = current.code;
    }
    if (
      "constraint" in current &&
      typeof current.constraint === "string" &&
      constraint === undefined
    ) {
      constraint = current.constraint;
    }
    current = "cause" in current ? current.cause : undefined;
  }
  return { code, constraint };
}

function isTitleUniqueViolation(error: unknown): boolean {
  const details = postgresDetails(error);
  return details.code === "23505" && details.constraint === TITLE_CONSTRAINT;
}

function reject(
  userId: number,
  boardId: number,
  reason: AddBoardStateReason,
  error: string,
): AddBoardStateResult {
  log("DECISION", "addBoardState", { userId, boardId, reason, result: "rejected" });
  log("ERROR", "addBoardState", { userId, boardId, reason });
  log("EXIT", "addBoardState", { userId, boardId, reason, result: "rejected" });
  return { error, reason };
}

// [ANCHOR:addBoardState]
/**
 * CONTRACT: addBoardState
 * PURPOSE: Add one state to a board the caller authored.
 * PRECONDITIONS: The caller is authenticated. boardId is a number. The title is untrusted.
 *          The board may or may not exist.
 * POSTCONDITIONS: Calls boardAccessCheck first. Returns «Нет доступа» and writes nothing
 *          when that check is false, when board.author is not the caller, or when the
 *          caller is DELETED_USER_ID. A title empty after trimming returns «Введите название»
 *          and writes nothing. A trimmed title that already exists on that board returns
 *          «Состояние с таким названием уже есть» and writes nothing. Otherwise inserts one
 *          row with the trimmed title and an integer value one greater than the highest
 *          value on that board, or 1 when there are none. On success calls
 *          revalidatePath("/", "layout").
 * INVARIANTS: A board_x_user row is never enough to insert. The stored title has no
 *          surrounding whitespace. The stored value is unique on that board. Existing
 *          states are not updated.
 * SIDE_EFFECTS: One insert, or no writes. Revalidates the layout only after the insert
 *          commits.
 * FORBIDDEN_CHANGES: Do not treat membership as permission to add a state. Do not weaken
 *          boardAccessCheck. Do not assign value outside this transaction.
 */
export async function addBoardState(
  boardId: number,
  rawTitle: string,
): Promise<AddBoardStateResult> {
  const session = await requireUser();
  const userId = session.userId;
  log("ENTRY", "addBoardState", { userId, boardId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    return reject(userId, boardId, "no_access", NO_ACCESS);
  }

  if (userId === DELETED_USER_ID) {
    return reject(userId, boardId, "not_author", NO_ACCESS);
  }

  const authors = await db
    .select({ author: board.author })
    .from(board)
    .where(eq(board.id, boardId))
    .limit(1);
  if (authors[0]?.author !== userId) {
    return reject(userId, boardId, "not_author", NO_ACCESS);
  }

  const trimmed = typeof rawTitle === "string" ? rawTitle.trim() : "";
  if (!trimmed) {
    return reject(userId, boardId, "blank_title", BLANK_TITLE);
  }

  let outcome: InsertOutcome;
  try {
    outcome = await db.transaction(async (tx) => {
      await tx.execute(sql`select ${board.id} from ${board} where ${board.id} = ${boardId} for update`);

      const authors = await tx
        .select({ author: board.author })
        .from(board)
        .where(eq(board.id, boardId))
        .limit(1);
      const author = authors[0]?.author;
      if (author == null) {
        return { kind: "no_access" };
      }
      if (author !== userId) {
        return { kind: "not_author" };
      }

      const duplicates = await tx
        .select({ id: state.id })
        .from(state)
        .where(and(eq(state.board, boardId), eq(state.title, trimmed)))
        .limit(1);
      if (duplicates.length > 0) {
        return { kind: "duplicate_title" };
      }

      const maxRows = await tx
        .select({ maxValue: sql<number | null>`max(${state.value})` })
        .from(state)
        .where(eq(state.board, boardId));
      const rawMax = maxRows[0]?.maxValue;
      const highest = rawMax == null ? 0 : Number(rawMax);
      if (!Number.isInteger(highest) || highest >= POSTGRES_INTEGER_MAX) {
        throw new Error("state_value_overflow");
      }

      const inserted = await tx
        .insert(state)
        .values({ title: trimmed, value: highest + 1, board: boardId })
        .returning({ id: state.id });
      const stateId = inserted[0]?.id;
      if (stateId == null) {
        throw new Error("state_insert_missing");
      }
      return { kind: "inserted", stateId };
    });
  } catch (error) {
    if (isTitleUniqueViolation(error)) {
      return reject(userId, boardId, "duplicate_title", DUPLICATE_TITLE);
    }
    log("ERROR", "addBoardState", { userId, boardId, reason: "insert_failed" });
    throw error;
  }

  if (outcome.kind === "no_access") {
    return reject(userId, boardId, "no_access", NO_ACCESS);
  }
  if (outcome.kind === "not_author") {
    return reject(userId, boardId, "not_author", NO_ACCESS);
  }
  if (outcome.kind === "duplicate_title") {
    return reject(userId, boardId, "duplicate_title", DUPLICATE_TITLE);
  }

  revalidatePath("/", "layout");
  log("DECISION", "addBoardState", {
    userId,
    boardId,
    stateId: outcome.stateId,
    reason: "inserted",
    result: "inserted",
  });
  log("EXIT", "addBoardState", {
    userId,
    boardId,
    stateId: outcome.stateId,
    reason: "inserted",
    result: "success",
  });
}
// [/ANCHOR:addBoardState]
