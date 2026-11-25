"use client";

import Link from "next/link";
import { useSortable } from "@dnd-kit/react/sortable";
import type { BoardTaskCard } from "@/lib/board-access";
import { TruncatedText } from "@/components/truncated-text";

function assigneeLabel(task: BoardTaskCard): string {
  return task.assigneeUsername ?? "Не назначен";
}

export function TaskCard({
  boardId,
  columnId,
  task,
  index,
}: {
  boardId: number;
  columnId: number;
  task: BoardTaskCard;
  index: number;
}) {
  const { ref } = useSortable({
    id: task.id,
    index,
    group: columnId,
    type: "task",
  });

  return (
    <Link
      ref={ref}
      href={`/boards/${boardId}/tasks/${task.id}`}
      data-testid="task-card"
      className="flex h-16 shrink-0 flex-col justify-center gap-0.5 rounded-md border border-zinc-200 px-2 dark:border-zinc-800"
    >
      <TruncatedText text={task.title} />
      <TruncatedText text={assigneeLabel(task)} className="text-xs text-zinc-500" />
    </Link>
  );
}
