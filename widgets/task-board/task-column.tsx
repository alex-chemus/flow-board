"use client";

import Link from "next/link";
import { CollisionPriority } from "@dnd-kit/abstract";
import { useDroppable } from "@dnd-kit/react";
import type { BoardColumnWithTasks } from "@/lib/board-access";
import { TruncatedText } from "@/components/truncated-text";
import { TaskCard } from "@/widgets/task-board/task-card";

export function TaskColumn({
  boardId,
  column,
}: {
  boardId: number;
  column: BoardColumnWithTasks;
}) {
  const { ref } = useDroppable({
    id: `column-${column.id}`,
    collisionPriority: CollisionPriority.Low,
  });

  return (
    <section
      ref={ref}
      data-testid="board-column"
      className="flex h-full w-72 shrink-0 flex-col border-r border-b border-zinc-200 dark:border-zinc-800"
    >
      <h2 className="min-w-0 border-b border-zinc-200 px-3 py-2 text-sm font-medium dark:border-zinc-800">
        <TruncatedText text={column.title} />
      </h2>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2">
        {column.tasks.map((task, index) => (
          <TaskCard
            key={task.id}
            boardId={boardId}
            columnId={column.id}
            task={task}
            index={index}
          />
        ))}
      </div>
      <Link
        href={`/boards/${boardId}/tasks/new?state=${column.id}`}
        data-testid="task-add"
        className="mx-2 mb-2 inline-flex h-7 shrink-0 items-center justify-center rounded-md px-2 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
      >
        Добавить
      </Link>
    </section>
  );
}
