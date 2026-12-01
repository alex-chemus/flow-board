import "server-only";

import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { DELETED_USER_ID, board, board_x_user, comment, state, tag, task, task_x_tag, user } from "@/db/schema";

export type BoardMember = {
  userId: number;
  username: string;
};

export type OwnedBoard = {
  id: number;
  title: string | null;
  members: BoardMember[];
};

export type SharedBoard = {
  id: number;
  title: string | null;
};

export type VisibleBoards = {
  owned: OwnedBoard[];
  shared: SharedBoard[];
};

const boardOrder = [
  sql`${board.created_at} desc nulls last`,
  desc(board.id),
];

export async function boardAccessCheck(userId: number, boardId: number): Promise<boolean> {

  const boards = await db
    .select({ author: board.author })
    .from(board)
    .where(eq(board.id, boardId))
    .limit(1);

  const found = boards[0];
  if (!found) {
    return false;
  }

  if (found.author === userId) {
    return true;
  }

  const memberships = await db
    .select({ userId: board_x_user.user_id })
    .from(board_x_user)
    .where(and(eq(board_x_user.user_id, userId), eq(board_x_user.board, boardId)))
    .limit(1);

  const allowed = memberships.length > 0;
  if (!allowed) {
    return false;
  }

  return true;
}

export type AccessibleBoard = {
  id: number;
  title: string | null;
};

export async function readAccessibleBoard(
  userId: number,
  boardId: number,
): Promise<AccessibleBoard | null> {

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    return null;
  }

  const rows = await db
    .select({ id: board.id, title: board.title })
    .from(board)
    .where(eq(board.id, boardId))
    .limit(1);

  const row = rows[0];
  if (!row) {
    return null;
  }

  return row;
}

export async function listVisibleBoards(userId: number): Promise<VisibleBoards> {

  const ownedRows = await db
    .select({
      id: board.id,
      title: board.title,
    })
    .from(board)
    .where(eq(board.author, userId))
    .orderBy(...boardOrder);

  const ownedIds = ownedRows.map((row) => row.id);
  const memberRows =
    ownedIds.length === 0
      ? []
      : await db
          .select({
            boardId: board_x_user.board,
            userId: user.id,
            username: user.username,
          })
          .from(board_x_user)
          .innerJoin(user, eq(user.id, board_x_user.user_id))
          .where(inArray(board_x_user.board, ownedIds))
          .orderBy(user.username);

  const membersByBoard = new Map<number, BoardMember[]>();
  for (const member of memberRows) {
    const list = membersByBoard.get(member.boardId) ?? [];
    list.push({ userId: member.userId, username: member.username });
    membersByBoard.set(member.boardId, list);
  }

  const sharedRows = await db
    .select({
      id: board.id,
      title: board.title,
    })
    .from(board)
    .innerJoin(board_x_user, eq(board_x_user.board, board.id))
    .where(and(eq(board_x_user.user_id, userId), ne(board.author, userId)))
    .orderBy(...boardOrder);

  const visible = {
    owned: ownedRows.map((row) => ({
      id: row.id,
      title: row.title,
      members: membersByBoard.get(row.id) ?? [],
    })),
    shared: sharedRows.map((row) => ({
      id: row.id,
      title: row.title,
    })),
  };

  return visible;
}

export type BoardStateColumn = {
  id: number;
  title: string;
  value: number;
};

export type BoardStates = {
  isAuthor: boolean;
  states: BoardStateColumn[];
};

export async function readBoardStates(
  userId: number,
  boardId: number,
): Promise<BoardStates | null> {

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    return null;
  }

  const boards = await db
    .select({ author: board.author })
    .from(board)
    .where(eq(board.id, boardId))
    .limit(1);
  const found = boards[0];
  if (!found) {
    return null;
  }

  const states = await db
    .select({ id: state.id, title: state.title, value: state.value })
    .from(state)
    .where(eq(state.board, boardId))
    .orderBy(asc(state.value));

  return {
    isAuthor: found.author === userId && userId !== DELETED_USER_ID,
    states,
  };
}

export type BoardTag = {
  id: number;
  title: string;
  color: string;
};

export type BoardTaskCard = {
  id: number;
  title: string;
  assigneeId: number | null;
  assigneeUsername: string | null;
  tags: BoardTag[];
};

export type BoardColumnWithTasks = {
  id: number;
  title: string;
  value: number;
  tasks: BoardTaskCard[];
};

export type BoardWithTasks = {
  isAuthor: boolean;
  states: BoardColumnWithTasks[];
};

export type TaskDetail = {
  id: number;
  title: string;
  description: string | null;
  stateId: number;
  authorId: number;
  assigneeId: number | null;
  assigneeUsername: string | null;
  canDelete: boolean;
  tags: BoardTag[];
};

export type AssigneeChoices = {
  options: BoardMember[];
  defaultAssigneeId: number | null;
};

