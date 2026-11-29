# Proposal

## Why

People who share a board can see a task, but they cannot discuss it. A comment belongs on the task itself, in the view, so the conversation stays with that task and the card on the board stays as it is.

## What Changes

- The view dialog gains a comment block under the description and the tags. The create form and the edit form do not show it. A task card does not change when the task has comments: no count, no icon, no extra line.
- At the top of the block is a textarea and one icon button. The button is «+» with the tooltip «Добавить». Comments are listed under that field, newest first. Each comment shows a person icon and the author's username on the top left, and the text below. The comment author also sees a pencil («Редактировать») and a red trash control («Удалить») on the top right. Anyone else sees neither control.
- The board author and every member may add a comment. Only the comment's author may edit or delete it. The board author cannot moderate someone else's comment. A comment whose author is the sentinel account shows `deleted_user` and has no controls. A comment left by someone who later leaves the board stays, and no one else can edit or delete it.
- Editing uses the same textarea. Activating the pencil fills it with that comment's text and replaces «+» with a save icon whose tooltip is «Сохранить». The listed comment keeps showing the stored text until the save succeeds. Escape, or activating that same pencil again, leaves edit mode and clears the field without writing. Activating the pencil on another of the user's own comments switches the draft to that comment.
- A comment that is empty after trimming is refused. The view stays open and «Введите комментарий» is shown under the field. Nothing is written. Line breaks inside the text are kept.
- Trash opens «Удалить комментарий?» and «Комментарий будет удалён без возможности восстановления.» and offers «Удалить». Confirming deletes that comment and leaves the view open. Cancel leaves the comment. While the warning is open, dismissing the view does nothing.
- When the view is taller than the dialog, the title row (including the task pencil and trash), the assignee, the description, the tags, and the comments scroll together. The comment list has no scroll of its own.
- The view does not show a comment's time or an edited mark.

## Capabilities

### New Capabilities

- `task-comments`: Who may add, edit, and delete a comment, how the block is arranged in the view, the shared scroll, and the fact that the card and the task forms do not show comments.

### Modified Capabilities

- `board-tasks`: The view continues past the description into the comment block, and that dialog scrolls as one region. The card, the create form, and the edit form stay free of comments.

## Impact

- **Schema**: none. `comment` already has `text`, `created_at`, `updated_at`, `author` (set default to `deleted_user`), and `task` (cascade). No migration.
- **Server**: a read used only by the view, plus create, update, and delete actions. Each calls `boardAccessCheck` before touching `comment`. Update and delete also require the caller to be that comment's author. `readTask` stays without comments, because the edit page uses it.
- **UI**: the view dialog only. The task form and the task card are unchanged apart from not gaining a comment block.
- **Anchors**: new read and three write anchors, each with a CONTRACT. `boardAccessCheck` stays as it is.
- **Docs**: `docs/architecture/project-graph.xml` in the same change. The `comment` table is not recorded there yet.
- **Tests**: e2e for add, order, edit, blank text, delete with cancel and confirm, a member versus the author of the comment, the forms, and the card.
