"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  PencilIcon,
  PlusIcon,
  SaveIcon,
  Trash2Icon,
  UserIcon,
} from "lucide-react";
import { createTaskComment, updateTaskComment } from "@/app/actions/comments";
import type { TaskComment } from "@/lib/board-access";
import {
  ACTION_FAILED_MESSAGE,
  rethrowNavigationError,
} from "@/lib/action-error";
import { BLANK_COMMENT } from "@/lib/constants/messages";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import z from "zod";

/**
 * Client-side check for the task comment field. The comment actions in
 * app/actions/comments.ts trim and re-check the text on the server, which stays the
 * boundary that can be trusted.
 */
const commentFormSchema = z.object({
  text: z.string().trim().min(1, BLANK_COMMENT),
});

export type CommentForm = z.infer<typeof commentFormSchema>;

export function TaskComments({
  boardId,
  taskId,
  comments,
  onDelete,
  onError,
}: {
  boardId: number;
  taskId: number;
  comments: TaskComment[];
  onDelete: (commentId: number) => void;
  onError: (message: string | null) => void;
}) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CommentForm>({
    resolver: zodResolver(commentFormSchema),
    defaultValues: { text: "" },
  });

  const editing = editingId !== null;
  const submitLabel = editing ? "Сохранить" : "Добавить";

  // Back to add mode with an empty field. Clears the field error as well.
  function leaveEdit() {
    setEditingId(null);
    reset({ text: "" });
  }

  function startEdit(comment: TaskComment) {
    if (editingId === comment.id) {
      leaveEdit();
      return;
    }
    setEditingId(comment.id);
    reset({ text: comment.text });
  }

  async function onValid({ text }: CommentForm) {
    onError(null);
    try {
      const result =
        editingId === null
          ? await createTaskComment(boardId, taskId, text)
          : await updateTaskComment(boardId, taskId, editingId, text);
      if (result?.error) {
        if (result.reason === "blank_text") {
          setError("text", { type: "server", message: BLANK_COMMENT });
          return;
        }
        onError(result.error);
        return;
      }
      leaveEdit();
    } catch (error) {
      rethrowNavigationError(error);
      onError(ACTION_FAILED_MESSAGE);
    }
  }

  return (
    <section data-testid="task-comments" className="flex flex-col gap-3">
      <form
        noValidate
        onSubmit={handleSubmit(onValid)}
        className="flex flex-col gap-1"
      >
        <div className="flex items-start gap-2">
          <textarea
            data-testid="task-comment-input"
            aria-label="Комментарий"
            rows={2}
            disabled={isSubmitting}
            className="min-h-16 flex-1 rounded-md border bg-transparent px-2 py-1 text-sm outline-none focus-visible:ring-2"
            {...register("text")}
            onKeyDown={(event) => {
              if (event.key === "Escape" && editing) {
                // Leave edit mode only; the view stays open.
                event.preventDefault();
                event.stopPropagation();
                leaveEdit();
              }
            }}
          />
          <TooltipProvider delay={0}>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="submit"
                    size="icon"
                    variant="outline"
                    aria-label={submitLabel}
                    data-testid="task-comment-submit"
                    className="cursor-pointer"
                    disabled={isSubmitting}
                  />
                }
              >
                {editing ? <SaveIcon /> : <PlusIcon />}
              </TooltipTrigger>
              <TooltipContent>{submitLabel}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        {errors.text?.message && (
          <p data-testid="task-comment-error" className="text-sm text-red-600">
            {errors.text.message}
          </p>
        )}
      </form>

      <ul className="flex flex-col gap-2">
        {comments.map((comment) => (
          <li
            key={comment.id}
            data-testid="task-comment"
            data-editing={editingId === comment.id ? "" : undefined}
            className="flex flex-col gap-1 rounded-md border p-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <UserIcon
                  aria-hidden
                  className="size-4 shrink-0 text-zinc-500"
                />
                <span data-testid="task-comment-author" className="truncate">
                  {comment.authorUsername}
                </span>
              </div>
              {comment.canModify ? (
                <TooltipProvider delay={0}>
                  <div className="flex shrink-0 items-center gap-1">
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label="Редактировать"
                            data-testid="task-comment-edit"
                            className="cursor-pointer"
                            onClick={() => startEdit(comment)}
                          />
                        }
                      >
                        <PencilIcon />
                      </TooltipTrigger>
                      <TooltipContent>Редактировать</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label="Удалить"
                            data-testid="task-comment-delete"
                            className="text-red-600 cursor-pointer"
                            onClick={() => onDelete(comment.id)}
                          />
                        }
                      >
                        <Trash2Icon className="text-red-600" />
                      </TooltipTrigger>
                      <TooltipContent>Удалить</TooltipContent>
                    </Tooltip>
                  </div>
                </TooltipProvider>
              ) : null}
            </div>
            <p
              data-testid="task-comment-text"
              className="whitespace-pre-wrap break-words"
            >
              {comment.text}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
