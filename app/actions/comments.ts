"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { DELETED_USER_ID, comment, task } from "@/db/schema";
import { requireUser } from "@/lib/dal";
import { boardAccessCheck } from "@/lib/board-access";
import { BLANK_COMMENT, NO_ACCESS } from "@/lib/constants/messages";
import { POSTGRES_INTEGER_MAX } from "@/lib/constants/postgres";
import type { ActionError } from "@/lib/interfaces/action-error";
import { log } from "@/lib/utils";

export type CommentActionReason = "no_access" | "blank_text";

export type CommentActionResult = ActionError<CommentActionReason> | undefined;

function isEntityId(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= POSTGRES_INTEGER_MAX;
}

function trimmedText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function reject(
  anchorId: string,
  userId: number,
  boardId: number,
  reason: CommentActionReason,
  error: string,
): CommentActionResult {
  log("DECISION", anchorId, { userId, boardId, reason, result: "rejected" });
  log("ERROR", anchorId, { userId, boardId, reason });
  log("EXIT", anchorId, { userId, boardId, reason, result: "rejected" });
  return { error, reason };
}

// Loads a comment together with the board of its task. Reads only.
async function commentPlace(commentId: number) {
  const rows = await db
    .select({ author: comment.author, task: comment.task, board: task.board })
    .from(comment)
    .innerJoin(task, eq(task.id, comment.task))
    .where(eq(comment.id, commentId))
    .limit(1);
  return rows[0] ?? null;
}

// [ANCHOR:createTaskComment]
/**
 * CONTRACT: createTaskComment
 * PURPOSE: Add one comment to a task the caller may see.
 * PRECONDITIONS: The caller is authenticated. boardId, taskId, and the text are untrusted.
 * POSTCONDITIONS: Calls requireUser, then boardAccessCheck. Returns «Нет доступа» and writes
 *          nothing when that check is false, when the caller is DELETED_USER_ID, when the
 *          task is missing, or when task.board is not boardId. Returns «Введите комментарий»
 *          and writes nothing when the trimmed text is empty. Otherwise inserts one comment
 *          with that trimmed text, author equal to the caller, and task equal to taskId.
 *          created_at takes the column default and updated_at stays null. On success calls
 *          revalidatePath("/", "layout").
 * INVARIANTS: Never writes before the access check. Never inserts a comment on a task from
 *          another board.
 * SIDE_EFFECTS: One insert, or no write.
 * FORBIDDEN_CHANGES: Do not weaken boardAccessCheck. Do not log the text.
 */
