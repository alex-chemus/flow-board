import { forbidden } from "next/navigation";
import { AddStateControl } from "@/components/add-state-control";
import { EditStatesControl } from "@/components/edit-states-control";
import { ShellHeader } from "@/components/shell-header";
import { requireUser } from "@/lib/dal";
import { boardLabel } from "@/lib/board-label";
import { TruncatedText } from "@/components/truncated-text";
import { readAccessibleBoard, readBoardStates } from "@/lib/board-access";
import { POSTGRES_INTEGER_MAX } from "@/lib/constants/postgres";

function parseBoardId(value: string): number | null {
  if (!/^[1-9]\d{0,9}$/.test(value)) {
    return null;
  }
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id > POSTGRES_INTEGER_MAX) {
    return null;
  }
  return id;
}

export default async function BoardPage({
  params,
}: {
  params: Promise<{ boardId: string }>;
}) {
  const session = await requireUser();
  const { boardId } = await params;
  const id = parseBoardId(boardId);
  if (id == null) {
    forbidden();
  }

  const accessible = await readAccessibleBoard(session.userId, id);
  if (!accessible) {
    forbidden();
  }

  const canvas = await readBoardStates(session.userId, id);
  if (!canvas) {
    forbidden();
  }

  return (
    <>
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
      <div
        data-testid="board-columns"
        className="flex min-h-0 min-w-0 flex-1 overflow-x-auto"
      >
        {canvas.states.map((column) => (
          <section
            key={column.id}
            data-testid="board-column"
            className="flex h-full w-72 shrink-0 flex-col border-r border-b border-zinc-200 dark:border-zinc-800"
          >
            <h2 className="min-w-0 border-b border-zinc-200 px-3 py-2 text-sm font-medium dark:border-zinc-800">
              <TruncatedText text={column.title} />
            </h2>
          </section>
        ))}
      </div>
    </>
  );
}
