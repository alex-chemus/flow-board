"use client";

import Link from "next/link";
import { useSortable } from "@dnd-kit/react/sortable";
import type { BoardTaskCard } from "@/lib/board-access";
import { TruncatedText } from "@/components/truncated-text";
import { TagLine } from "@/components/task-tags/tag-line";
import { cn } from "@/lib/utils";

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
    id: `task-${task.id}`,
    index,
    group: `column-${columnId}`,
    type: "task",
  });

  return (
    <Link
      ref={ref}
      href={`/boards/${boardId}/tasks/${task.id}`}
      data-testid="task-card"
      className={cn(
        "flex shrink-0 flex-col justify-center gap-2 rounded-md border border-zinc-200 p-2 dark:border-zinc-800 h-min",
      )}
    >
      <TruncatedText text={task.title} />
      <TruncatedText
        text={assigneeLabel(task)}
        className="text-xs text-zinc-500"
      />
      {task.tags.length > 0 ? <TagLine tags={task.tags} /> : null}
    </Link>
  );
}
