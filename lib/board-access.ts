import "server-only";

import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { DELETED_USER_ID, board, board_x_user, state, user } from "@/db/schema";
import { log } from "@/lib/log";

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
