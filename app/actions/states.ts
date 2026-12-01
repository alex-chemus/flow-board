"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { DELETED_USER_ID, board, state } from "@/db/schema";
import { requireUser } from "@/lib/dal";
import { boardAccessCheck } from "@/lib/board-access";
import { ACTION_FAILED_MESSAGE } from "@/lib/action-error";
import { BLANK_TITLE, DUPLICATE_TITLE, NO_ACCESS } from "@/lib/constants/messages";
import type { ActionError } from "@/lib/interfaces/action-error";
import { POSTGRES_INTEGER_MAX } from "@/lib/constants/postgres";
import { log } from "@/lib/utils";

const TITLE_CONSTRAINT = "state_board_title";

export type AddBoardStateReason = "blank_title" | "duplicate_title" | "no_access" | "not_author";

export type AddBoardStateResult = ActionError<AddBoardStateReason> | undefined;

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

export type ReorderBoardStatesReason = "no_access" | "not_author" | "stale_columns";

export type ReorderBoardStatesResult = ActionError<ReorderBoardStatesReason> | undefined;

type ReorderOutcome = { kind: "no_access" } | { kind: "not_author" } | { kind: "stale_columns" } | { kind: "reordered" };

function rejectReorder(
  userId: number,
  boardId: number,
  reason: ReorderBoardStatesReason,
  error: string,
): ReorderBoardStatesResult {
  log("DECISION", "reorderBoardStates", { userId, boardId, reason, result: "rejected" });
  log("ERROR", "reorderBoardStates", { userId, boardId, reason });
  log("EXIT", "reorderBoardStates", { userId, boardId, reason, result: "rejected" });
  return { error, reason };
}

function isStateId(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= POSTGRES_INTEGER_MAX;
}

function isSameIdSet(current: number[], submitted: number[]): boolean {
  if (current.length !== submitted.length) {
    return false;
  }
  const remaining = new Map<number, number>();
  for (const id of current) {
    remaining.set(id, (remaining.get(id) ?? 0) + 1);
  }
  for (const id of submitted) {
    const count = remaining.get(id);
    if (count == null) {
      return false;
    }
    if (count === 1) {
      remaining.delete(id);
    } else {
      remaining.set(id, count - 1);
    }
  }
  return remaining.size === 0;
}

// [ANCHOR:reorderBoardStates]
/**
 * CONTRACT: reorderBoardStates
 * PURPOSE: Replace the column order of a board the caller authored.
 * PRECONDITIONS: The caller is authenticated. boardId is a number. The ordered ids are untrusted.
 *          The board may or may not exist.
 * POSTCONDITIONS: Calls boardAccessCheck first. Returns «Нет доступа» and writes nothing
 *          when that check is false, when board.author is not the caller, or when the
 *          caller is DELETED_USER_ID. Returns the failure alert and writes nothing when the
 *          ids are not exactly the current set of states on that board (a duplicate, a missing
 *          id, or an id from another board). Otherwise, in one transaction, sets value to 1..n
 *          in the submitted order. On success calls revalidatePath("/", "layout").
 * INVARIANTS: A board_x_user row is never enough to reorder. The write is one statement.
 *          That statement first sets value to -id, then assigns 1..n. A direct assignment
 *          collides because state_board_value is checked row by row. Titles are not changed.
 *          States are not inserted or deleted. addBoardState still appends after the new maximum.
 * SIDE_EFFECTS: One update of existing rows, or no writes. Revalidates the layout only after
 *          the update commits.
 * FORBIDDEN_CHANGES: Do not treat membership as permission to reorder. Do not weaken
 *          boardAccessCheck. Do not update value outside this transaction or in more than one statement.
 */
export async function reorderBoardStates(
  boardId: number,
  orderedIds: number[],
): Promise<ReorderBoardStatesResult> {
  const session = await requireUser();
  const userId = session.userId;
  log("ENTRY", "reorderBoardStates", { userId, boardId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    return rejectReorder(userId, boardId, "no_access", NO_ACCESS);
  }

  if (userId === DELETED_USER_ID) {
    return rejectReorder(userId, boardId, "not_author", NO_ACCESS);
  }

  const authors = await db
    .select({ author: board.author })
    .from(board)
    .where(eq(board.id, boardId))
    .limit(1);
  if (authors[0]?.author !== userId) {
    return rejectReorder(userId, boardId, "not_author", NO_ACCESS);
  }

  const submitted = Array.isArray(orderedIds) ? orderedIds : [];
  if (!Array.isArray(orderedIds) || !submitted.every(isStateId)) {
    return rejectReorder(userId, boardId, "stale_columns", ACTION_FAILED_MESSAGE);
  }

  let outcome: ReorderOutcome;
  try {
    outcome = await db.transaction(async (tx) => {
      await tx.execute(sql`select ${board.id} from ${board} where ${board.id} = ${boardId} for update`);

      const locked = await tx
        .select({ author: board.author })
        .from(board)
        .where(eq(board.id, boardId))
        .limit(1);
      const author = locked[0]?.author;
      if (author == null) {
        return { kind: "no_access" };
      }
      if (author !== userId) {
        return { kind: "not_author" };
      }

      const rows = await tx
        .select({ id: state.id })
        .from(state)
        .where(eq(state.board, boardId));
      if (!isSameIdSet(rows.map((row) => row.id), submitted)) {
        return { kind: "stale_columns" };
      }

      if (submitted.length === 0) {
        return { kind: "reordered" };
      }

      const values = sql.join(
        submitted.map((id, index) => sql`(${id}::integer, ${index + 1}::integer)`),
        sql`, `,
      );
      await tx.execute(sql`
        with shifted as (
          update ${state}
          set "value" = -"id"
          where ${state.board} = ${boardId}
          returning "id"
        )
        update ${state} as s
        set "value" = v.new_value
        from (values ${values}) as v(id, new_value)
        where s.id = v.id
          and s.board = ${boardId}
          and s.id in (select shifted.id from shifted)
      `);
      return { kind: "reordered" };
    });
  } catch (error) {
    log("ERROR", "reorderBoardStates", { userId, boardId, reason: "update_failed" });
    throw error;
  }

  if (outcome.kind === "no_access") {
    return rejectReorder(userId, boardId, "no_access", NO_ACCESS);
  }
  if (outcome.kind === "not_author") {
    return rejectReorder(userId, boardId, "not_author", NO_ACCESS);
  }
  if (outcome.kind === "stale_columns") {
    return rejectReorder(userId, boardId, "stale_columns", ACTION_FAILED_MESSAGE);
  }

  revalidatePath("/", "layout");
  log("DECISION", "reorderBoardStates", { userId, boardId, reason: "reordered", result: "reordered" });
  log("EXIT", "reorderBoardStates", { userId, boardId, reason: "reordered", result: "success" });
}
// [/ANCHOR:reorderBoardStates]
