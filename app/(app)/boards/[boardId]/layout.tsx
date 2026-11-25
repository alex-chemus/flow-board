import type { ReactNode } from "react";
import { forbidden } from "next/navigation";
import { AddStateControl } from "@/components/add-state-control";
import { EditStatesControl } from "@/components/edit-states-control";
import { ShellHeader } from "@/components/shell-header";
import { TaskBoard } from "@/components/task-board";
import { TruncatedText } from "@/components/truncated-text";
import { requireUser } from "@/lib/dal";
import { boardLabel } from "@/lib/board-label";
import { readAccessibleBoard, readBoardWithTasks } from "@/lib/board-access";
import { parseEntityId } from "@/lib/parse-id";

export default async function BoardLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ boardId: string }>;
}) {
  const session = await requireUser();
  const { boardId } = await params;
  const id = parseEntityId(boardId);
  if (id == null) {
    forbidden();
  }

  const accessible = await readAccessibleBoard(session.userId, id);
  if (!accessible) {
    forbidden();
  }

  const canvas = await readBoardWithTasks(session.userId, id);
  if (!canvas) {
    forbidden();
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <ShellHeader testId="board-header" className="shrink-0">
        <h1 className="min-w-0 flex-1 text-sm font-medium">
          <TruncatedText text={boardLabel(accessible.title)} />
        </h1>
        {canvas.isAuthor ? (
          <div className="flex shrink-0 items-center gap-2">
            <EditStatesControl
              boardId={id}
              columns={canvas.states.map((column) => ({
                id: column.id,
                title: column.title,
              }))}
            />
            <AddStateControl
              boardId={id}
              titles={canvas.states.map((column) => column.title)}
            />
          </div>
        ) : null}
      </ShellHeader>
      <TaskBoard boardId={id} states={canvas.states} />
      {children}
    </div>
  );
}
