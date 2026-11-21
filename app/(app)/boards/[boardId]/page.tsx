import { forbidden } from "next/navigation";
import { ShellHeader } from "@/components/shell-header";
import { requireUser } from "@/lib/dal";
import { boardLabel } from "@/lib/board-label";
import { TruncatedText } from "@/components/truncated-text";
import { readAccessibleBoard } from "@/lib/board-access";

const MAX_BOARD_ID = 2147483647;

function parseBoardId(value: string): number | null {
  if (!/^[1-9]\d{0,9}$/.test(value)) {
    return null;
  }
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id > MAX_BOARD_ID) {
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

  return (
    <>
      <ShellHeader testId="board-header">
        <h1 className="min-w-0 w-full text-sm font-medium">
          <TruncatedText text={boardLabel(accessible.title)} />
        </h1>
      </ShellHeader>
      <div className="flex-1" />
    </>
  );
}
