"use client";

import { useState } from "react";
import type { OwnedBoard, SharedBoard } from "@/lib/board-access";
import { Accordion } from "@/components/ui/accordion";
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
      className="flex h-full min-h-0 w-64 shrink-0 flex-col gap-4 overflow-hidden border-r border-zinc-200 p-3 dark:border-zinc-800"
    >
      <Button
        data-testid="create-board"
        type="button"
        variant="outline"
        className="shrink-0"
        onClick={() => setCreateOpen(true)}
      >
        Создать
      </Button>
      <CreateBoardDialog open={createOpen} onOpenChange={setCreateOpen} />
      <Accordion multiple defaultValue={["owned", "shared"]} className="min-h-0 flex-1 gap-4">
        <BoardSection
          value="owned"
          heading="Мои доски"
          empty={owned.length === 0}
          testId="owned-section"
          emptyTestId="owned-empty"
          triggerTestId="owned-section-trigger"
          listTestId="owned-section-list"
        >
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
        <BoardSection
          value="shared"
          heading="Общие"
          empty={shared.length === 0}
          testId="shared-section"
          emptyTestId="shared-empty"
          triggerTestId="shared-section-trigger"
          listTestId="shared-section-list"
        >
          {shared.map((board) => (
            <SharedBoardRow key={board.id} board={board} />
          ))}
        </BoardSection>
      </Accordion>
    </aside>
  );
}
