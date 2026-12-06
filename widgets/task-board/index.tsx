"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ComponentProps,
} from "react";
import { flushSync } from "react-dom";
import { DragDropProvider, useDragDropMonitor } from "@dnd-kit/react";
import { isSortable } from "@dnd-kit/react/sortable";
import { PointerActivationConstraints, PointerSensor } from "@dnd-kit/dom";
import { moveTasks, type TaskColumnOrder } from "@/app/actions/tasks";
import type { BoardColumnWithTasks } from "@/lib/board-access";
import {
  ACTION_FAILED_MESSAGE,
  rethrowNavigationError,
} from "@/lib/action-error";
import { ActionAlert } from "@/components/ui/alert";
import { TaskColumn } from "@/widgets/task-board/task-column";

const dragSensors = [
  PointerSensor.configure({
    activationConstraints: [
      new PointerActivationConstraints.Distance({ value: 8 }),
    ],
  }),
];

function clipDraggingCard(dragged: { current: HTMLElement | null }) {
  const board = document.querySelector<HTMLElement>(
    '[data-testid="board-columns"]',
  );
  const card = document.querySelector<HTMLElement>("[data-dnd-dragging]");
  if (!board || !card) {
    return;
  }
  dragged.current = card;
  const bounds = board.getBoundingClientRect();
  const item = card.getBoundingClientRect();
  const top = Math.max(0, bounds.top - item.top);
  const right = Math.max(0, item.right - bounds.right);
  const bottom = Math.max(0, item.bottom - bounds.bottom);
  const left = Math.max(0, bounds.left - item.left);
  card.style.clipPath =
    top || right || bottom || left
      ? `inset(${top}px ${right}px ${bottom}px ${left}px)`
      : "";
}

function clearDraggingClip(dragged: { current: HTMLElement | null }) {
  dragged.current?.style.removeProperty("clip-path");
  dragged.current = null;
}

function insertAt(
  columns: BoardColumnWithTasks[],
  sourceId: number,
  groupId: number,
  index: number,
): BoardColumnWithTasks[] {
  const sourceColumn = columns.find((column) =>
    column.tasks.some((task) => task.id === sourceId),
  );
  const task = sourceColumn?.tasks.find((item) => item.id === sourceId);
  if (!sourceColumn || !task) {
    return columns;
  }

  if (sourceColumn.id === groupId) {
    const from = sourceColumn.tasks.findIndex((item) => item.id === sourceId);
    if (from === index) {
      return columns;
    }
    const tasks = [...sourceColumn.tasks];
    const [item] = tasks.splice(from, 1);
    tasks.splice(index, 0, item);
    return columns.map((column) =>
      column.id === groupId ? { ...column, tasks } : column,
    );
  }

  const without = columns.map((column) => ({
    ...column,
    tasks: column.tasks.filter((item) => item.id !== sourceId),
  }));
  return without.map((column) => {
    if (column.id !== groupId) {
      return column;
    }
    const tasks = [...column.tasks];
    tasks.splice(Math.min(index, tasks.length), 0, task);
    return { ...column, tasks };
  });
}

type DropEvent = Parameters<
  NonNullable<ComponentProps<typeof DragDropProvider>["onDragEnd"]>
>[0];

function taskIdFromDragId(id: string | number): number | null {
  if (typeof id !== "string" || !id.startsWith("task-")) {
    return null;
  }
  const value = Number(id.slice("task-".length));
  return Number.isInteger(value) ? value : null;
}

function columnIdFromDragId(id: string | number | undefined): number | null {
  if (typeof id !== "string" || !id.startsWith("column-")) {
    return null;
  }
  const value = Number(id.slice("column-".length));
  return Number.isInteger(value) ? value : null;
}

function nextColumnsForDrop(
  event: DropEvent,
  columns: BoardColumnWithTasks[],
): BoardColumnWithTasks[] | null {
  const source = event.operation.source;
  const target = event.operation.target;
  if (!source || !isSortable(source)) {
    return null;
  }
  const sourceId = taskIdFromDragId(source.id);
  if (sourceId == null) {
    return null;
  }
  let groupId = columnIdFromDragId(source.group);
  let index = source.index;
  if (target && isSortable(target) && target.id !== source.id) {
    const targetGroup = columnIdFromDragId(target.group);
    const column = columns.find((item) => item.id === targetGroup);
    if (column && targetGroup !== groupId) {
      const pointerY = event.operation.position.current.y;
      const centerY = target.shape?.center.y;
      const below =
        centerY != null && Math.round(pointerY) > Math.round(centerY);
      groupId = column.id;
      index = Math.min(target.index + (below ? 1 : 0), column.tasks.length);
    }
  } else if (target && !isSortable(target)) {
    const columnId = columnIdFromDragId(target.id);
    const column = columns.find((item) => item.id === columnId);
    if (column) {
      groupId = column.id;
      index = column.tasks.length;
    }
  }
  if (groupId == null) {
    return null;
  }
  return insertAt(columns, sourceId, groupId, index);
}

