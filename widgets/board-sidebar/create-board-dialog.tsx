"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { createBoard, lookupShareUsername } from "@/app/actions/boards";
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

type AddMemberForm = {
  username: string;
};

const ALREADY_HAS_ACCESS = "Уже есть доступ";

export function CreateBoardDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [title, setTitle] = useState("");
  const [members, setMembers] = useState<string[]>([]);
  const [createError, setCreateError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    reset,
    setError: setFormError,
    formState: { errors, isSubmitting },
  } = useForm<AddMemberForm>({
    defaultValues: { username: "" },
  });
  const busy = pending || isSubmitting;

  function clearDraft() {
    setTitle("");
    setMembers([]);
    setCreateError(null);
    reset();
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      clearDraft();
    }
    onOpenChange(next);
  }

  const onAdd = handleSubmit(async (values) => {
    const username = values.username.trim();
    if (members.includes(username)) {
      setFormError("username", { type: "duplicate", message: ALREADY_HAS_ACCESS });
      return;
    }

    try {
      const result = await lookupShareUsername(values.username);
      if ("error" in result) {
        setFormError("username", { type: "server", message: result.error });
        return;
      }

      setMembers((current) => [...current, result.username]);
      reset();
    } catch (error) {
      rethrowNavigationError(error);
      setFormError("username", { type: "server", message: ACTION_FAILED_MESSAGE });
    }
  });

  function onCreate() {
    setCreateError(null);
    startTransition(async () => {
      try {
        const result = await createBoard(title, members);
        if (result?.error) {
          setCreateError(result.error);
          return;
        }
        handleOpenChange(false);
      } catch (error) {
        rethrowNavigationError(error);
        setCreateError(ACTION_FAILED_MESSAGE);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent data-testid="create-board-dialog" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Создать доску</DialogTitle>
        </DialogHeader>
        <input
          aria-label="Название"
          data-testid="create-board-title"
          placeholder="Название"
          value={title}
          autoComplete="off"
          onChange={(event) => setTitle(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
            }
          }}
          className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
        <form noValidate onSubmit={onAdd} className="flex flex-col gap-2">
          <div className="flex gap-2">
            <input
              aria-label="Имя пользователя"
              data-testid="create-board-username"
              placeholder="Имя пользователя"
              autoComplete="off"
              aria-invalid={errors.username ? true : undefined}
              className="min-w-0 flex-1 rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
              {...register("username")}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
            />
            <Button data-testid="create-board-add" type="submit" disabled={busy}>
              Добавить
            </Button>
          </div>
          {errors.username?.message && (
            <p data-testid="create-board-username-error" className="text-sm text-red-600">{errors.username.message}</p>
          )}
        </form>
        {createError && <ActionAlert message={createError} />}
        <ul className="flex flex-col gap-2">
          {members.map((username) => (
            <li data-testid="create-board-member" key={username} className="flex items-center justify-between gap-2">
              <span className="truncate">{username}</span>
              <Button
                data-testid="create-board-remove"
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setMembers((current) => current.filter((member) => member !== username))
                }
              >
                Удалить
              </Button>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button data-testid="create-board-cancel" type="button" variant="outline" onClick={() => handleOpenChange(false)}>
            Отмена
          </Button>
          <Button data-testid="create-board-submit" type="button" disabled={busy} onClick={onCreate}>
            Создать
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
