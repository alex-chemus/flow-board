import {
  integer,
  pgTable,
  primaryKey,
  timestamp,
  unique,
  varchar,
} from "drizzle-orm/pg-core";
import { USERNAME_MAX_LENGTH } from "@/lib/constants/user";

export const DELETED_USER_ID = 0;

export const user = pgTable("user", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  username: varchar({ length: USERNAME_MAX_LENGTH }).notNull().unique(),
  password: varchar({ length: 255 }).notNull(),
});

export const board = pgTable("board", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  title: varchar(),
  created_at: timestamp().defaultNow(),
  author: integer()
    .notNull()
    .default(DELETED_USER_ID)
    .references(() => user.id, { onDelete: "set default" }),
});

export const board_x_user = pgTable(
  "board_x_user",
  {
    user_id: integer()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    board: integer()
      .notNull()
      .references(() => board.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.user_id, table.board] })],
);

export const tag = pgTable(
  "tag",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    title: varchar().notNull(),
    color: varchar().notNull(),
    board: integer()
      .notNull()
      .references(() => board.id, { onDelete: "cascade" }),
  },
  (table) => [unique("tag_board_title").on(table.board, table.title)],
);

export const state = pgTable(
  "state",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    title: varchar().notNull(),
    value: integer().notNull(),
    board: integer()
      .notNull()
      .references(() => board.id, { onDelete: "cascade" }),
  },
  (table) => [
    unique("state_board_title").on(table.board, table.title),
    unique("state_board_value").on(table.board, table.value),
  ],
);

export const task = pgTable(
  "task",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    title: varchar().notNull(),
    description: varchar(),
    created_at: timestamp().defaultNow(),
    updated_at: timestamp(),
    priority: integer().notNull(),
    board: integer()
      .notNull()
      .references(() => board.id, { onDelete: "cascade" }),
    state: integer()
      .notNull()
      .references(() => state.id, { onDelete: "cascade" }),
    author: integer()
      .notNull()
      .default(DELETED_USER_ID)
      .references(() => user.id, { onDelete: "set default" }),
    assignee: integer().references(() => user.id, { onDelete: "set null" }),
  },
  (table) => [
    unique("priority_constraint").on(table.board, table.state, table.priority),
  ],
);

export const task_x_tag = pgTable(
  "task_x_tag",
  {
    task: integer()
      .notNull()
      .references(() => task.id, { onDelete: "cascade" }),
    tag: integer()
      .notNull()
      .references(() => tag.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.task, table.tag] })],
);

export const comment = pgTable("comment", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  text: varchar().notNull(),
  created_at: timestamp().defaultNow(),
  updated_at: timestamp(),
  author: integer()
    .notNull()
    .default(DELETED_USER_ID)
    .references(() => user.id, { onDelete: "set default" }),
  task: integer()
    .notNull()
    .references(() => task.id, { onDelete: "cascade" }),
});
