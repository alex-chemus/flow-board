import "server-only";

import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { DELETED_USER_ID, board, board_x_user, comment, state, tag, task, task_x_tag, user } from "@/db/schema";
import { log } from "@/lib/utils";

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

// [ANCHOR:boardAccessCheck]
/**
 * CONTRACT: boardAccessCheck
 * PURPOSE: Determine whether a user may read or write a given board.
 * PRECONDITIONS: userId and boardId are numbers. The board may or may not exist.
 * POSTCONDITIONS: Returns true iff that user is board.author or has a board_x_user row
 *          for that board. A missing board returns false.
 * INVARIANTS: Never grants access from anything other than authorship or board_x_user
 *          membership.
 * SIDE_EFFECTS: None.
 * FORBIDDEN_CHANGES: Do not weaken this to any authenticated user or add an admin bypass
 *          without a semantic-graph decision.
 */
export async function boardAccessCheck(userId: number, boardId: number): Promise<boolean> {
  log("ENTRY", "boardAccessCheck", { userId, boardId });

  const boards = await db
    .select({ author: board.author })
    .from(board)
    .where(eq(board.id, boardId))
    .limit(1);

  const found = boards[0];
  if (!found) {
    log("DECISION", "boardAccessCheck", { userId, boardId, reason: "missing_board" });
    log("ERROR", "boardAccessCheck", { userId, boardId });
    log("EXIT", "boardAccessCheck", { userId, boardId, result: false });
    return false;
  }

  if (found.author === userId) {
    log("DECISION", "boardAccessCheck", { userId, boardId, reason: "author" });
    log("EXIT", "boardAccessCheck", { userId, boardId, result: true });
    return true;
  }

  const memberships = await db
    .select({ userId: board_x_user.user_id })
    .from(board_x_user)
    .where(and(eq(board_x_user.user_id, userId), eq(board_x_user.board, boardId)))
    .limit(1);

  const allowed = memberships.length > 0;
  if (!allowed) {
    log("DECISION", "boardAccessCheck", { userId, boardId, reason: "not_a_member" });
    log("ERROR", "boardAccessCheck", { userId, boardId });
    log("EXIT", "boardAccessCheck", { userId, boardId, result: false });
    return false;
  }

  log("DECISION", "boardAccessCheck", { userId, boardId, reason: "member" });
  log("EXIT", "boardAccessCheck", { userId, boardId, result: true });
  return true;
}
// [/ANCHOR:boardAccessCheck]

export type AccessibleBoard = {
  id: number;
  title: string | null;
};

// [ANCHOR:readAccessibleBoard]
/**
 * CONTRACT: readAccessibleBoard
 * PURPOSE: Return the id and title of a board the caller may see.
 * PRECONDITIONS: userId and boardId are numbers. The caller is authenticated. The board
 *          may or may not exist.
 * POSTCONDITIONS: Calls boardAccessCheck first. Returns { id, title } only when that
 *          check is true and the row is still present. Otherwise returns null and does
 *          not return a title.
 * INVARIANTS: Never returns a title when boardAccessCheck is false. Never grants access
 *          itself.
 * SIDE_EFFECTS: None.
 * FORBIDDEN_CHANGES: Do not read the title before the access check. Do not weaken
 *          boardAccessCheck.
 */
