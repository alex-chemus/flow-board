"use client";

import { useState, useTransition } from "react";
import { MoreHorizontalIcon } from "lucide-react";
import { leaveBoard } from "@/app/actions/boards";
import { ACTION_FAILED_MESSAGE, rethrowNavigationError } from "@/lib/action-error";
import type { SharedBoard } from "@/lib/board-access";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { boardLabel, onTitleClick } from "@/components/board-sidebar/board-title";
import { WarningDialog } from "@/components/board-sidebar/warning-dialog";

export function SharedBoardRow({ board }: { board: SharedBoard }) {
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function confirmLeave() {
    startTransition(async () => {
      try {
        const result = await leaveBoard(board.id);
        if (result?.error) {
          setError(result.error);
          return;
        }
        setError(null);
        setLeaveOpen(false);
      } catch (error) {
        rethrowNavigationError(error);
        setError(ACTION_FAILED_MESSAGE);
      }
    });
  }

  return (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        variant="ghost"
        className="min-w-0 flex-1 justify-start"
        onClick={onTitleClick}
      >
        <span className="truncate">{boardLabel(board.title)}</span>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Действия с доской"
          className="inline-flex size-8 items-center justify-center rounded-md hover:bg-muted"
        >
          <MoreHorizontalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onClick={() => {
              setError(null);
              setLeaveOpen(true);
            }}
          >
            Покинуть доску
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <WarningDialog
        open={leaveOpen}
        title="Покинуть доску"
        description="Вы потеряете доступ к этой доске. Доска останется у автора и остальных участников."
        confirmLabel="Покинуть"
        pending={pending}
        error={error}
        onOpenChange={(open) => {
          setLeaveOpen(open);
          if (!open) {
            setError(null);
          }
        }}
        onConfirm={confirmLeave}
      />
    </div>
  );
}
