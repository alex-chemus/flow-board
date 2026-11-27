# Proposal

## Why

A board can hold tasks, but a task cannot be labeled. People who share a board need a short colored mark on a task so the same kind of work is visible on the card and in the task dialog.

## What Changes

- A tag belongs to one board. It has one title and one color. Several tasks on that board can use the same tag, and they share that color. A title is unique on a board after trimming. Comparison is case-sensitive, the same way two column titles can differ only by case.
- A task card shows that task's tags on one line under the assignee. Each tag is a chip: a border in its color and a background of the same color at 20% opacity. A task with no tags keeps the current card height and shows no tag line. When the line cannot fit every chip, the line ends with «…». Hovering «…» lists every tag on that task, each with its color.
- The view dialog shows the task's tags to the right of the description, as the same chips, with no color control. The title, the assignee, and the description stay where they are.
- The create form and the edit form show «Теги» in that same place. It is a multiselect that also accepts typed text. Typing a title that already exists on the board selects that tag. An empty or whitespace title adds nothing. A new title adds a draft tag with a random fully saturated color and selects it. Each tag in the editor, both the selected chips and the rows in the list, has a fill icon. Activating it opens a hue wheel with the current color marked. Every color on the wheel is fully saturated. There is no saturation control.
- Removing the chip of a tag that exists only in this draft drops that tag. Removing the chip of a tag that already exists on the board only unlinks it from this task. This change does not rename a tag and does not delete a tag from the board.
- A new tag, a color change, and the set of tags on the task are a draft. «Добавить» and «Сохранить» store them together with the title, the description, and the assignee. «Отменить» and dismissing the form store nothing. A color change stored this way updates every task on the board that uses that tag, including when this task no longer uses it.
- Create, view, and edit stay one shared dialog size, wide enough for the description and the tags side by side. Below the `sm` breakpoint the tags sit under the description.
- The column still has no tag strip of its own. Tags appear only on task cards and in the task dialog. Creating a board still creates no tags.

## Capabilities

### New Capabilities

- `board-tags`: Board-scoped tags, their colors, the draft editor, and where tags appear on a card and in the task dialog.

### Modified Capabilities

- `board-tasks`: The card, the view, and the create and edit forms include tags. The shared dialog is wider. Cancel and save cover the tag draft as well as the existing fields.
- `board-page`: The area under the board header may show tags on task cards. It still shows no tag strip of its own.
- `board-states`: A column body shows that state's tasks, and those tasks may show tags. The column itself still shows no tag strip.

## Impact

- **Schema**: unique `(board, title)` on `tag`, named `tag_board_title`. One migration. `tag` and `task_x_tag` already exist. No new table.
- **Server**: task reads return each task's tags. The create and edit forms also read that board's tag catalog. `createTask` and `updateTask` apply the tag draft in the same transaction as the task write, after `boardAccessCheck`. A tag from another board is rejected and nothing is written.
- **UI**: the task card, the view dialog, and the task form. A hue wheel and a multiselect, with no new dependency.
- **Anchors**: updated CONTRACT text on `readBoardWithTasks`, `readTask`, `createTask`, and `updateTask`, plus a new read for the board's tag catalog. `boardAccessCheck` stays as it is.
- **Docs**: `01-domain-model.mdc` for the unique title, and `docs/architecture/project-graph.xml` in the same change.
- **Tests**: e2e for a new tag, cancel, a shared color on two cards, the «…» tooltip, and a tag from another board.
