"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { DELETED_USER_ID, board, board_x_user, state, tag, task, task_x_tag } from "@/db/schema";
import { requireUser } from "@/lib/dal";
import { boardAccessCheck } from "@/lib/board-access";
import { ACTION_FAILED_MESSAGE } from "@/lib/action-error";
import { BLANK_TITLE, DUPLICATE_TAG, NO_ACCESS } from "@/lib/constants/messages";
import type { ActionError } from "@/lib/interfaces/action-error";
import { POSTGRES_INTEGER_MAX } from "@/lib/constants/postgres";
import { log } from "@/lib/utils";
import { isTagColor, type TagDraft } from "@/lib/tags";

export type TaskActionReason = "no_access" | "blank_title" | "stale" | "duplicate_tag";

export type TaskActionResult = ActionError<TaskActionReason> | undefined;

export type TaskColumnOrder = {
  stateId: number;
  taskIds: number[];
};

function isId(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= POSTGRES_INTEGER_MAX;
}

function isEntityId(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= POSTGRES_INTEGER_MAX;
}

function reject(
  anchorId: string,
  userId: number,
  boardId: number,
  reason: TaskActionReason,
  error: string,
): TaskActionResult {
  log("DECISION", anchorId, { userId, boardId, reason, result: "rejected" });
  log("ERROR", anchorId, { userId, boardId, reason });
  log("EXIT", anchorId, { userId, boardId, reason, result: "rejected" });
  return { error, reason };
}

