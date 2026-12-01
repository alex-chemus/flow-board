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

export type CommentActionReason = "no_access" | "blank_text";

export type CommentActionResult = ActionError<CommentActionReason> | undefined;

function isEntityId(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= POSTGRES_INTEGER_MAX
  );
}

function trimmedText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function reject(
  reason: CommentActionReason,
  error: string,
): CommentActionResult {
  return { error, reason };
}

async function commentPlace(commentId: number) {
  const rows = await db
    .select({ author: comment.author, task: comment.task, board: task.board })
    .from(comment)
    .innerJoin(task, eq(task.id, comment.task))
    .where(eq(comment.id, commentId))
    .limit(1);
  return rows[0] ?? null;
}

export async function createTaskComment(
  boardId: number,
  taskId: number,
  rawText: string,
): Promise<CommentActionResult> {
  const session = await requireUser();
  const userId = session.userId;

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed || userId === DELETED_USER_ID) {
    return reject("no_access", NO_ACCESS);
  }
  if (!isEntityId(taskId)) {
    return reject("no_access", NO_ACCESS);
  }

  const text = trimmedText(rawText);
  if (!text) {
    return reject("blank_text", BLANK_COMMENT);
  }

  const rows = await db
    .select({ id: task.id })
    .from(task)
    .where(and(eq(task.id, taskId), eq(task.board, boardId)))
    .limit(1);
  if (!rows[0]) {
    return reject("no_access", NO_ACCESS);
  }

  await db.insert(comment).values({ text, author: userId, task: taskId });

  revalidatePath("/", "layout");
}

export async function updateTaskComment(
  boardId: number,
  taskId: number,
  commentId: number,
  rawText: string,
): Promise<CommentActionResult> {
  const session = await requireUser();
  const userId = session.userId;

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed || userId === DELETED_USER_ID) {
    return reject("no_access", NO_ACCESS);
  }
  if (!isEntityId(taskId) || !isEntityId(commentId)) {
    return reject("no_access", NO_ACCESS);
  }

  const place = await commentPlace(commentId);
  if (
    !place ||
    place.task !== taskId ||
    place.board !== boardId ||
    place.author !== userId
  ) {
    return reject("no_access", NO_ACCESS);
  }

  const text = trimmedText(rawText);
  if (!text) {
    return reject("blank_text", BLANK_COMMENT);
  }

  const updated = await db
    .update(comment)
    .set({ text, updated_at: new Date() })
    .where(
      and(
        eq(comment.id, commentId),
        eq(comment.task, taskId),
        eq(comment.author, userId),
      ),
    )
    .returning({ id: comment.id });
  if (updated.length === 0) {
    return reject("no_access", NO_ACCESS);
  }

  revalidatePath("/", "layout");
}

export async function deleteTaskComment(
  boardId: number,
  taskId: number,
  commentId: number,
): Promise<CommentActionResult> {
  const session = await requireUser();
  const userId = session.userId;

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed || userId === DELETED_USER_ID) {
    return reject("no_access", NO_ACCESS);
  }
  if (!isEntityId(taskId) || !isEntityId(commentId)) {
    return reject("no_access", NO_ACCESS);
  }

  const place = await commentPlace(commentId);
  if (
    !place ||
    place.task !== taskId ||
    place.board !== boardId ||
    place.author !== userId
  ) {
    return reject("no_access", NO_ACCESS);
  }

  const deleted = await db
    .delete(comment)
    .where(
      and(
        eq(comment.id, commentId),
        eq(comment.task, taskId),
        eq(comment.author, userId),
      ),
    )
    .returning({ id: comment.id });
  if (deleted.length === 0) {
    return reject("no_access", NO_ACCESS);
  }

  revalidatePath("/", "layout");
}
