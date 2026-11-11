"use client";

import type { OwnedBoard, SharedBoard } from "@/lib/board-access";
import { Button } from "@/components/ui/button";
import { BoardSection } from "@/app/components/board-sidebar/board-section";
import { OwnedBoardRow } from "@/app/components/board-sidebar/owned-board-row";
import { SharedBoardRow } from "@/app/components/board-sidebar/shared-board-row";

function onCreateClick() {}

export default function BoardSidebar({
  owned,
  shared,
}: {
  owned: OwnedBoard[];
  shared: SharedBoard[];
}) {
  return (
    <aside className="flex w-64 shrink-0 flex-col gap-4 overflow-y-auto border-r border-zinc-200 p-3 dark:border-zinc-800">
      <Button type="button" variant="outline" onClick={onCreateClick}>
        Создать
      </Button>
      <BoardSection heading="Мои доски" empty={owned.length === 0}>
        {owned.map((board) => (
          <OwnedBoardRow key={board.id} board={board} />
        ))}
      </BoardSection>
      <BoardSection heading="Общие" empty={shared.length === 0}>
        {shared.map((board) => (
          <SharedBoardRow key={board.id} board={board} />
        ))}
      </BoardSection>
    </aside>
  );
}
