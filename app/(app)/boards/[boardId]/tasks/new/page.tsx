import { forbidden } from "next/navigation";
import { TaskFormDialog } from "@/components/task-form-dialog";
import { readAssigneeOptions, readBoardTags, readBoardWithTasks } from "@/lib/board-access";
import { requireUser } from "@/lib/dal";
import { parseEntityId } from "@/lib/parse-id";

export default async function NewTaskPage({
  params,
  searchParams,
}: {
  params: Promise<{ boardId: string }>;
  searchParams: Promise<{ state?: string | string[] }>;
}) {
  const session = await requireUser();
  const { boardId } = await params;
  const id = parseEntityId(boardId);
  const query = await searchParams;
  const rawState = Array.isArray(query.state) ? query.state[0] : query.state;
  const stateId = parseEntityId(rawState ?? "");
  if (id == null || stateId == null) {
    forbidden();
  }

  const canvas = await readBoardWithTasks(session.userId, id);
  if (!canvas || !canvas.states.some((column) => column.id === stateId)) {
    forbidden();
  }

  const choices = await readAssigneeOptions(session.userId, id, null);
  if (!choices) {
    forbidden();
  }

  const tagCatalog = await readBoardTags(session.userId, id);
  if (!tagCatalog) {
    forbidden();
  }

  return (
    <TaskFormDialog
      mode="create"
      boardId={id}
      stateId={stateId}
      initialTitle=""
      initialDescription=""
      initialAssigneeId={choices.defaultAssigneeId}
      options={choices.options}
      initialTagIds={[]}
      tagCatalog={tagCatalog}
    />
  );
}
