import { expect, test, type Page, type TestInfo } from "@playwright/test";
import {
  commentCount,
  insertBoard,
  insertComment,
  insertState,
  insertTask,
  insertUser,
  signIn,
  uniqueName,
} from "./utils/support";

async function setup(info: TestInfo) {
  const authorName = uniqueName(info, "ca");
  const memberName = uniqueName(info, "cm");
  const authorId = await insertUser(authorName);
  const memberId = await insertUser(memberName);
  const boardId = await insertBoard(authorId, uniqueName(info, "cb"), [
    memberId,
  ]);
  const stateId = await insertState(boardId, "Сделать", 1);
  const taskId = await insertTask(boardId, stateId, authorId, "Задача", 1);
  return { authorName, memberName, authorId, memberId, boardId, taskId };
}

async function addComment(page: Page, text: string) {
  await page.getByTestId("task-comment-input").fill(text);
  await page.getByTestId("task-comment-submit").click();
  await expect(page.getByTestId("task-comment-input")).toHaveValue("");
}

test("member adds comments; newest is first; card and forms stay clean", async ({
  page,
}, info) => {
  const { memberId, memberName, boardId, taskId } = await setup(info);

  await signIn(page.context(), memberId);
  await page.goto(`/boards/${boardId}/tasks/${taskId}`);
  const view = page.getByTestId("task-view");
  await expect(view.getByTestId("task-comments")).toBeVisible();
  await expect(view.getByTestId("task-comment-input")).toBeVisible();
  await expect(view.getByTestId("task-comment")).toHaveCount(0);

  await addComment(page, "Первый");
  await addComment(page, "Второй");
  const rows = view.getByTestId("task-comment");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0).getByTestId("task-comment-text")).toHaveText(
    "Второй",
  );
  await expect(rows.nth(0).getByTestId("task-comment-author")).toHaveText(
    memberName,
  );

  await page.goto(`/boards/${boardId}`);
  await expect(page.getByTestId("task-card")).toHaveCount(1);
  await expect(page.getByTestId("task-card")).not.toContainText("Первый");

  await page.goto(`/boards/${boardId}/tasks/${taskId}/edit`);
  await expect(page.getByTestId("task-form")).toBeVisible();
  await expect(page.getByTestId("task-comments")).toHaveCount(0);
});

test("only the comment author sees edit and delete", async ({ page }, info) => {
  const { authorId, memberId, boardId, taskId } = await setup(info);
  await insertComment(taskId, memberId, "От участника");

  await signIn(page.context(), authorId);
  await page.goto(`/boards/${boardId}/tasks/${taskId}`);
  const row = page.getByTestId("task-view").getByTestId("task-comment");
  await expect(row).toHaveCount(1);
  await expect(row.getByTestId("task-comment-edit")).toHaveCount(0);
  await expect(row.getByTestId("task-comment-delete")).toHaveCount(0);

  await signIn(page.context(), memberId);
  await page.goto(`/boards/${boardId}/tasks/${taskId}`);
  await expect(row.getByTestId("task-comment-edit")).toBeVisible();
  await expect(row.getByTestId("task-comment-delete")).toBeVisible();
});

test("edit uses the shared field; Escape and the same pencil discard; blank is refused", async ({
  page,
}, info) => {
  const { memberId, boardId, taskId } = await setup(info);
  await insertComment(taskId, memberId, "Старый");

  await signIn(page.context(), memberId);
  await page.goto(`/boards/${boardId}/tasks/${taskId}`);
  const view = page.getByTestId("task-view");
  const row = view.getByTestId("task-comment");
  const input = page.getByTestId("task-comment-input");
  const submit = page.getByTestId("task-comment-submit");

  await row.getByTestId("task-comment-edit").click();
  await expect(input).toHaveValue("Старый");
  await expect(submit).toHaveAttribute("aria-label", "Сохранить");

  await input.fill("Новый");
  await expect(row.getByTestId("task-comment-text")).toHaveText("Старый");
  await submit.click();
  await expect(row.getByTestId("task-comment-text")).toHaveText("Новый");
  await expect(input).toHaveValue("");
  await expect(submit).toHaveAttribute("aria-label", "Добавить");

  await row.getByTestId("task-comment-edit").click();
  await input.fill("Черновик");
  await page.keyboard.press("Escape");
  await expect(view).toBeVisible();
  await expect(input).toHaveValue("");
  await expect(row.getByTestId("task-comment-text")).toHaveText("Новый");

  await row.getByTestId("task-comment-edit").click();
  await input.fill("Черновик 2");
  await row.getByTestId("task-comment-edit").click();
  await expect(input).toHaveValue("");
  await expect(row.getByTestId("task-comment-text")).toHaveText("Новый");

  await row.getByTestId("task-comment-edit").click();
  await input.fill("   ");
  await submit.click();
  await expect(page.getByTestId("task-comment-error")).toHaveText(
    "Введите комментарий",
  );
  await expect(page.getByTestId("action-alert")).toHaveCount(0);
  await expect(row.getByTestId("task-comment-text")).toHaveText("Новый");
});

