import type { ReactNode } from "react";
import BoardSidebar from "@/components/board-sidebar";
import { requireUser } from "@/lib/dal";
import { listVisibleBoards } from "@/lib/board-access";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await requireUser();
  const boards = await listVisibleBoards(session.userId);

  return (
    <div className="flex min-h-0 flex-1">
      <BoardSidebar owned={boards.owned} shared={boards.shared} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">{children}</div>
    </div>
  );
}
