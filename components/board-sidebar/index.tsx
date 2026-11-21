"use client";

import { useState } from "react";
import type { OwnedBoard, SharedBoard } from "@/lib/board-access";
import { Button } from "@/components/ui/button";
import { BoardSection } from "@/components/board-sidebar/board-section";
import { CreateBoardDialog } from "@/components/board-sidebar/create-board-dialog";
import { OwnedBoardRow } from "@/components/board-sidebar/owned-board-row";
import { SharedBoardRow } from "@/components/board-sidebar/shared-board-row";

export default function BoardSidebar({
  owned,
  shared,
}: {
  owned: OwnedBoard[];
  shared: SharedBoard[];
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [renamingBoardId, setRenamingBoardId] = useState<number | null>(null);

  function stopRenaming(boardId: number) {
    setRenamingBoardId((current) => (current === boardId ? null : current));
  }

  return (
    <aside
      data-testid="sidebar"
      className="flex w-64 shrink-0 flex-col gap-4 overflow-y-auto border-r border-zinc-200 p-3 dark:border-zinc-800"
    >
      <Button data-testid="create-board" type="button" variant="outline" onClick={() => setCreateOpen(true)}>
        Создать
      </Button>
      <CreateBoardDialog open={createOpen} onOpenChange={setCreateOpen} />
      <BoardSection heading="Мои доски" empty={owned.length === 0} testId="owned-section" emptyTestId="owned-empty">
        {owned.map((board) => (
          <OwnedBoardRow
            key={board.id}
            board={board}
            renaming={renamingBoardId === board.id}
            onStartRename={() => setRenamingBoardId(board.id)}
            onStopRename={() => stopRenaming(board.id)}
          />
        ))}
      </BoardSection>
      <BoardSection heading="Общие" empty={shared.length === 0} testId="shared-section" emptyTestId="shared-empty">
        {shared.map((board) => (
          <SharedBoardRow key={board.id} board={board} />
        ))}
      </BoardSection>
    </aside>
  );
}
