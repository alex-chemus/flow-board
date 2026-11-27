# Design

## Context

See proposal.md for why. Behavior is in `specs/board-tags/spec.md`, `specs/board-tasks/spec.md`, `specs/board-page/spec.md`, and `specs/board-states/spec.md`.

`tag` and `task_x_tag` already exist. `tag` has `title`, `color`, and `board`, with no unique title. Nothing reads or writes them. `createTask` and `updateTask` lock the board row and write the task in one transaction, after `boardAccessCheck`. `readBoardWithTasks` and `readTask` return tasks without tags. The card is `h-16` and shows the title and the assignee. Both dialogs use `sm:max-w-md`. `@base-ui/react` already exports `combobox` and `popover`. No color library is installed.

## Goals / Non-Goals

**Goals:**

- Store a new tag, a color change, and the task's tag set in the same transaction as the task write, or store none of them.
- Keep `boardAccessCheck` as the only access decision. Tag ids from another board fail that write.

**Non-Goals:**

- Renaming a tag. Deleting a tag from the board. A tag strip on the column. Filtering by tag. A color per task. Saturation or lightness controls. Comments. A new route. Changing `boardAccessCheck`, `deleteTask`, or `readBoardStates`.

## Decisions

### 1. Unique title, hue stored as text

Add `unique("tag_board_title").on(table.board, table.title)` in `db/schema.ts`. Generate the migration with `drizzle-kit generate` and apply it with `drizzle-kit migrate`. No backfill: the seed creates no tags.

Store color as `hsl(H, 100%, 50%)` with an integer hue from 0 through 359. A new tag's hue is `Math.floor(Math.random() * 360)` on the client. The server accepts only that exact string. A chip's border is that color. Its background is the same color at 20% opacity (`hsl(H 100% 50% / 0.2)`).

Update `01-domain-model.mdc` in this change: a tag title is unique per board and the comparison is case-sensitive. Record the unique title and the hue-only color in `docs/architecture/project-graph.xml`.

Alternative considered: store a hex color and check saturation after conversion. Rejected. Hex rounding makes "fully saturated" a fuzzy server check.

### 2. One draft on the existing actions

The form keeps the draft in memory. On «Добавить» or «Сохранить» it sends:

```ts
type TagDraft = {
  selectedIds: number[];
  newTags: { title: string; color: string }[];
  colorUpdates: { id: number; color: string }[];
};
```

`selectedIds` are tags that already exist and stay on this task. `newTags` are titles still in the draft; removing that chip drops the entry, so a removed draft tag is never sent. `colorUpdates` are existing tags whose color differs from the value loaded with the form, including a tag the user then removed from this task.

`createTask` and `updateTask` gain `TagDraft` as the last argument. Validate the task title first, as they do now, and return «Введите название» before the transaction. Inside the existing transaction, after the board row lock and the assignee check, and before the task insert or update:

- Load the board's tags. Every `selectedIds` and `colorUpdates` id must be one of them. Any other id, or a color that is not `hsl(H, 100%, 50%)`, returns «Нет доступа» and writes nothing. That includes no task row and no title change.
- A `newTags` title that is empty after trimming is ignored. A title that matches an existing tag on this board, case-sensitive, links that tag and does not insert and does not recolor it.
- Apply `colorUpdates`, insert the remaining new tags for this board, then replace this task's `task_x_tag` rows with the selected ids plus the inserted ids.
- A unique violation on `tag_board_title` rolls the transaction back. The action returns «Такой тег уже есть» and writes nothing. Add that string next to `NO_ACCESS` in `lib/constants/messages.ts`.

`deleteTask` stays as it is. Deleting a task removes `task_x_tag` through the existing cascade and leaves the `tag` row.

Logs stay on ids and `reason`. Log tag ids and counts. Do not log titles, descriptions, or color strings.

Alternative considered: a separate action that writes the catalog immediately. Rejected. «Отменить» would then leave a tag or a color behind, which the spec forbids.

### 3. Anchors

Update these CONTRACT blocks. Do not edit `boardAccessCheck`.

`readBoardTags` in `lib/board-access.ts` — new anchor `readBoardTags`.

