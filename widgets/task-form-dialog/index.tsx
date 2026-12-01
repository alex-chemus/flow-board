"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createTask, updateTask } from "@/app/actions/tasks";
import type { BoardMember, BoardTag } from "@/lib/board-access";
import { ACTION_FAILED_MESSAGE, rethrowNavigationError } from "@/lib/action-error";
import { BLANK_TITLE, NO_ACCESS } from "@/lib/constants/messages";
import { emptyTagEditorValue, toTagDraft, type TagEditorValue } from "@/lib/tags";
import { TagEditor } from "@/components/task-tags/tag-editor";
import { ActionAlert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const UNASSIGNED = "none";

function assigneeValue(assigneeId: number | null): string {
  return assigneeId == null ? UNASSIGNED : String(assigneeId);
}

export function TaskFormDialog({
  mode,
  boardId,
  stateId,
  taskId,
  initialTitle,
  initialDescription,
  initialAssigneeId,
  options,
  initialTagIds,
  tagCatalog,
}: {
  mode: "create" | "edit";
  boardId: number;
  stateId?: number;
  taskId?: number;
  initialTitle: string;
  initialDescription: string;
  initialAssigneeId: number | null;
  options: BoardMember[];
  initialTagIds: number[];
  tagCatalog: BoardTag[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [assignee, setAssignee] = useState(assigneeValue(initialAssigneeId));
  const [tags, setTags] = useState<TagEditorValue>(() => emptyTagEditorValue(initialTagIds));
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [alertError, setAlertError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const boardHref = `/boards/${boardId}`;
  const viewHref = `/boards/${boardId}/tasks/${taskId}`;

  const items = {
    [UNASSIGNED]: "Не назначен",
    ...Object.fromEntries(options.map((option) => [String(option.userId), option.username])),
  };

  function close() {
    router.push(mode === "create" ? boardHref : viewHref);
  }

  function onSave() {
    const assigneeId = assignee === UNASSIGNED ? null : Number(assignee);
    setAlertError(null);
    if (!title.trim()) {
      setFieldError(BLANK_TITLE);
      return;
    }
    setFieldError(null);
    const draft = toTagDraft(tagCatalog, tags);
    startTransition(async () => {
      try {
        const result =
          mode === "create"
            ? await createTask(boardId, stateId ?? 0, title, description, assigneeId, draft)
            : await updateTask(boardId, taskId ?? 0, title, description, assigneeId, draft);
        if (result?.error) {
          if (result.reason === "blank_title") {
            setFieldError(BLANK_TITLE);
            return;
          }
          setAlertError(result.reason === "no_access" ? NO_ACCESS : result.error);
          return;
        }
        router.push(mode === "create" ? boardHref : viewHref);
      } catch (error) {
        rethrowNavigationError(error);
        setAlertError(ACTION_FAILED_MESSAGE);
      }
    });
  }

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) {
          close();
        }
      }}
    >
      <DialogContent data-testid="task-form" showCloseButton={false} className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "Новая задача" : "Редактирование"}</DialogTitle>
        </DialogHeader>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            onSave();
          }}
          className="@container flex flex-col gap-3"
        >
          <label className="flex flex-col gap-1">
            <span>Исполнитель</span>
            <Select
              items={items}
              value={assignee}
              onValueChange={(value) => {
                if (typeof value === "string") {
                  setAssignee(value);
                }
              }}
            >
              <SelectTrigger data-testid="task-assignee" aria-label="Исполнитель">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={UNASSIGNED}>Не назначен</SelectItem>
                {options.map((option) => (
                  <SelectItem key={option.userId} value={String(option.userId)}>
                    {option.username}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <label className="flex flex-col gap-1">
            <span>Название</span>
            <input
              aria-label="Название"
              data-testid="task-title"
              value={title}
              autoComplete="off"
              onChange={(event) => {
                setTitle(event.target.value);
                setFieldError(null);
              }}
              className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
            />
            {fieldError && (
              <p data-testid="task-title-error" className="text-sm text-red-600">
                {fieldError}
              </p>
            )}
          </label>
          <div className="grid gap-3 @[40rem]:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
            <label className="flex flex-col gap-1">
              <span>Описание</span>
              <textarea
                aria-label="Описание"
                data-testid="task-description"
                value={description}
                rows={6}
                onChange={(event) => setDescription(event.target.value)}
                className="min-h-32 rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
              />
            </label>
            <div className="flex flex-col gap-1">
              <span>Теги</span>
              <TagEditor catalog={tagCatalog} value={tags} onChange={setTags} />
            </div>
          </div>
          {alertError && <ActionAlert message={alertError} />}
          <DialogFooter>
            <Button data-testid="task-cancel" type="button" variant="outline" onClick={close}>
              Отменить
            </Button>
            <Button data-testid="task-submit" type="submit" disabled={pending}>
              {mode === "create" ? "Добавить" : "Сохранить"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
