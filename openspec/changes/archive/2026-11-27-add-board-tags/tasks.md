# Tasks

## 1. Schema

- [x] 1.1 Add `unique("tag_board_title")` on `(board, title)` in `db/schema.ts`, following design.md Decision 1. Run `npm run db:generate` and apply it with `npm run db:migrate` when Postgres is up. Verify the generated SQL creates that unique index and that `db/schema.ts` matches Decision 1.

- [x] 1.2 Update `.cursor/rules/01-domain-model.mdc` in this same change. Document that a tag title is unique per board and that the comparison is case-sensitive. Verify by reading those two statements in the domain model.

## 2. Reads

- [x] 2.1 Add the `readBoardTags` anchor and CONTRACT from design.md Decision 3 in `lib/board-access.ts`, and update the `readBoardWithTasks` and `readTask` CONTRACT blocks so each task includes `tags` of `{ id, title, color }` ordered by `tag.id` ascending. Wrap `readBoardTags` with its anchor id and the CONTRACT fields PURPOSE, PRECONDITIONS, POSTCONDITIONS, INVARIANTS, SIDE_EFFECTS, and FORBIDDEN_CHANGES as written there. Log ENTRY, DECISION, and EXIT with ids and `reason` only. Do not log titles or colors. Leave `readBoardStates` unchanged. Verify by reading the three contracts against Decision 3.

- [x] 2.2 Call the existing `boardAccessCheck` anchor before any read of `tag` in `readBoardTags`, `readBoardWithTasks`, and `readTask`. Do not edit `boardAccessCheck` and do not weaken it. Return null, and return no tag fields, when the check is false. Verify by reading that each function calls `boardAccessCheck` before its `tag` select.

## 3. Task actions

- [x] 3.1 Update the `createTask` and `updateTask` anchors and CONTRACT blocks from design.md Decisions 2 and 3 in `app/actions/tasks.ts`. Accept `TagDraft` as the last argument. Inside the existing board-row transaction, reject a foreign tag id or a color that is not `hsl(H, 100%, 50%)` with «Нет доступа» and write nothing. Ignore an empty new title. Link an existing tag when the new title matches it. Apply color updates, insert the remaining new tags, and replace that task's `task_x_tag` rows. On `tag_board_title` unique violation, roll back and return «Такой тег уже есть» from `lib/constants/messages.ts`. Leave `deleteTask` unchanged. Log ids, counts, and `reason` only. Verify by reading both anchors against Decisions 2 and 3, including that a rejected draft returns before the task insert or update.

- [x] 3.2 Call the existing `boardAccessCheck` anchor before any read or write of `tag` or `task_x_tag` in `createTask` and `updateTask`. A false check or a caller of `DELETED_USER_ID` returns «Нет доступа» and writes nothing. Do not edit `boardAccessCheck`. Verify by reading that both actions call `boardAccessCheck` before the transaction and that the tag writes sit inside that transaction.

## 4. Tag UI

- [x] 4.1 Build the chip and the hue wheel, following design.md Decisions 1 and 4. The chip border is the tag color and the background is that color at 20% opacity. The wheel is a `conic-gradient` disk in a `@base-ui/react/popover`, marks the current hue, and has no saturation control. The fill icon is `PaintBucket` with aria-label «Цвет». Verify by reading those styles and that the wheel computes hue from the pointer angle.

- [x] 4.2 Build the «Теги» editor on `@base-ui/react/combobox` with `multiple`, following design.md Decision 4. A trimmed title that matches a catalog item selects it, case-sensitive. A new title appends a draft tag with a random hue. An empty title adds nothing. Removing a draft chip drops it. Removing an existing chip only unselects it. The fill icon does not toggle selection and does not submit the form. Test ids are `task-tags`, `task-tag`, `tag-color`, and `tag-input`. Verify by reading the match, the draft id, and those test ids.

- [x] 4.3 Place «Теги» to the right of «Описание» in `components/task-form-dialog.tsx` and `components/task-view-dialog.tsx`, following design.md Decision 4. Both dialogs use `sm:max-w-3xl`. Below 640px the tags sit under the description. Create and edit load the catalog from `readBoardTags`. Edit and the view use the task's tags from `readTask`. The view chips have no fill icon. «Добавить» and «Сохранить» send `TagDraft`. «Отменить» and dismiss send nothing. Verify by reading the shared width, the grid, and that cancel does not call the action.

- [x] 4.4 Show tags under the assignee on `components/task-board/task-card.tsx`, following design.md Decision 5. No tags keeps `h-16` and no tag row. Tags use `h-24` and one nowrap row. Overflow shows «…» (`task-tags-more`) whose tooltip lists every tag with its color. Do not use `useOptimistic`. Verify by reading the two heights and the tooltip contents.

- [ ] 4.5 Add `e2e/tags.spec.ts` for `specs/board-tags/spec.md` and the modified card and create-form scenarios in `specs/board-tasks/spec.md`. Sign in users created in the test, not `admin`. Cover a new tag on create and on edit, cancel and dismiss leaving the board unchanged, the same color on two cards, a color that remains after unlink, « Баг » selecting the existing tag, «баг» stored as a second tag, the «…» tooltip, a member saving a tag, and a refused tag from another board that also leaves the title unchanged. Verify with `npm run test:e2e -- e2e/tags.spec.ts`.

- [x] 4.6 Update `docs/architecture/project-graph.xml` in this same change. Add the `tag` and `task_x_tag` components and connect the task reads and `createTask` / `updateTask` to them. Record two decisions: a tag title is unique per board, case-sensitive; a tag color is hue-only and the tag draft is stored only with the task save. Verify by reading those components, connections, and both decisions in the file.