- PURPOSE: Return the tag catalog of one board the caller may see.
- PRECONDITIONS: `userId` and `boardId` are numbers. The caller is authenticated. The board may or may not exist.
- POSTCONDITIONS: Calls `boardAccessCheck` first. Returns null when that check is false and does not return tags. Otherwise returns `{ id, title, color }[]` for that board only, ordered by `tag.id` ascending.
- INVARIANTS: Never grants access itself. Never returns a tag from another board.
- SIDE_EFFECTS: None.
- FORBIDDEN_CHANGES: Do not read tags before the access check. Do not weaken `boardAccessCheck`.

`readBoardWithTasks`

- Add to POSTCONDITIONS: each task includes `tags`, an array of `{ id, title, color }` ordered by `tag.id` ascending, empty when the task has none. The rest of the contract stays.
- FORBIDDEN_CHANGES stays: do not read tasks before the access check. The tag query stays after that check too.

`readTask`

- Add to POSTCONDITIONS: the result also includes `tags`, the same shape and order. The rest stays, including `canDelete`.

`createTask`

- PURPOSE stays: add one task to a column the caller may use.
- PRECONDITIONS: the tag draft is untrusted too.
- POSTCONDITIONS: add the draft rules from Decision 2. On success the new task is linked to the resolved tags. A rejected draft writes no task.
- SIDE_EFFECTS: the task insert and the tag writes, or no writes.
- FORBIDDEN_CHANGES: do not weaken `boardAccessCheck`. Do not apply the draft outside this transaction.

`updateTask`

- PURPOSE: change the title, description, assignee, and tags of one task the caller may edit.
- POSTCONDITIONS: add the draft rules from Decision 2. Still does not change `state`, `priority`, or `author`. A rejected draft does not update the task.
- SIDE_EFFECTS: those task fields, the color updates, the new tag rows, and the replaced `task_x_tag` rows, or no writes.
- FORBIDDEN_CHANGES: do not change column or priority here. Do not weaken `boardAccessCheck`.

### 4. Editor and chips

Build the editor on `@base-ui/react/combobox` with `multiple`, its chips, and its input. Do not add a dependency. Confirming a typed title that matches no catalog item appends a draft tag with a random hue and a temporary negative id. Confirming a title that matches an item selects that item. The match is the trimmed title, case-sensitive.

The fill icon is `PaintBucket` from `lucide-react`, with aria-label «Цвет», on each chip and each list row. Its click does not toggle selection and does not submit the form. It opens `@base-ui/react/popover` with a hue wheel: a `conic-gradient` disk, the angle from the pointer to the center, and a mark at the current hue. No saturation control.

Create and edit pass the catalog from `readBoardTags` and, for edit, the task's tags from `readTask`. The view reads tags only from `readTask`.

Both dialogs change from `sm:max-w-md` to `sm:max-w-3xl`, so create, view, and edit stay one size. The description and «Теги» are two columns from 640px up and one column below that. The description keeps `min-h-32`. The title and the assignee stay full width above that grid.

Test ids: `task-tags`, `task-tag`, `task-tags-more`, `tag-color`, `tag-input`.

### 5. Card row

`BoardTaskCard.tags` comes from `readBoardWithTasks`. No tags: the card stays `h-16` and renders no tag row. With tags: one shared taller height, `h-24`, and one nowrap row under the assignee. Chips that do not fit are hidden. When the row overflows, a trailing «…» (`task-tags-more`) shows a tooltip of every tag on that task, each chip in its color. The card stays the link. Measure overflow the way `TruncatedText` does, with a resize observer. Do not drive the row with `useOptimistic`.

## Risks / Trade-offs

- [A second save inserts the same new title] → The unique index aborts the transaction and the dialog shows «Такой тег уже есть».
- [A color change updates tasks the user is not looking at] → The spec accepts that. It is stored only on save, so cancel cannot leak it.
- [The taller card changes drag geometry] → The height is a fixed class, and the drag path is unchanged. Do not add an optimistic tag update.
- [The wheel or the list is clipped by the dialog] → Both use a Base UI portal (`popover`, combobox popup).

## Migration Plan

Generate and apply the unique index. Rollback is dropping `tag_board_title`. No rows need rewriting. Deploy the migration before the form that writes tags.