export async function readBoardWithTasks(
  userId: number,
  boardId: number,
): Promise<BoardWithTasks | null> {

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    return null;
  }

  const boards = await db
    .select({ author: board.author })
    .from(board)
    .where(eq(board.id, boardId))
    .limit(1);
  const found = boards[0];
  if (!found) {
    return null;
  }

  const states = await db
    .select({ id: state.id, title: state.title, value: state.value })
    .from(state)
    .where(eq(state.board, boardId))
    .orderBy(asc(state.value));

  const taskRows = await db
    .select({
      id: task.id,
      title: task.title,
      stateId: task.state,
      priority: task.priority,
      assigneeId: task.assignee,
      assigneeUsername: user.username,
    })
    .from(task)
    .leftJoin(user, eq(user.id, task.assignee))
    .where(eq(task.board, boardId))
    .orderBy(asc(task.priority), asc(task.id));

  const tagRows = await db
    .select({ taskId: task_x_tag.task, id: tag.id, title: tag.title, color: tag.color })
    .from(task_x_tag)
    .innerJoin(tag, eq(tag.id, task_x_tag.tag))
    .innerJoin(task, eq(task.id, task_x_tag.task))
    .where(and(eq(task.board, boardId), eq(tag.board, boardId)))
    .orderBy(asc(tag.id));

  const tagsByTask = new Map<number, BoardTag[]>();
  for (const row of tagRows) {
    const list = tagsByTask.get(row.taskId) ?? [];
    list.push({ id: row.id, title: row.title, color: row.color });
    tagsByTask.set(row.taskId, list);
  }

  const tasksByState = new Map<number, BoardTaskCard[]>();
  for (const row of taskRows) {
    const list = tasksByState.get(row.stateId) ?? [];
    list.push({
      id: row.id,
      title: row.title,
      assigneeId: row.assigneeId,
      assigneeUsername: row.assigneeUsername,
      tags: tagsByTask.get(row.id) ?? [],
    });
    tasksByState.set(row.stateId, list);
  }

  return {
    isAuthor: found.author === userId && userId !== DELETED_USER_ID,
    states: states.map((column) => ({
      ...column,
      tasks: tasksByState.get(column.id) ?? [],
    })),
  };
}

export async function readTask(
  userId: number,
  boardId: number,
  taskId: number,
): Promise<TaskDetail | null> {

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    return null;
  }

  const rows = await db
    .select({
      id: task.id,
      title: task.title,
      description: task.description,
      stateId: task.state,
      authorId: task.author,
      assigneeId: task.assignee,
      assigneeUsername: user.username,
      boardId: task.board,
    })
    .from(task)
    .leftJoin(user, eq(user.id, task.assignee))
    .where(eq(task.id, taskId))
    .limit(1);
  const row = rows[0];
  if (!row || row.boardId !== boardId) {
    return null;
  }

  const tagRows = await db
    .select({ id: tag.id, title: tag.title, color: tag.color })
    .from(task_x_tag)
    .innerJoin(tag, eq(tag.id, task_x_tag.tag))
    .where(and(eq(task_x_tag.task, taskId), eq(tag.board, boardId)))
    .orderBy(asc(tag.id));

  const canDelete =
    userId !== DELETED_USER_ID && (userId === row.authorId || userId === row.assigneeId);
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    stateId: row.stateId,
    authorId: row.authorId,
    assigneeId: row.assigneeId,
    assigneeUsername: row.assigneeUsername,
    canDelete,
    tags: tagRows.map((item) => ({ id: item.id, title: item.title, color: item.color })),
  };
}

export type TaskComment = {
  id: number;
  text: string;
  authorId: number;
  authorUsername: string;
  canModify: boolean;
};

export async function readTaskComments(
  userId: number,
  boardId: number,
  taskId: number,
): Promise<TaskComment[] | null> {

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    return null;
  }

  const taskRows = await db
    .select({ boardId: task.board })
    .from(task)
    .where(eq(task.id, taskId))
    .limit(1);
  const found = taskRows[0];
  if (!found || found.boardId !== boardId) {
    return null;
  }

  const rows = await db
    .select({
      id: comment.id,
      text: comment.text,
      authorId: comment.author,
      authorUsername: user.username,
    })
    .from(comment)
    .innerJoin(user, eq(user.id, comment.author))
    .where(eq(comment.task, taskId))
    .orderBy(desc(comment.created_at), desc(comment.id));

  return rows.map((row) => ({
    id: row.id,
    text: row.text,
    authorId: row.authorId,
    authorUsername: row.authorUsername,
    canModify: userId !== DELETED_USER_ID && userId === row.authorId,
  }));
}

export async function readAssigneeOptions(
  userId: number,
  boardId: number,
  currentAssigneeId: number | null,
): Promise<AssigneeChoices | null> {

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    return null;
  }

  const boards = await db
    .select({ author: board.author })
    .from(board)
    .where(eq(board.id, boardId))
    .limit(1);
  const found = boards[0];
  if (!found) {
    return null;
  }

  const options: BoardMember[] = [];
  if (found.author !== DELETED_USER_ID) {
    const authors = await db
      .select({ username: user.username })
      .from(user)
      .where(eq(user.id, found.author))
      .limit(1);
    const authorName = authors[0]?.username;
    if (authorName) {
      options.push({ userId: found.author, username: authorName });
    }
  }

  const members = await db
    .select({ userId: user.id, username: user.username })
    .from(board_x_user)
    .innerJoin(user, eq(user.id, board_x_user.user_id))
    .where(
      and(
        eq(board_x_user.board, boardId),
        ne(board_x_user.user_id, found.author),
        ne(board_x_user.user_id, DELETED_USER_ID),
      ),
    )
    .orderBy(asc(user.username));
  options.push(...members);

  if (
    currentAssigneeId === DELETED_USER_ID &&
    !options.some((option) => option.userId === DELETED_USER_ID)
  ) {
    const sentinels = await db
      .select({ username: user.username })
      .from(user)
      .where(eq(user.id, DELETED_USER_ID))
      .limit(1);
    const sentinelName = sentinels[0]?.username;
    if (sentinelName) {
      options.push({ userId: DELETED_USER_ID, username: sentinelName });
    }
  }

  return {
    options,
    defaultAssigneeId: found.author === DELETED_USER_ID ? null : found.author,
  };
}

export async function readBoardTags(userId: number, boardId: number): Promise<BoardTag[] | null> {

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    return null;
  }

  const tags = await db
    .select({ id: tag.id, title: tag.title, color: tag.color })
    .from(tag)
    .where(eq(tag.board, boardId))
    .orderBy(asc(tag.id));

  return tags;
}
