"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { MoreHorizontalIcon } from "lucide-react";
import { leaveBoard } from "@/app/actions/boards";
import {
  ACTION_FAILED_MESSAGE,
  rethrowNavigationError,
} from "@/lib/action-error";
import { boardLabel } from "@/lib/board-label";
import { cn } from "@/lib/utils";
import type { SharedBoard } from "@/lib/board-access";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { WarningDialog } from "@/components/board-sidebar/warning-dialog";
import { TruncatedText } from "@/components/truncated-text";

export function SharedBoardRow({ board }: { board: SharedBoard }) {
  const pathname = usePathname();
  const router = useRouter();
  const href = `/boards/${board.id}`;
  const current = pathname === href;
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function confirmLeave() {
    startTransition(async () => {
      try {
        const result = await leaveBoard(board.id);
        if (result?.error) {
          setError(result.error);
          return;
        }
        setError(null);
        setLeaveOpen(false);
        if (pathname === href) {
          router.push("/");
        }
      } catch (error) {
        rethrowNavigationError(error);
        setError(ACTION_FAILED_MESSAGE);
      }
    });
  }

  return (
    <div data-testid="shared-board" className="flex items-center gap-1">
      <Button
        variant="ghost"
        className={cn(
          "min-w-0 flex-1 justify-start overflow-hidden",
          current && "bg-muted dark:bg-muted/50",
        )}
        data-testid={current ? "current-board" : "board-title"}
        nativeButton={false}
        {...(current ? { "aria-current": "page" } : {})}
        render={<Link href={href} />}
      >
        <TruncatedText text={boardLabel(board.title)} />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          data-testid="board-menu"
          aria-label="Действия с доской"
          className="inline-flex size-8 items-center justify-center rounded-md hover:bg-muted"
        >
          <MoreHorizontalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            data-testid="board-leave"
            onClick={() => {
              setError(null);
              setLeaveOpen(true);
            }}
          >
            Покинуть доску
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <WarningDialog
        open={leaveOpen}
        testId="leave-warning"
        title="Покинуть доску"
        description="Вы потеряете доступ к этой доске. Доска останется у автора и остальных участников."
        confirmLabel="Покинуть"
        pending={pending}
        error={error}
        onOpenChange={(open) => {
          setLeaveOpen(open);
          if (!open) {
            setError(null);
          }
        }}
        onConfirm={confirmLeave}
      />
    </div>
  );
}
