"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { DragDropProvider } from "@dnd-kit/react";
import { useSortable } from "@dnd-kit/react/sortable";
import { move } from "@dnd-kit/helpers";
import { GripVerticalIcon, PencilIcon } from "lucide-react";
import { reorderBoardStates } from "@/app/actions/states";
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
import { TruncatedText } from "@/components/truncated-text";

type Column = { id: number; title: string };

function sameOrder(left: Column[], right: Column[]): boolean {
  return left.length === right.length && left.every((column, index) => column.id === right[index]?.id);
}

function clipDraggingRow(draggedRow: { current: HTMLElement | null }) {
  const dialog = document.querySelector<HTMLElement>('[data-testid="edit-states-dialog"]');
  const row = document.querySelector<HTMLElement>("[data-dnd-dragging]");
  if (!dialog || !row) {
    return;
  }
  draggedRow.current = row;
  const bounds = dialog.getBoundingClientRect();
  const item = row.getBoundingClientRect();
  const top = Math.max(0, bounds.top - item.top);
  const right = Math.max(0, item.right - bounds.right);
  const bottom = Math.max(0, item.bottom - bounds.bottom);
  const left = Math.max(0, bounds.left - item.left);
  row.style.clipPath =
    top || right || bottom || left ? `inset(${top}px ${right}px ${bottom}px ${left}px)` : "";
}

function clearDraggingClip(draggedRow: { current: HTMLElement | null }) {
  draggedRow.current?.style.removeProperty("clip-path");
  draggedRow.current = null;
}

function SortableStateRow({ column, index }: { column: Column; index: number }) {
  const { ref, handleRef } = useSortable({ id: column.id, index });

  return (
    <div
      ref={(element) => {
        ref(element);
        handleRef(element);
      }}
      data-testid="edit-states-row"
      className="flex cursor-grab items-center gap-2 rounded-md border border-zinc-200 px-2 py-1.5 active:cursor-grabbing dark:border-zinc-800"
    >
      <span
        aria-hidden="true"
        data-testid="edit-states-handle"
        className="inline-flex size-8 shrink-0 items-center justify-center text-zinc-500"
      >
        <GripVerticalIcon />
      </span>
      <div className="min-w-0 flex-1">
        <TruncatedText text={column.title} />
      </div>
    </div>
  );
}

export function EditStatesControl({
  boardId,
  columns,
}: {
  boardId: number;
  columns: Column[];
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Column[]>(columns);
  const [alertError, setAlertError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const clipFrame = useRef<number | null>(null);
  const draggedRow = useRef<HTMLElement | null>(null);

  function stopClipping() {
    if (clipFrame.current != null) {
      cancelAnimationFrame(clipFrame.current);
      clipFrame.current = null;
    }
    clearDraggingClip(draggedRow);
  }

  function watchClip() {
    clipDraggingRow(draggedRow);
    clipFrame.current = requestAnimationFrame(watchClip);
  }

  useEffect(() => {
    return () => {
      if (clipFrame.current != null) {
        cancelAnimationFrame(clipFrame.current);
      }
      clearDraggingClip(draggedRow);
    };
  }, []);

  function beginEdit() {
    setDraft(columns.map((column) => ({ id: column.id, title: column.title })));
    setAlertError(null);
    setOpen(true);
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      setAlertError(null);
    }
    setOpen(next);
  }

  function onSave() {
    if (sameOrder(draft, columns)) {
      handleOpenChange(false);
      return;
    }

    setAlertError(null);
    startTransition(async () => {
      try {
        const result = await reorderBoardStates(
          boardId,
          draft.map((column) => column.id),
        );
        if (result?.error) {
          setAlertError(result.error);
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
                aria-label="Редактировать"
                data-testid="edit-states"
                onClick={beginEdit}
              />
            }
          >
            <PencilIcon />
          </TooltipTrigger>
          <TooltipContent>Редактировать</TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent data-testid="edit-states-dialog" showCloseButton={false} className="overflow-hidden">
          <DialogHeader>
            <DialogTitle>Редактировать</DialogTitle>
          </DialogHeader>
          <DragDropProvider
            onDragStart={() => {
              stopClipping();
              watchClip();
            }}
            onDragEnd={(event) => {
              stopClipping();
              setDraft((current) => move(current, event));
            }}
          >
            <div className="flex flex-col gap-2">
              {draft.map((column, index) => (
                <SortableStateRow key={column.id} column={column} index={index} />
              ))}
            </div>
          </DragDropProvider>
          {alertError && <ActionAlert message={alertError} />}
          <DialogFooter>
            <Button
              data-testid="edit-states-cancel"
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
            >
              Отменить
            </Button>
            <Button data-testid="edit-states-save" type="button" onClick={onSave} disabled={pending}>
              Сохранить
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