test("delete asks first and removes only on confirm", async ({
  page,
}, info) => {
  const { authorId, boardId, taskId } = await setup(info);
  await insertComment(taskId, authorId, "Удалить меня");

  await signIn(page.context(), authorId);
  await page.goto(`/boards/${boardId}/tasks/${taskId}`);
  const view = page.getByTestId("task-view");
  const row = view.getByTestId("task-comment");

  await row.getByTestId("task-comment-delete").click();
  await expect(page.getByTestId("comment-delete-dialog")).toBeVisible();
  await page.getByTestId("comment-delete-dialog-cancel").click();
  await expect(page.getByTestId("comment-delete-dialog")).toHaveCount(0);
  await expect(row).toHaveCount(1);

  await row.getByTestId("task-comment-delete").click();
  await page.getByTestId("comment-delete-dialog-confirm").click();
  await expect(row).toHaveCount(0);
  await expect(view).toBeVisible();
  await expect.poll(() => commentCount(taskId)).toBe(0);
});

test("line breaks are kept, surrounding spaces are removed, and the comment survives a refresh", async ({
  page,
}, info) => {
  const { authorId, boardId, taskId } = await setup(info);

  await signIn(page.context(), authorId);
  await page.goto(`/boards/${boardId}/tasks/${taskId}`);
  await addComment(page, "  строка1\nстрока2  ");

  await page.reload();
  const text = page.getByTestId("task-view").getByTestId("task-comment-text");
  await expect(text).toHaveCount(1);
  expect(await text.textContent()).toBe("строка1\nстрока2");
});

test("board author adds a comment and a tall view scrolls as one region", async ({
  page,
}, info) => {
  const { authorId, boardId, taskId } = await setup(info);
  for (let index = 1; index <= 30; index += 1) {
    await insertComment(taskId, authorId, `Комментарий ${index}`);
  }

  await signIn(page.context(), authorId);
  await page.goto(`/boards/${boardId}/tasks/${taskId}`);
  const view = page.getByTestId("task-view");
  await expect(view.getByTestId("task-comment")).toHaveCount(30);

  await addComment(page, "От автора");
  await expect(view.getByTestId("task-comment")).toHaveCount(31);
  await expect(
    view.getByTestId("task-comment").nth(0).getByTestId("task-comment-text"),
  ).toHaveText("От автора");

  const scroll = view.getByTestId("task-view-scroll");
  const layout = await scroll.evaluate((element) => ({
    overflowY: getComputedStyle(element).overflowY,
    scrolls: element.scrollHeight > element.clientHeight,
  }));
  expect(layout).toEqual({ overflowY: "auto", scrolls: true });

  // The popup clips its rounded corners; the scrollbar must stay inside its box.
  const bounds = await view.evaluate((popup) => {
    const scrollBox = popup.querySelector('[data-testid="task-view-scroll"]');
    const outer = popup.getBoundingClientRect();
    const inner = scrollBox!.getBoundingClientRect();
    return {
      overflow: getComputedStyle(popup).overflow,
      insideRight: inner.right <= outer.right,
      insideBottom: inner.bottom <= outer.bottom,
    };
  });
  expect(bounds).toEqual({
    overflow: "hidden",
    insideRight: true,
    insideBottom: true,
  });

  const list = await view
    .getByTestId("task-comments")
    .locator("ul")
    .evaluate((element) => getComputedStyle(element).overflowY);
  expect(["visible", "hidden"]).toContain(list);
});

test("deleting the task removes its comments", async ({ page }, info) => {
  const { authorId, boardId, taskId } = await setup(info);
  await insertComment(taskId, authorId, "Уйдёт вместе с задачей");

  await signIn(page.context(), authorId);
  await page.goto(`/boards/${boardId}/tasks/${taskId}`);
  await page.getByTestId("task-delete").click();
  await page.getByTestId("task-delete-dialog-confirm").click();
  await expect(page).toHaveURL(`/boards/${boardId}`);
  await expect.poll(() => commentCount(taskId)).toBe(0);
});
