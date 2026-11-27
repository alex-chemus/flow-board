"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PencilIcon, Trash2Icon, UserIcon } from "lucide-react";
import { deleteTask } from "@/app/actions/tasks";
import type { TaskDetail } from "@/lib/board-access";
import {
  ACTION_FAILED_MESSAGE,
  rethrowNavigationError,
} from "@/lib/action-error";
import { ActionAlert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { WarningDialog } from "@/components/board-sidebar/warning-dialog";
import { TagChipList } from "@/components/task-tags/tag-chip";
import { Separator } from "./ui/separator";

function assigneeLabel(task: TaskDetail): string {
  return task.assigneeUsername ?? "Не назначен";
}

export function TaskViewDialog({
  boardId,
  task,
}: {
  boardId: number;
  task: TaskDetail;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [alertError, setAlertError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const boardHref = `/boards/${boardId}`;

  function close() {
    router.push(boardHref);
  }

  function onDelete() {
    setAlertError(null);
    startTransition(async () => {
      try {
        const result = await deleteTask(boardId, task.id);
        if (result?.error) {
          setAlertError(result.error);
          return;
        }
        router.push(boardHref);
      } catch (error) {
        rethrowNavigationError(error);
        setAlertError(ACTION_FAILED_MESSAGE);
      }
    });
  }

  return (
    <>
      <Dialog
        open
        onOpenChange={(next) => {
          if (!next && !confirming) {
            close();
          }
        }}
      >
        <DialogContent
          data-testid="task-view"
          showCloseButton={false}
          className="sm:max-w-3xl"
        >
          <DialogHeader>
            <div className="flex items-baseline justify-between gap-3">
              <DialogTitle className="min-w-0 flex-1 text-left break-words">
                {task.title}
              </DialogTitle>
              <div className="flex shrink-0 items-center gap-2">
                <TooltipProvider delay={0}>
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          nativeButton={false}
                          size="icon"
                          variant="outline"
                          aria-label="Редактировать"
                          data-testid="task-edit"
                          render={
                            <Link
                              href={`/boards/${boardId}/tasks/${task.id}/edit`}
                            />
                          }
                        />
                      }
                    >
                      <PencilIcon />
                    </TooltipTrigger>
                    <TooltipContent>Редактировать</TooltipContent>
                  </Tooltip>
                  {task.canDelete ? (
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            aria-label="Удалить"
                            data-testid="task-delete"
                            className="text-red-600"
                            onClick={() => setConfirming(true)}
                          />
                        }
                      >
                        <Trash2Icon className="text-red-600" />
                      </TooltipTrigger>
                      <TooltipContent>Удалить</TooltipContent>
                    </Tooltip>
                  ) : null}
                </TooltipProvider>
              </div>
            </div>
          </DialogHeader>
          <Separator />
          <p
            data-testid="task-view-assignee"
            className="flex items-center gap-2"
          >
            <UserIcon aria-hidden className="size-4 shrink-0 text-zinc-500" />
            <span>{assigneeLabel(task)}</span>
          </p>
          <div className="@container">
            <div className="grid gap-3 @[40rem]:grid-cols-[minmax(0,3fr)_auto_minmax(0,1fr)]">
              <p
                data-testid="task-view-description"
                className="min-h-32 whitespace-pre-wrap"
              >
                {task.description ?? ""}
              </p>
              <Separator orientation="vertical" />
              <TagChipList tags={task.tags} />
            </div>
          </div>
          {alertError && <ActionAlert message={alertError} />}
        </DialogContent>
      </Dialog>
      <WarningDialog
        open={confirming}
        title="Удалить задачу?"
        description="Задача будет удалена без возможности восстановления."
        confirmLabel="Удалить"
        pending={pending}
        error={alertError}
        testId="task-delete-dialog"
        onOpenChange={setConfirming}
        onConfirm={onDelete}
      />
    </>
  );
}