export async function readAccessibleBoard(
  userId: number,
  boardId: number,
): Promise<AccessibleBoard | null> {
  log("ENTRY", "readAccessibleBoard", { userId, boardId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    log("DECISION", "readAccessibleBoard", { userId, boardId, reason: "denied" });
    log("EXIT", "readAccessibleBoard", { userId, boardId, reason: "denied" });
    return null;
  }

  const rows = await db
    .select({ id: board.id, title: board.title })
    .from(board)
    .where(eq(board.id, boardId))
    .limit(1);

  const row = rows[0];
  if (!row) {
    log("DECISION", "readAccessibleBoard", {
      userId,
      boardId,
      reason: "missing_after_check",
    });
    log("EXIT", "readAccessibleBoard", { userId, boardId, reason: "missing_after_check" });
    return null;
  }

  log("DECISION", "readAccessibleBoard", { userId, boardId, reason: "allowed" });
  log("EXIT", "readAccessibleBoard", { userId, boardId, reason: "allowed" });
  return row;
}
// [/ANCHOR:readAccessibleBoard]

// [ANCHOR:listVisibleBoards]
/**
 * CONTRACT: listVisibleBoards
 * PURPOSE: Return the current user's authored boards and shared boards for the sidebar.
 * PRECONDITIONS: userId is an authenticated user id.
 * POSTCONDITIONS: owned is boards authored by that user, each with its member userId and
 *          username. shared is boards they belong to and did not author. Both are ordered
 *          by created_at descending (nulls last), then id descending. No other board is
 *          returned.
 * INVARIANTS: An authored board is never also returned in shared.
 * SIDE_EFFECTS: None.
 */
export async function listVisibleBoards(userId: number): Promise<VisibleBoards> {
  log("ENTRY", "listVisibleBoards", { userId });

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

  log("EXIT", "listVisibleBoards", {
    userId,
    ownedCount: visible.owned.length,
    sharedCount: visible.shared.length,
  });
  return visible;
}
// [/ANCHOR:listVisibleBoards]

export type BoardStateColumn = {
  id: number;
  title: string;
  value: number;
};

export type BoardStates = {
  isAuthor: boolean;
  states: BoardStateColumn[];
};

// [ANCHOR:readBoardStates]
/**
 * CONTRACT: readBoardStates
 * PURPOSE: Return whether the caller authored the board, and that board's states in order.
 * PRECONDITIONS: userId and boardId are numbers. The caller is authenticated. The board
 *          may or may not exist.
 * POSTCONDITIONS: Calls boardAccessCheck first. Returns null when that check is false and
 *          does not return states. Otherwise returns { isAuthor, states }. states is
 *          { id, title, value }[] ordered by value ascending. isAuthor is true only when
 *          board.author is userId and userId is not DELETED_USER_ID.
 * INVARIANTS: Never returns states when boardAccessCheck is false. Never grants access
 *          itself.
 * SIDE_EFFECTS: None.
 * FORBIDDEN_CHANGES: Do not read states before the access check. Do not weaken
 *          boardAccessCheck. Do not change readAccessibleBoard.
 */
export async function readBoardStates(
  userId: number,
  boardId: number,
): Promise<BoardStates | null> {
  log("ENTRY", "readBoardStates", { userId, boardId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    log("DECISION", "readBoardStates", { userId, boardId, reason: "denied" });
    log("EXIT", "readBoardStates", { userId, boardId, reason: "denied" });
    return null;
  }

  const boards = await db
    .select({ author: board.author })
    .from(board)
    .where(eq(board.id, boardId))
    .limit(1);
  const found = boards[0];
  if (!found) {
    log("DECISION", "readBoardStates", { userId, boardId, reason: "denied" });
    log("EXIT", "readBoardStates", { userId, boardId, reason: "denied" });
    return null;
  }

  const states = await db
    .select({ id: state.id, title: state.title, value: state.value })
    .from(state)
    .where(eq(state.board, boardId))
    .orderBy(asc(state.value));

  log("DECISION", "readBoardStates", { userId, boardId, reason: "allowed" });
  log("EXIT", "readBoardStates", { userId, boardId, reason: "allowed" });
  return {
    isAuthor: found.author === userId && userId !== DELETED_USER_ID,
    states,
  };
}
// [/ANCHOR:readBoardStates]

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

// [ANCHOR:readBoardWithTasks]
/**
 * CONTRACT: readBoardWithTasks
 * PURPOSE: Return the columns and tasks a caller may see on one board.
 * PRECONDITIONS: userId and boardId are numbers. The caller is authenticated. The board
 *          may or may not exist.
 * POSTCONDITIONS: Calls boardAccessCheck first. Returns null when that check is false and
 *          does not return tasks. Otherwise returns { isAuthor, states }. states is ordered
 *          by value ascending. Each state includes tasks ordered by priority ascending, each
 *          { id, title, assigneeId, assigneeUsername, tags }. assigneeUsername is null when
 *          assignee is null. tags is { id, title, color }[] of that task's tags on this
 *          board, ordered by tag.id ascending, empty when none. isAuthor is true only when
 *          board.author is userId and userId is not DELETED_USER_ID.
 * INVARIANTS: Never returns tasks when boardAccessCheck is false. Never grants access
 *          itself. Does not change readBoardStates.
 * SIDE_EFFECTS: None.
 * FORBIDDEN_CHANGES: Do not read tasks before the access check. Do not weaken
 *          boardAccessCheck.
 */
export async function readBoardWithTasks(
  userId: number,
  boardId: number,
): Promise<BoardWithTasks | null> {
  log("ENTRY", "readBoardWithTasks", { userId, boardId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    log("DECISION", "readBoardWithTasks", { userId, boardId, reason: "denied" });
    log("EXIT", "readBoardWithTasks", { userId, boardId, reason: "denied" });
    return null;
  }

  const boards = await db
    .select({ author: board.author })
    .from(board)
    .where(eq(board.id, boardId))
    .limit(1);
  const found = boards[0];
  if (!found) {
    log("DECISION", "readBoardWithTasks", { userId, boardId, reason: "denied" });
    log("EXIT", "readBoardWithTasks", { userId, boardId, reason: "denied" });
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

  log("DECISION", "readBoardWithTasks", { userId, boardId, reason: "allowed" });
  log("EXIT", "readBoardWithTasks", { userId, boardId, reason: "allowed" });
  return {
    isAuthor: found.author === userId && userId !== DELETED_USER_ID,
    states: states.map((column) => ({
      ...column,
      tasks: tasksByState.get(column.id) ?? [],
    })),
  };
}
// [/ANCHOR:readBoardWithTasks]

// [ANCHOR:readTask]
/**
 * CONTRACT: readTask
 * PURPOSE: Return one task on a board the caller may see.
 * PRECONDITIONS: userId, boardId, and taskId are numbers. The caller is authenticated.
 * POSTCONDITIONS: Calls boardAccessCheck first. Returns null when that check is false,
 *          when the task is missing, or when task.board is not boardId. Otherwise returns
 *          the title, description, state id, author id, assignee id, assignee username,
 *          canDelete, and tags. canDelete is true only when userId is not DELETED_USER_ID
 *          and userId is task.author or task.assignee. tags is { id, title, color }[] of
 *          this task's tags on boardId, ordered by tag.id ascending, empty when none.
 * INVARIANTS: Never returns a task from another board. Never grants access itself.
 * SIDE_EFFECTS: None.
 * FORBIDDEN_CHANGES: Do not read the task before the access check. Do not treat board
 *          authorship as delete permission.
 */
export async function readTask(
  userId: number,
  boardId: number,
  taskId: number,
): Promise<TaskDetail | null> {
  log("ENTRY", "readTask", { userId, boardId, taskId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    log("DECISION", "readTask", { userId, boardId, taskId, reason: "denied" });
    log("EXIT", "readTask", { userId, boardId, taskId, reason: "denied" });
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
    log("DECISION", "readTask", { userId, boardId, taskId, reason: "missing_task" });
    log("EXIT", "readTask", { userId, boardId, taskId, reason: "missing_task" });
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
  log("DECISION", "readTask", { userId, boardId, taskId, reason: "allowed" });
  log("EXIT", "readTask", { userId, boardId, taskId, reason: "allowed" });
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
// [/ANCHOR:readTask]

export type TaskComment = {
  id: number;
  text: string;
  authorId: number;
  authorUsername: string;
  canModify: boolean;
};

// [ANCHOR:readTaskComments]
/**
 * CONTRACT: readTaskComments
 * PURPOSE: Return the comments on one task the caller may see.
 * PRECONDITIONS: userId, boardId, and taskId are numbers. The caller is authenticated. The
 *          task may or may not exist.
 * POSTCONDITIONS: Calls boardAccessCheck first. Returns null when that check is false, when
 *          the task is missing, or when task.board is not boardId, and does not return
 *          comments. Otherwise returns that task's comments ordered by created_at descending,
 *          then id descending. Each item is { id, text, authorId, authorUsername, canModify }.
 *          canModify is true only when userId is not DELETED_USER_ID and userId is
 *          comment.author. authorUsername is that author's username, including deleted_user.
 * INVARIANTS: Never grants access itself. Never returns a comment from another task. Board
 *          authorship does not set canModify.
 * SIDE_EFFECTS: None.
 * FORBIDDEN_CHANGES: Do not read comments before the access check. Do not fold this into
 *          readTask. Do not weaken boardAccessCheck.
 */
export async function readTaskComments(
  userId: number,
  boardId: number,
  taskId: number,
): Promise<TaskComment[] | null> {
  log("ENTRY", "readTaskComments", { userId, boardId, taskId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    log("DECISION", "readTaskComments", { userId, boardId, taskId, reason: "denied" });
    log("EXIT", "readTaskComments", { userId, boardId, taskId, reason: "denied" });
    return null;
  }

  const taskRows = await db
    .select({ boardId: task.board })
    .from(task)
    .where(eq(task.id, taskId))
    .limit(1);
  const found = taskRows[0];
  if (!found || found.boardId !== boardId) {
    log("DECISION", "readTaskComments", { userId, boardId, taskId, reason: "missing_task" });
    log("EXIT", "readTaskComments", { userId, boardId, taskId, reason: "missing_task" });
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

  log("DECISION", "readTaskComments", { userId, boardId, taskId, reason: "allowed", count: rows.length });
  log("EXIT", "readTaskComments", { userId, boardId, taskId, reason: "allowed" });
  return rows.map((row) => ({
    id: row.id,
    text: row.text,
    authorId: row.authorId,
    authorUsername: row.authorUsername,
    canModify: userId !== DELETED_USER_ID && userId === row.authorId,
  }));
}
// [/ANCHOR:readTaskComments]

// [ANCHOR:readAssigneeOptions]
/**
 * CONTRACT: readAssigneeOptions
 * PURPOSE: Return the assignee choices for a form on a board the caller may see.
 * PRECONDITIONS: userId and boardId are numbers. currentAssigneeId may be null. The caller
 *          is authenticated.
 * POSTCONDITIONS: Calls boardAccessCheck first. Returns null when that check is false.
 *          Otherwise returns { options, defaultAssigneeId }. options is the board author
 *          when that author is not DELETED_USER_ID, then members ordered by username,
 *          excluding the author and DELETED_USER_ID, each once. Includes deleted_user only
 *          when currentAssigneeId is DELETED_USER_ID. defaultAssigneeId is the board
 *          author's id, or null when that author is the sentinel.
 * INVARIANTS: The sentinel is never a choice for create. Never grants access itself.
 * SIDE_EFFECTS: None.
 * FORBIDDEN_CHANGES: Do not list every user in the database. Do not weaken boardAccessCheck.
 */
export async function readAssigneeOptions(
  userId: number,
  boardId: number,
  currentAssigneeId: number | null,
): Promise<AssigneeChoices | null> {
  log("ENTRY", "readAssigneeOptions", { userId, boardId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    log("DECISION", "readAssigneeOptions", { userId, boardId, reason: "denied" });
    log("EXIT", "readAssigneeOptions", { userId, boardId, reason: "denied" });
    return null;
  }

  const boards = await db
    .select({ author: board.author })
    .from(board)
    .where(eq(board.id, boardId))
    .limit(1);
  const found = boards[0];
  if (!found) {
    log("DECISION", "readAssigneeOptions", { userId, boardId, reason: "denied" });
    log("EXIT", "readAssigneeOptions", { userId, boardId, reason: "denied" });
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

  log("DECISION", "readAssigneeOptions", { userId, boardId, reason: "allowed" });
  log("EXIT", "readAssigneeOptions", { userId, boardId, reason: "allowed" });
  return {
    options,
    defaultAssigneeId: found.author === DELETED_USER_ID ? null : found.author,
  };
}
// [/ANCHOR:readAssigneeOptions]

// [ANCHOR:readBoardTags]
/**
 * CONTRACT: readBoardTags
 * PURPOSE: Return the tag catalog of one board the caller may see.
 * PRECONDITIONS: userId and boardId are numbers. The caller is authenticated. The board
 *          may or may not exist.
 * POSTCONDITIONS: Calls boardAccessCheck first. Returns null when that check is false and
 *          does not return tags. Otherwise returns { id, title, color }[] for that board
 *          only, ordered by tag.id ascending.
 * INVARIANTS: Never returns a tag from another board. Never grants access itself.
 * SIDE_EFFECTS: None.
 * FORBIDDEN_CHANGES: Do not read tags before the access check. Do not weaken
 *          boardAccessCheck.
 */
export async function readBoardTags(userId: number, boardId: number): Promise<BoardTag[] | null> {
  log("ENTRY", "readBoardTags", { userId, boardId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    log("DECISION", "readBoardTags", { userId, boardId, reason: "denied" });
    log("EXIT", "readBoardTags", { userId, boardId, reason: "denied" });
    return null;
  }

  const tags = await db
    .select({ id: tag.id, title: tag.title, color: tag.color })
    .from(tag)
    .where(eq(tag.board, boardId))
    .orderBy(asc(tag.id));

  log("DECISION", "readBoardTags", { userId, boardId, reason: "allowed" });
  log("EXIT", "readBoardTags", { userId, boardId, reason: "allowed", count: tags.length });
  return tags;
}
// [/ANCHOR:readBoardTags]
