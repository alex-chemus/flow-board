"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { CheckIcon, MoreHorizontalIcon, XIcon } from "lucide-react";
import {
  deleteBoard,
  renameBoard,
  revokeBoardShare,
  shareBoard,
} from "@/app/actions/boards";
import type { OwnedBoard } from "@/lib/board-access";
import {
  ACTION_FAILED_MESSAGE,
  rethrowNavigationError,
} from "@/lib/action-error";
import { boardLabel } from "@/lib/board-label";
import { cn } from "@/lib/utils";
import { ActionAlert } from "@/components/ui/alert";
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
import { WarningDialog } from "@/components/board-sidebar/warning-dialog";
import { TruncatedText } from "@/components/truncated-text";

type AddMemberForm = {
  username: string;
};

type RenameForm = {
  title: string;
};

export function OwnedBoardRow({
  board,
  renaming,
  onStartRename,
  onStopRename,
}: {
  board: OwnedBoard;
  renaming: boolean;
  onStartRename: () => void;
  onStopRename: () => void;
}) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [accessOpen, setAccessOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const pathname = usePathname();
  const router = useRouter();
  const href = `/boards/${board.id}`;
  const current = pathname === href;
  const label = boardLabel(board.title);
  const {
    register: registerTitle,
    handleSubmit: handleRenameSubmit,
    reset: resetTitle,
    setError: setTitleError,
    setFocus: setTitleFocus,
    formState: { errors: titleErrors, isSubmitting: isRenaming },
  } = useForm<RenameForm>({
    defaultValues: { title: board.title ?? "" },
  });

  // The menu returns focus to "⋯" as it closes. Waiting one frame lets that happen first, then moves focus into the field.
  useEffect(() => {
    if (!renaming) {
      return;
    }
    const frame = requestAnimationFrame(() => {
      setTitleFocus("title");
    });
    return () => cancelAnimationFrame(frame);
  }, [renaming, setTitleFocus]);

  const onRename = handleRenameSubmit(async (values) => {
    try {
      const result = await renameBoard(board.id, values.title);
      if (result?.error) {
        setTitleError("title", { type: "server", message: result.error });
        return;
      }
      onStopRename();
    } catch (error) {
      rethrowNavigationError(error);
      setTitleError("title", {
        type: "server",
        message: ACTION_FAILED_MESSAGE,
      });
    }
  });

  function cancelRename() {
    resetTitle({ title: board.title ?? "" });
    onStopRename();
  }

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
      try {
        const result = await deleteBoard(board.id);
        if (result?.error) {
          setError(result.error);
          return;
        }
        setError(null);
        setDeleteOpen(false);
        if (pathname === href) {
          router.push("/");
        }
      } catch (error) {
        rethrowNavigationError(error);
        setError(ACTION_FAILED_MESSAGE);
      }
    });
  }

  const onAdd = handleSubmit(async (values) => {
    try {
      const result = await shareBoard(board.id, values.username);
      if (result?.error) {
        setFormError("username", { type: "server", message: result.error });
        return;
      }
      reset();
    } catch (error) {
      rethrowNavigationError(error);
      setFormError("username", {
        type: "server",
        message: ACTION_FAILED_MESSAGE,
      });
    }
  });

  function onRemove(memberUserId: number) {
    startTransition(async () => {
      try {
        const result = await revokeBoardShare(board.id, memberUserId);
        if (result?.error) {
          setError(result.error);
          return;
        }
        setError(null);
      } catch (error) {
        rethrowNavigationError(error);
        setError(ACTION_FAILED_MESSAGE);
      }
    });
  }

  return (
    <div data-testid="owned-board" className="flex flex-col gap-1">
      <div className="flex items-center gap-1">
        {renaming ? (
          <form
            noValidate
            onSubmit={onRename}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                cancelRename();
              }
            }}
            data-testid={current ? "current-board" : "rename-form"}
            className={cn(
              "flex min-w-0 flex-1 items-center gap-1",
              current && "rounded-md bg-muted dark:bg-muted/50",
            )}
          >
            <input
              data-testid="rename-title"
              aria-label="Название доски"
              disabled={pending || isRenaming}
              aria-invalid={titleErrors.title ? true : undefined}
              className="min-w-0 flex-1 rounded border border-zinc-300 px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900"
              {...registerTitle("title")}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              data-testid="rename-cancel"
              aria-label="Отмена"
              disabled={pending || isRenaming}
              onClick={cancelRename}
            >
              <XIcon />
            </Button>
            <Button
              type="submit"
              variant="ghost"
              size="icon-sm"
              data-testid="rename-confirm"
              aria-label="Подтвердить"
              disabled={pending || isRenaming}
            >
              <CheckIcon />
            </Button>
          </form>
        ) : (
          <Button
            variant="ghost"
            className={cn(
              "min-w-0 flex-1 justify-start overflow-hidden",
              current && "bg-muted dark:bg-muted/50",
            )}
            data-testid={current ? "current-board" : "board-title"}
            nativeButton={false}
            {...(current ? { "aria-current": "page" } : {})}
            render={<Link href={href} />}
          >
            <TruncatedText text={label} />
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger
            data-testid="board-menu"
            aria-label="Действия с доской"
            className="inline-flex size-8 items-center justify-center rounded-md hover:bg-muted"
          >
            <MoreHorizontalIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              data-testid="board-rename"
              onClick={() => {
                resetTitle({ title: board.title ?? "" });
                onStartRename();
              }}
            >
              Переименовать
            </DropdownMenuItem>
            <DropdownMenuItem
              data-testid="board-delete"
              onClick={() => {
                setError(null);
                setDeleteOpen(true);
              }}
            >
              Удалить
            </DropdownMenuItem>
            <DropdownMenuItem
              data-testid="board-share"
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
      </div>
      {renaming && titleErrors.title?.message && (
        <p data-testid="rename-error" className="text-sm text-red-600">{titleErrors.title.message}</p>
      )}

      <WarningDialog
        open={deleteOpen}
        testId="delete-warning"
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
        <DialogContent data-testid="share-dialog" showCloseButton={false}>
          <DialogHeader className="min-w-0">
            <DialogTitle>Управление доступом</DialogTitle>
            <DialogDescription className="min-w-0">
              <TruncatedText text={label} />
            </DialogDescription>
          </DialogHeader>
          <form noValidate onSubmit={onAdd} className="flex flex-col gap-2">
            <div className="flex gap-2">
              <input
                data-testid="share-username"
                aria-label="Имя пользователя"
                placeholder="Имя пользователя"
                autoComplete="off"
                aria-invalid={errors.username ? true : undefined}
                className="min-w-0 flex-1 rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
                {...register("username")}
              />
              <Button data-testid="share-add" type="submit" disabled={pending || isSubmitting}>
                Добавить
              </Button>
            </div>
            {errors.username?.message && (
              <p data-testid="share-username-error" className="text-sm text-red-600">{errors.username.message}</p>
            )}
          </form>
          {error && <ActionAlert message={error} />}
          <ul className="flex flex-col gap-2">
            {board.members.map((member) => (
              <li
                data-testid="share-member"
                key={member.userId}
                className="flex items-center justify-between gap-2"
              >
                <span className="truncate">{member.username}</span>
                <Button
                  data-testid="share-remove"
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