function trimmedText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function sameIdSet(current: number[], submitted: number[]): boolean {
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

async function assigneeAllowed(
  tx: Pick<typeof db, "select">,
  boardId: number,
  assigneeId: number | null,
  currentAssigneeId: number | null | undefined,
): Promise<boolean> {
  if (assigneeId == null) {
    return true;
  }
  if (!isId(assigneeId)) {
    return false;
  }
  if (assigneeId === DELETED_USER_ID) {
    return currentAssigneeId === DELETED_USER_ID;
  }

  const authors = await tx
    .select({ author: board.author })
    .from(board)
    .where(eq(board.id, boardId))
    .limit(1);
  if (authors[0]?.author === assigneeId) {
    return true;
  }

  const members = await tx
    .select({ userId: board_x_user.user_id })
    .from(board_x_user)
    .where(and(eq(board_x_user.board, boardId), eq(board_x_user.user_id, assigneeId)))
    .limit(1);
  return members.length > 0;
}

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

type TagPlan = {
  linkIds: number[];
  toInsert: { title: string; color: string }[];
  colorUpdates: { id: number; color: string }[];
};

function parseTagDraft(value: unknown): TagDraft | null {
  if (value == null || typeof value !== "object") {
    return null;
  }
  const draft = value as Partial<TagDraft>;
  if (!Array.isArray(draft.selectedIds) || !Array.isArray(draft.newTags) || !Array.isArray(draft.colorUpdates)) {
    return null;
  }
  if (!draft.selectedIds.every((id) => isEntityId(id))) {
    return null;
  }
  if (
    !draft.newTags.every(
      (item) => item != null && typeof item.title === "string" && isTagColor(item.color),
    )
  ) {
    return null;
  }
  if (
    !draft.colorUpdates.every(
      (item) => item != null && isEntityId(item.id) && isTagColor(item.color),
    )
  ) {
    return null;
  }
  return {
    selectedIds: draft.selectedIds,
    newTags: draft.newTags.map((item) => ({ title: trimmedText(item.title), color: item.color })),
    colorUpdates: draft.colorUpdates.map((item) => ({ id: item.id, color: item.color })),
  };
}

// Reads only. Returns null when the draft names a tag that is not on this board.
async function planTagDraft(
  tx: Pick<typeof db, "select">,
  boardId: number,
  draft: TagDraft,
): Promise<TagPlan | null> {
  const catalog = await tx.select({ id: tag.id, title: tag.title }).from(tag).where(eq(tag.board, boardId));
  const knownIds = new Set(catalog.map((row) => row.id));
  if (!draft.selectedIds.every((id) => knownIds.has(id))) {
    return null;
  }
  if (!draft.colorUpdates.every((item) => knownIds.has(item.id))) {
    return null;
  }

  const idByTitle = new Map(catalog.map((row) => [row.title, row.id]));
  const linkIds = new Set(draft.selectedIds);
  const toInsert: { title: string; color: string }[] = [];
  for (const item of draft.newTags) {
    if (!item.title) {
      continue;
    }
    const existing = idByTitle.get(item.title);
    if (existing != null) {
      linkIds.add(existing);
      continue;
    }
    if (toInsert.some((pending) => pending.title === item.title)) {
      continue;
    }
    toInsert.push({ title: item.title, color: item.color });
  }
  return { linkIds: [...linkIds], toInsert, colorUpdates: draft.colorUpdates };
}

// Writes the planned tag changes and replaces this task's links, inside the caller's transaction.
async function writeTagDraft(tx: DbTx, boardId: number, taskId: number, plan: TagPlan): Promise<void> {
  for (const update of plan.colorUpdates) {
    await tx
      .update(tag)
      .set({ color: update.color })
      .where(and(eq(tag.id, update.id), eq(tag.board, boardId)));
  }

  let insertedIds: number[] = [];
  if (plan.toInsert.length > 0) {
    const inserted = await tx
      .insert(tag)
      .values(plan.toInsert.map((item) => ({ title: item.title, color: item.color, board: boardId })))
      .returning({ id: tag.id });
    insertedIds = inserted.map((row) => row.id);
  }

  await tx.delete(task_x_tag).where(eq(task_x_tag.task, taskId));
  const links = [...plan.linkIds, ...insertedIds];
  if (links.length > 0) {
    await tx.insert(task_x_tag).values(links.map((id) => ({ task: taskId, tag: id })));
  }
  log("DECISION", "writeTagDraft", {
    boardId,
    taskId,
    linked: links.length,
    created: insertedIds.length,
    recolored: plan.colorUpdates.length,
  });
}

function isTagTitleConflict(error: unknown): boolean {
  if (error == null || typeof error !== "object") {
    return false;
  }
  const detail = error as { code?: unknown; constraint?: unknown; cause?: unknown };
  if (detail.code === "23505" && detail.constraint === "tag_board_title") {
    return true;
  }
  return isTagTitleConflict(detail.cause);
}

// [ANCHOR:createTask]
/**
 * CONTRACT: createTask
 * PURPOSE: Add one task to a column the caller may use.
 * PRECONDITIONS: The caller is authenticated. boardId, the state id, the title, the
 *          description, the assignee, and the tag draft are untrusted.
 * POSTCONDITIONS: Calls boardAccessCheck first. Returns «Нет доступа» when that check is
 *          false, when the caller is DELETED_USER_ID, or when the state is not on that
 *          board. Returns «Введите название» and writes nothing when the trimmed title is
 *          empty. Accepts an assignee of null, the board author when that author is not
 *          DELETED_USER_ID, or a current member. Rejects DELETED_USER_ID and anyone else
 *          with «Нет доступа» and writes nothing. Otherwise, in one transaction that locks
 *          the board row, inserts one task with priority equal to the max priority in that
 *          state plus 1, or 1 when the state has no tasks, author equal to the caller, and
 *          description null when the trimmed description is empty. The task is then last in
 *          that column. The tag draft is then applied in the same transaction, after the
 *          task insert. A draft that is malformed or names a tag not on that board returns
 *          «Нет доступа» and writes nothing, including no task. A new title that matches a
 *          tag on that board links that tag and does not create or recolor it. A new title
 *          that the tag_board_title unique index rejects returns «Такой тег уже есть» and
 *          writes nothing. Otherwise the task is linked to the selected and created tags.
 * INVARIANTS: Membership is enough, together with authorship of the board. The write does
 *          not update other tasks. priority stays unique on (board, state). The tag draft
 *          is written only together with the task insert.
 * SIDE_EFFECTS: One insert, the tag writes, or no writes. Revalidates only after commit.
 * FORBIDDEN_CHANGES: Do not weaken boardAccessCheck. Do not set author to anyone but the
 *          caller. Do not accept the sentinel as a new assignee. Do not write tags outside
 *          this transaction.
 */
export async function createTask(
  boardId: number,
  stateId: number,
  rawTitle: string,
  rawDescription: string,
  assigneeId: number | null,
  tags: TagDraft,
): Promise<TaskActionResult> {
  const session = await requireUser();
  const userId = session.userId;
  log("ENTRY", "createTask", { userId, boardId, stateId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed || userId === DELETED_USER_ID) {
    return reject("createTask", userId, boardId, "no_access", NO_ACCESS);
  }

  const title = trimmedText(rawTitle);
  if (!title) {
    return reject("createTask", userId, boardId, "blank_title", BLANK_TITLE);
  }
  if (assigneeId != null && !isId(assigneeId)) {
    return reject("createTask", userId, boardId, "no_access", NO_ACCESS);
  }
  if (!isEntityId(stateId)) {
    return reject("createTask", userId, boardId, "no_access", NO_ACCESS);
  }
  const tagDraft = parseTagDraft(tags);
  if (!tagDraft) {
    return reject("createTask", userId, boardId, "no_access", NO_ACCESS);
  }

  const description = trimmedText(rawDescription);
  let outcome: { kind: "no_access" } | { kind: "created"; taskId: number };
  try {
    outcome = await db.transaction(async (tx) => {
      await tx.execute(sql`select ${board.id} from ${board} where ${board.id} = ${boardId} for update`);

      const states = await tx
        .select({ id: state.id })
        .from(state)
        .where(and(eq(state.id, stateId), eq(state.board, boardId)))
        .limit(1);
      if (!states[0]) {
        return { kind: "no_access" };
      }

      const accepted = await assigneeAllowed(tx, boardId, assigneeId, undefined);
      if (!accepted) {
        return { kind: "no_access" };
      }

      const plan = await planTagDraft(tx, boardId, tagDraft);
      if (!plan) {
        return { kind: "no_access" };
      }

      const maxRows = await tx
        .select({ maxPriority: sql<number | null>`max(${task.priority})` })
        .from(task)
        .where(and(eq(task.board, boardId), eq(task.state, stateId)));
      const rawMax = maxRows[0]?.maxPriority;
      const highest = rawMax == null ? 0 : Number(rawMax);
      if (!Number.isInteger(highest) || highest >= POSTGRES_INTEGER_MAX) {
        throw new Error("task_priority_overflow");
      }

      const inserted = await tx
        .insert(task)
        .values({
          title,
          description: description.length > 0 ? description : null,
          priority: highest + 1,
          board: boardId,
          state: stateId,
          author: userId,
          assignee: assigneeId,
        })
        .returning({ id: task.id });
      const taskId = inserted[0]?.id;
      if (taskId == null) {
        throw new Error("task_insert_missing");
      }
      await writeTagDraft(tx, boardId, taskId, plan);
      return { kind: "created", taskId };
    });
  } catch (error) {
    if (isTagTitleConflict(error)) {
      return reject("createTask", userId, boardId, "duplicate_tag", DUPLICATE_TAG);
    }
    log("ERROR", "createTask", { userId, boardId, stateId, reason: "insert_failed" });
    throw error;
  }

  if (outcome.kind === "no_access") {
    return reject("createTask", userId, boardId, "no_access", NO_ACCESS);
  }

  revalidatePath("/", "layout");
  log("DECISION", "createTask", { userId, boardId, stateId, taskId: outcome.taskId, reason: "created" });
  log("EXIT", "createTask", { userId, boardId, stateId, taskId: outcome.taskId, reason: "created", result: "success" });
}
// [/ANCHOR:createTask]

// [ANCHOR:updateTask]
/**
 * CONTRACT: updateTask
 * PURPOSE: Change the title, description, assignee, and tags of one task the caller may edit.
 * PRECONDITIONS: The caller is authenticated. The fields and the tag draft are untrusted.
 *          The task may belong to another board.
 * POSTCONDITIONS: Calls boardAccessCheck first. Returns «Нет доступа» and writes nothing
 *          when that check is false, when the caller is DELETED_USER_ID, or when the task
 *          is not on that board. Returns «Введите название» and writes nothing when the
 *          trimmed title is empty. Accepts null, the board author when that author is not
 *          the sentinel, or a current member. Accepts DELETED_USER_ID only when the task's
 *          current assignee is already DELETED_USER_ID. Does not change state, priority, or
 *          author. Applies the tag draft in the same transaction as the update, with the
 *          rules of createTask. A rejected draft updates nothing and writes no tag. Sets
 *          updated_at. On success the caller is sent back to the view by the client.
 * INVARIANTS: A save cannot move the task. A save cannot newly assign the sentinel. A
 *          color change is stored for every task on the board that uses that tag, including
 *          a task this save unlinks.
 * SIDE_EFFECTS: One update of those fields, the tag writes, or no writes.
 * FORBIDDEN_CHANGES: Do not change column or priority here. Do not weaken boardAccessCheck.
 *          Do not write tags outside this transaction.
 */
export async function updateTask(
  boardId: number,
  taskId: number,
  rawTitle: string,
  rawDescription: string,
  assigneeId: number | null,
  tags: TagDraft,
): Promise<TaskActionResult> {
  const session = await requireUser();
  const userId = session.userId;
  log("ENTRY", "updateTask", { userId, boardId, taskId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed || userId === DELETED_USER_ID) {
    return reject("updateTask", userId, boardId, "no_access", NO_ACCESS);
  }

  const title = trimmedText(rawTitle);
  if (!title) {
    return reject("updateTask", userId, boardId, "blank_title", BLANK_TITLE);
  }
  if (!isEntityId(taskId) || (assigneeId != null && !isId(assigneeId))) {
    return reject("updateTask", userId, boardId, "no_access", NO_ACCESS);
  }
  const tagDraft = parseTagDraft(tags);
  if (!tagDraft) {
    return reject("updateTask", userId, boardId, "no_access", NO_ACCESS);
  }

  const description = trimmedText(rawDescription);
  let outcome: { kind: "no_access" } | { kind: "updated" };
  try {
    outcome = await db.transaction(async (tx) => {
      await tx.execute(sql`select ${board.id} from ${board} where ${board.id} = ${boardId} for update`);

      const rows = await tx
        .select({ id: task.id, assignee: task.assignee })
        .from(task)
        .where(and(eq(task.id, taskId), eq(task.board, boardId)))
        .limit(1);
      const current = rows[0];
      if (!current) {
        return { kind: "no_access" };
      }

      const accepted = await assigneeAllowed(tx, boardId, assigneeId, current.assignee);
      if (!accepted) {
        return { kind: "no_access" };
      }

      const plan = await planTagDraft(tx, boardId, tagDraft);
      if (!plan) {
        return { kind: "no_access" };
      }

      await tx
        .update(task)
        .set({
          title,
          description: description.length > 0 ? description : null,
          assignee: assigneeId,
          updated_at: new Date(),
        })
        .where(and(eq(task.id, taskId), eq(task.board, boardId)));
      await writeTagDraft(tx, boardId, taskId, plan);
      return { kind: "updated" };
    });
  } catch (error) {
    if (isTagTitleConflict(error)) {
      return reject("updateTask", userId, boardId, "duplicate_tag", DUPLICATE_TAG);
    }
    log("ERROR", "updateTask", { userId, boardId, taskId, reason: "update_failed" });
    throw error;
  }

  if (outcome.kind === "no_access") {
    return reject("updateTask", userId, boardId, "no_access", NO_ACCESS);
  }

  revalidatePath("/", "layout");
  log("DECISION", "updateTask", { userId, boardId, taskId, reason: "updated" });
  log("EXIT", "updateTask", { userId, boardId, taskId, reason: "updated", result: "success" });
}
// [/ANCHOR:updateTask]

// [ANCHOR:deleteTask]
/**
 * CONTRACT: deleteTask
 * PURPOSE: Delete one task when the caller authored it or is assigned to it.
 * PRECONDITIONS: The caller is authenticated. The task may belong to another board.
 * POSTCONDITIONS: Calls boardAccessCheck first. Returns «Нет доступа» and writes nothing
 *          when that check is false, when the caller is DELETED_USER_ID, when the task is
 *          not on that board, or when the caller is neither task.author nor task.assignee.
 *          Otherwise deletes that task row.
 * INVARIANTS: Board authorship alone is not enough. Comments and task_x_tag rows disappear
 *          only through the existing on delete cascade. This action does not delete them
 *          by hand.
 * SIDE_EFFECTS: One task delete, or no writes.
 * FORBIDDEN_CHANGES: Do not let a board author delete a task they did not create and are
 *          not assigned. Do not weaken boardAccessCheck.
 */
export async function deleteTask(boardId: number, taskId: number): Promise<TaskActionResult> {
  const session = await requireUser();
  const userId = session.userId;
  log("ENTRY", "deleteTask", { userId, boardId, taskId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed || userId === DELETED_USER_ID) {
    return reject("deleteTask", userId, boardId, "no_access", NO_ACCESS);
  }
  if (!isEntityId(taskId)) {
    return reject("deleteTask", userId, boardId, "no_access", NO_ACCESS);
  }

  let outcome: { kind: "no_access" } | { kind: "deleted" };
  try {
    outcome = await db.transaction(async (tx) => {
      await tx.execute(sql`select ${board.id} from ${board} where ${board.id} = ${boardId} for update`);

      const rows = await tx
        .select({ author: task.author, assignee: task.assignee })
        .from(task)
        .where(and(eq(task.id, taskId), eq(task.board, boardId)))
        .limit(1);
      const current = rows[0];
      if (!current || (userId !== current.author && userId !== current.assignee)) {
        return { kind: "no_access" };
      }

      await tx.delete(task).where(and(eq(task.id, taskId), eq(task.board, boardId)));
      return { kind: "deleted" };
    });
  } catch (error) {
    log("ERROR", "deleteTask", { userId, boardId, taskId, reason: "delete_failed" });
    throw error;
  }

  if (outcome.kind === "no_access") {
    return reject("deleteTask", userId, boardId, "no_access", NO_ACCESS);
  }

  revalidatePath("/", "layout");
  log("DECISION", "deleteTask", { userId, boardId, taskId, reason: "deleted" });
  log("EXIT", "deleteTask", { userId, boardId, taskId, reason: "deleted", result: "success" });
}
// [/ANCHOR:deleteTask]

// [ANCHOR:moveTasks]
/**
 * CONTRACT: moveTasks
 * PURPOSE: Store a new column and order for tasks the caller may move.
 * PRECONDITIONS: The caller is authenticated. The submitted orders are untrusted.
 * POSTCONDITIONS: Calls boardAccessCheck first. Returns «Нет доступа» and writes nothing
 *          when that check is false or the caller is DELETED_USER_ID. Returns «Не удалось
 *          выполнить действие. Попробуйте ещё раз.» and writes nothing when a submitted
 *          state is not on that board or the submitted ids are not exactly the tasks
 *          currently in those states. Otherwise, in one transaction that locks the board
 *          row, the first statement sets priority to -id for the tasks in the affected
 *          states, and the second sets state and priority to 1..n in the submitted order.
 * INVARIANTS: A direct assignment is not used. priority_constraint is checked at the end of
 *          each statement, so the negate and the assignment are two statements in the same
 *          transaction. One statement cannot update the same row twice, so the negate CTE
 *          would keep the negative priorities. Tasks outside the affected states are not
 *          updated.
 * SIDE_EFFECTS: Those two updates, or no writes. Revalidates only after commit.
 * FORBIDDEN_CHANGES: Do not update priority outside this transaction. Do not assign the new
 *          priorities in the same statement that negates them. Do not weaken boardAccessCheck.
 */
export async function moveTasks(
  boardId: number,
  orders: TaskColumnOrder[],
): Promise<TaskActionResult> {
  const session = await requireUser();
  const userId = session.userId;
  log("ENTRY", "moveTasks", { userId, boardId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed || userId === DELETED_USER_ID) {
    return reject("moveTasks", userId, boardId, "no_access", NO_ACCESS);
  }

  const submitted = Array.isArray(orders) ? orders : [];
  if (
    !Array.isArray(orders) ||
    !submitted.every(
      (column) =>
        column != null &&
        isEntityId(column.stateId) &&
        Array.isArray(column.taskIds) &&
        column.taskIds.every((id) => isEntityId(id)),
    )
  ) {
    return reject("moveTasks", userId, boardId, "stale", ACTION_FAILED_MESSAGE);
  }

  const stateIds = submitted.map((column) => column.stateId);
  const flatIds = submitted.flatMap((column) => column.taskIds);
  if (new Set(stateIds).size !== stateIds.length || new Set(flatIds).size !== flatIds.length) {
    return reject("moveTasks", userId, boardId, "stale", ACTION_FAILED_MESSAGE);
  }

  let outcome: { kind: "stale" } | { kind: "moved" };
  try {
    outcome = await db.transaction(async (tx) => {
      await tx.execute(sql`select ${board.id} from ${board} where ${board.id} = ${boardId} for update`);

      if (stateIds.length === 0) {
        return { kind: "moved" };
      }

      const states = await tx
        .select({ id: state.id })
        .from(state)
        .where(and(eq(state.board, boardId), inArray(state.id, stateIds)));
      if (!sameIdSet(states.map((row) => row.id), stateIds)) {
        return { kind: "stale" };
      }

      const rows = await tx
        .select({ id: task.id })
        .from(task)
        .where(and(eq(task.board, boardId), inArray(task.state, stateIds)));
      if (!sameIdSet(rows.map((row) => row.id), flatIds)) {
        return { kind: "stale" };
      }

      if (flatIds.length === 0) {
        return { kind: "moved" };
      }

      const values = sql.join(
        submitted.flatMap((column) =>
          column.taskIds.map(
            (id, index) => sql`(${id}::integer, ${column.stateId}::integer, ${index + 1}::integer)`,
          ),
        ),
        sql`, `,
      );
      const stateList = sql.join(
        stateIds.map((id) => sql`${id}`),
        sql`, `,
      );
      await tx.execute(sql`
        update ${task}
        set "priority" = -"id"
        where ${task.board} = ${boardId}
          and ${task.state} in (${stateList})
      `);
      await tx.execute(sql`
        update ${task} as t
        set "state" = v.new_state, "priority" = v.new_priority
        from (values ${values}) as v(id, new_state, new_priority)
        where t.id = v.id
          and t.board = ${boardId}
      `);
      return { kind: "moved" };
    });
  } catch (error) {
    log("ERROR", "moveTasks", { userId, boardId, reason: "update_failed" });
    throw error;
  }

  if (outcome.kind === "stale") {
    return reject("moveTasks", userId, boardId, "stale", ACTION_FAILED_MESSAGE);
  }

  revalidatePath("/", "layout");
  log("DECISION", "moveTasks", { userId, boardId, reason: "moved" });
  log("EXIT", "moveTasks", { userId, boardId, reason: "moved", result: "success" });
}
// [/ANCHOR:moveTasks]