export async function createTaskComment(
  boardId: number,
  taskId: number,
  rawText: string,
): Promise<CommentActionResult> {
  const session = await requireUser();
  const userId = session.userId;
  log("ENTRY", "createTaskComment", { userId, boardId, taskId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed || userId === DELETED_USER_ID) {
    return reject("createTaskComment", userId, boardId, "no_access", NO_ACCESS);
  }
  if (!isEntityId(taskId)) {
    return reject("createTaskComment", userId, boardId, "no_access", NO_ACCESS);
  }

  const text = trimmedText(rawText);
  if (!text) {
    return reject("createTaskComment", userId, boardId, "blank_text", BLANK_COMMENT);
  }

  const rows = await db
    .select({ id: task.id })
    .from(task)
    .where(and(eq(task.id, taskId), eq(task.board, boardId)))
    .limit(1);
  if (!rows[0]) {
    return reject("createTaskComment", userId, boardId, "no_access", NO_ACCESS);
  }

  const inserted = await db
    .insert(comment)
    .values({ text, author: userId, task: taskId })
    .returning({ id: comment.id });

  revalidatePath("/", "layout");
  log("DECISION", "createTaskComment", { userId, boardId, taskId, commentId: inserted[0]?.id, reason: "created" });
  log("EXIT", "createTaskComment", { userId, boardId, taskId, reason: "created", result: "success" });
}
// [/ANCHOR:createTaskComment]

// [ANCHOR:updateTaskComment]
/**
 * CONTRACT: updateTaskComment
 * PURPOSE: Replace the text of one comment the caller authored.
 * PRECONDITIONS: The caller is authenticated. boardId, taskId, commentId, and the text are
 *          untrusted.
 * POSTCONDITIONS: Calls requireUser, then boardAccessCheck. Returns «Нет доступа» and writes
 *          nothing when that check is false, when the caller is DELETED_USER_ID, when the
 *          task is not on boardId, when the comment is not on that task, or when
 *          comment.author is not the caller. Returns «Введите комментарий» and writes nothing
 *          when the trimmed text is empty. Otherwise sets text to the trimmed value and
 *          updated_at to now. author, task, and created_at do not change. On success calls
 *          revalidatePath("/", "layout").
 * INVARIANTS: Board authorship is not enough. A caller who is not the comment author writes
 *          nothing. The author predicate is part of the update itself.
 * SIDE_EFFECTS: That comment's text and updated_at, or no write.
 * FORBIDDEN_CHANGES: Do not weaken boardAccessCheck. Do not let the board author edit a
 *          comment they did not write. Do not log the text.
 */
export async function updateTaskComment(
  boardId: number,
  taskId: number,
  commentId: number,
  rawText: string,
): Promise<CommentActionResult> {
  const session = await requireUser();
  const userId = session.userId;
  log("ENTRY", "updateTaskComment", { userId, boardId, taskId, commentId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed || userId === DELETED_USER_ID) {
    return reject("updateTaskComment", userId, boardId, "no_access", NO_ACCESS);
  }
  if (!isEntityId(taskId) || !isEntityId(commentId)) {
    return reject("updateTaskComment", userId, boardId, "no_access", NO_ACCESS);
  }

  const place = await commentPlace(commentId);
  if (!place || place.task !== taskId || place.board !== boardId || place.author !== userId) {
    return reject("updateTaskComment", userId, boardId, "no_access", NO_ACCESS);
  }

  const text = trimmedText(rawText);
  if (!text) {
    return reject("updateTaskComment", userId, boardId, "blank_text", BLANK_COMMENT);
  }

  const updated = await db
    .update(comment)
    .set({ text, updated_at: new Date() })
    .where(and(eq(comment.id, commentId), eq(comment.task, taskId), eq(comment.author, userId)))
    .returning({ id: comment.id });
  if (updated.length === 0) {
    return reject("updateTaskComment", userId, boardId, "no_access", NO_ACCESS);
  }

  revalidatePath("/", "layout");
  log("DECISION", "updateTaskComment", { userId, boardId, taskId, commentId, reason: "updated" });
  log("EXIT", "updateTaskComment", { userId, boardId, taskId, commentId, reason: "updated", result: "success" });
}
// [/ANCHOR:updateTaskComment]

// [ANCHOR:deleteTaskComment]
/**
 * CONTRACT: deleteTaskComment
 * PURPOSE: Delete one comment the caller authored.
 * PRECONDITIONS: The caller is authenticated. boardId, taskId, and commentId are untrusted.
 * POSTCONDITIONS: Calls requireUser, then boardAccessCheck. Returns «Нет доступа» and writes
 *          nothing when that check is false, when the caller is DELETED_USER_ID, when the
 *          task is not on boardId, when the comment is not on that task, or when
 *          comment.author is not the caller. Otherwise deletes that comment only. On success
 *          calls revalidatePath("/", "layout").
 * INVARIANTS: Board authorship is not enough. Does not delete the task or any other comment.
 * SIDE_EFFECTS: That row deleted, or no write.
 * FORBIDDEN_CHANGES: Do not weaken boardAccessCheck. Do not delete comments when a member
 *          leaves. Do not let the board author delete a comment they did not write.
 */
export async function deleteTaskComment(
  boardId: number,
  taskId: number,
  commentId: number,
): Promise<CommentActionResult> {
  const session = await requireUser();
  const userId = session.userId;
  log("ENTRY", "deleteTaskComment", { userId, boardId, taskId, commentId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed || userId === DELETED_USER_ID) {
    return reject("deleteTaskComment", userId, boardId, "no_access", NO_ACCESS);
  }
  if (!isEntityId(taskId) || !isEntityId(commentId)) {
    return reject("deleteTaskComment", userId, boardId, "no_access", NO_ACCESS);
  }

  const place = await commentPlace(commentId);
  if (!place || place.task !== taskId || place.board !== boardId || place.author !== userId) {
    return reject("deleteTaskComment", userId, boardId, "no_access", NO_ACCESS);
  }

  const deleted = await db
    .delete(comment)
    .where(and(eq(comment.id, commentId), eq(comment.task, taskId), eq(comment.author, userId)))
    .returning({ id: comment.id });
  if (deleted.length === 0) {
    return reject("deleteTaskComment", userId, boardId, "no_access", NO_ACCESS);
  }

  revalidatePath("/", "layout");
  log("DECISION", "deleteTaskComment", { userId, boardId, taskId, commentId, reason: "deleted" });
  log("EXIT", "deleteTaskComment", { userId, boardId, taskId, commentId, reason: "deleted", result: "success" });
}
// [/ANCHOR:deleteTaskComment]
