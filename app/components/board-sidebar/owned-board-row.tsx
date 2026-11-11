"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { MoreHorizontalIcon } from "lucide-react";
import {
  deleteBoard,
  revokeBoardShare,
  shareBoard,
} from "@/app/actions/boards";
import type { OwnedBoard } from "@/lib/board-access";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  boardLabel,
  onTitleClick,
} from "@/app/components/board-sidebar/board-title";
import { WarningDialog } from "@/app/components/board-sidebar/warning-dialog";

type AddMemberForm = {
  username: string;
};

export function OwnedBoardRow({ board }: { board: OwnedBoard }) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [accessOpen, setAccessOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const label = boardLabel(board.title);
  const {
    register,
    handleSubmit,
    reset,
    setError: setFormError,
    formState: { errors, isSubmitting },
  } = useForm<AddMemberForm>({
    defaultValues: { username: "" },
  });

  function confirmDelete() {
    startTransition(async () => {
      const result = await deleteBoard(board.id);
      if (result?.error) {
        setError(result.error);
        return;
      }
      setError(null);
      setDeleteOpen(false);
    });
  }

  const onAdd = handleSubmit(async (values) => {
    const result = await shareBoard(board.id, values.username);
    if (result?.error) {
      setFormError("username", { type: "server", message: result.error });
      return;
    }
    reset();
  });

  function onRemove(memberUserId: number) {
    startTransition(async () => {
      const result = await revokeBoardShare(board.id, memberUserId);
      if (result?.error) {
        setError(result.error);
        return;
      }
      setError(null);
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
        <span className="truncate">{label}</span>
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
              setDeleteOpen(true);
            }}
          >
            Удалить
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => {
              setError(null);
              reset();
              setAccessOpen(true);
            }}
          >
            Управление доступом
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <WarningDialog
        open={deleteOpen}
        title="Удалить доску"
        description="Доска исчезнет у вас и у всех участников вместе с доступом, колонками, задачами и комментариями."
        confirmLabel="Удалить"
        pending={pending}
        error={error}
        onOpenChange={(open) => {
          setDeleteOpen(open);
          if (!open) {
            setError(null);
          }
        }}
        onConfirm={confirmDelete}
      />

      <Dialog
        open={accessOpen}
        onOpenChange={(open) => {
          setAccessOpen(open);
          if (!open) {
            setError(null);
            reset();
          }
        }}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Управление доступом</DialogTitle>
            <DialogDescription>{label}</DialogDescription>
          </DialogHeader>
          <form noValidate onSubmit={onAdd} className="flex flex-col gap-2">
            <div className="flex gap-2">
              <input
                aria-label="Имя пользователя"
                placeholder="Имя пользователя"
                autoComplete="off"
                aria-invalid={errors.username ? true : undefined}
                className="min-w-0 flex-1 rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
                {...register("username")}
              />
              <Button type="submit" disabled={pending || isSubmitting}>
                Добавить
              </Button>
            </div>
            {errors.username?.message && (
              <p className="text-sm text-red-600">{errors.username.message}</p>
            )}
          </form>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <ul className="flex flex-col gap-2">
            {board.members.map((member) => (
              <li
                key={member.userId}
                className="flex items-center justify-between gap-2"
              >
                <span className="truncate">{member.username}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  onClick={() => onRemove(member.userId)}
                >
                  Удалить
                </Button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}
