"use client";

import { useState, useTransition } from "react";
import { PlusIcon } from "lucide-react";
import { addBoardState } from "@/app/actions/states";
import { ACTION_FAILED_MESSAGE, rethrowNavigationError } from "@/lib/action-error";
import { ActionAlert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { BLANK_TITLE, DUPLICATE_TITLE, NO_ACCESS } from "@/lib/constants/add-state";

export function AddStateControl({
  boardId,
  titles,
}: {
  boardId: number;
  titles: string[];
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [alertError, setAlertError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function clearDraft() {
    setTitle("");
    setFieldError(null);
    setAlertError(null);
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      clearDraft();
    }
    setOpen(next);
  }

  function onAdd() {
    const trimmed = title.trim();
    setAlertError(null);
    if (!trimmed) {
      setFieldError(BLANK_TITLE);
      return;
    }
    if (titles.includes(trimmed)) {
      setFieldError(DUPLICATE_TITLE);
      return;
    }

    setFieldError(null);
    startTransition(async () => {
      try {
        const result = await addBoardState(boardId, title);
        if (result?.error) {
          if (result.reason === "blank_title") {
            setFieldError(BLANK_TITLE);
            return;
          }
          if (result.reason === "duplicate_title") {
            setFieldError(DUPLICATE_TITLE);
            return;
          }
          setAlertError(NO_ACCESS);
          return;
        }
        handleOpenChange(false);
      } catch (error) {
        rethrowNavigationError(error);
        setAlertError(ACTION_FAILED_MESSAGE);
      }
    });
  }

  return (
    <>
      <TooltipProvider delay={0}>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label="Добавить состояние"
                data-testid="add-state"
                onClick={() => setOpen(true)}
              />
            }
          >
            <PlusIcon />
          </TooltipTrigger>
          <TooltipContent>Добавить состояние</TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent data-testid="add-state-dialog" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Добавить состояние</DialogTitle>
          </DialogHeader>
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              onAdd();
            }}
            className="flex flex-col gap-2"
          >
            <input
              aria-label="Название"
              data-testid="add-state-title"
              placeholder="Название"
              value={title}
              autoComplete="off"
              onChange={(event) => {
                setTitle(event.target.value);
                setFieldError(null);
              }}
              className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
            />
            {fieldError && (
              <p data-testid="add-state-title-error" className="text-sm text-red-600">
                {fieldError}
              </p>
            )}
            {alertError && <ActionAlert message={alertError} />}
            <DialogFooter>
              <Button
                data-testid="add-state-cancel"
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
              >
                Отменить
              </Button>
              <Button data-testid="add-state-submit" type="submit" disabled={pending}>
                Добавить
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