function sameOrder(
  left: BoardColumnWithTasks[],
  right: BoardColumnWithTasks[],
): boolean {
  return left.every((column, columnIndex) => {
    const other = right[columnIndex];
    return (
      other != null &&
      column.id === other.id &&
      column.tasks.length === other.tasks.length &&
      column.tasks.every(
        (task, taskIndex) => task.id === other.tasks[taskIndex]?.id,
      )
    );
  });
}

function BlockCrossColumnOptimisticMove() {
  useDragDropMonitor({
    onDragOver(event) {
      const { source, target } = event.operation;
      if (
        isSortable(source) &&
        isSortable(target) &&
        source.group !== target.group
      ) {
        event.preventDefault();
      }
    },
  });
  return null;
}

export function TaskBoard({
  boardId,
  states,
}: {
  boardId: number;
  states: BoardColumnWithTasks[];
}) {
  // The drop animation starts right after dragend, so the new order must be in
  // the DOM before it runs. onDragEnd calls event.suspend() to hold the animation,
  // flushSync commits the new order synchronously, and resume() lets the animation
  // land on the card's new place. Do not set this state with useOptimistic: its
  // revert cancels the animation and leaves data-dnd-dragging in the DOM.
  // A new states prop replaces the pending order during render.
  const [pending, setPending] = useState<BoardColumnWithTasks[] | null>(null);
  const [renderedStates, setRenderedStates] = useState(states);
  const [alertError, setAlertError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const clipFrame = useRef<number | null>(null);
  const draggedCard = useRef<HTMLElement | null>(null);

  useEffect(() => {
    return () => {
      if (clipFrame.current != null) {
        cancelAnimationFrame(clipFrame.current);
      }
      clearDraggingClip(draggedCard);
    };
  }, []);

  if (states !== renderedStates) {
    setRenderedStates(states);
    setPending(null);
  }
  const columns = pending ?? states;

  function stopClipping() {
    if (clipFrame.current != null) {
      cancelAnimationFrame(clipFrame.current);
      clipFrame.current = null;
    }
    clearDraggingClip(draggedCard);
  }

  function watchClip() {
    clipDraggingCard(draggedCard);
    clipFrame.current = requestAnimationFrame(watchClip);
  }

  function persist(next: BoardColumnWithTasks[]) {
    const orders: TaskColumnOrder[] = next.map((column) => ({
      stateId: column.id,
      taskIds: column.tasks.map((task) => task.id),
    }));
    startTransition(async () => {
      try {
        const result = await moveTasks(boardId, orders);
        if (result?.error) {
          setPending(null);
          setAlertError(result.error);
          return;
        }
        setAlertError(null);
      } catch (error) {
        rethrowNavigationError(error);
        setPending(null);
        setAlertError(ACTION_FAILED_MESSAGE);
      }
    });
  }

  return (
    <>
      {alertError && (
        <div className="px-3 pt-3">
          <ActionAlert message={alertError} />
        </div>
      )}
      <DragDropProvider
        sensors={dragSensors}
        onDragStart={() => {
          stopClipping();
          watchClip();
        }}
        onDragEnd={(event) => {
          stopClipping();
          const suspension = event.suspend();
          try {
            const next = nextColumnsForDrop(event, columns);
            if (next && !sameOrder(columns, next)) {
              flushSync(() => setPending(next));
              persist(next);
            }
          } finally {
            suspension.resume();
          }
        }}
      >
        <BlockCrossColumnOptimisticMove />
        <div
          data-testid="board-columns"
          className="flex min-h-0 min-w-0 flex-1 overflow-x-auto"
        >
          {columns.map((column) => (
            <TaskColumn key={column.id} boardId={boardId} column={column} />
          ))}
        </div>
      </DragDropProvider>
    </>
  );
}
