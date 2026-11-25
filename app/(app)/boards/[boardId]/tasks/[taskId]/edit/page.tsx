import { forbidden } from "next/navigation";
import { TaskFormDialog } from "@/components/task-form-dialog";
import { readAssigneeOptions, readTask } from "@/lib/board-access";
import { requireUser } from "@/lib/dal";
import { parseEntityId } from "@/lib/parse-id";

export default async function EditTaskPage({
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

  const choices = await readAssigneeOptions(session.userId, id, detail.assigneeId);
  if (!choices) {
    forbidden();
  }

  return (
    <TaskFormDialog
      mode="edit"
      boardId={id}
      taskId={detail.id}
      initialTitle={detail.title}
      initialDescription={detail.description ?? ""}
      initialAssigneeId={detail.assigneeId}
      options={choices.options}
    />
  );
}
