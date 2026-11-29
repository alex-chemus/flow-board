import { forbidden } from "next/navigation";
import { TaskViewDialog } from "@/components/task-view-dialog";
import { readTask, readTaskComments } from "@/lib/board-access";
import { requireUser } from "@/lib/dal";
import { parseEntityId } from "@/lib/parse-id";

export default async function TaskViewPage({
  params,
}: {
  params: Promise<{ boardId: string; taskId: string }>;
}) {
  const session = await requireUser();
  const { boardId, taskId } = await params;
  const id = parseEntityId(boardId);
  const task = parseEntityId(taskId);
  if (id == null || task == null) {
    forbidden();
  }

  const detail = await readTask(session.userId, id, task);
  if (!detail) {
    forbidden();
  }

  const comments = await readTaskComments(session.userId, id, task);
  if (!comments) {
    forbidden();
  }

  return <TaskViewDialog boardId={id} task={detail} comments={comments} />;
}
