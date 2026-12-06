import { expect, test, type Locator, type Page } from "@playwright/test";
import { boardRow, insertBoard, insertUser, signIn, uniqueName } from "./utils/support";

function column(page: Page, title: string): Locator {
  return page.getByTestId("board-column").filter({ has: page.getByRole("heading", { name: title }) });
}

async function addColumn(page: Page, title: string) {
  await page.getByTestId("add-state").click();
  await page.getByTestId("add-state-title").fill(title);
  await page.getByTestId("add-state-submit").click();
  await expect(page.getByTestId("add-state-dialog")).toHaveCount(0);
}

async function dragCard(page: Page, from: Locator, to: Locator) {
  const fromBox = await from.boundingBox();
  const toBox = await to.boundingBox();
  if (!fromBox || !toBox) {
    throw new Error("drag target missing");
  }
  const saved = page.waitForResponse(
    (response) => response.request().method() === "POST" && response.ok(),
  );
  await page.mouse.move(fromBox.x + fromBox.width / 2, fromBox.y + fromBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(toBox.x + toBox.width / 2, toBox.y + toBox.height / 2, { steps: 25 });
  await page.mouse.up();
  await saved;
  // The card already sits in its new place; wait for dnd-kit to finish the drop
  // animation and remove the drag feedback and placeholder before asserting.
  await expect(
    page.locator("[data-dnd-dragging], [data-dnd-dropping], [data-dnd-placeholder]"),
  ).toHaveCount(0);
}

test("author creates, edits, moves, and deletes tasks", async ({ page }, info) => {
  const authorName = uniqueName(info, "au");
  const authorId = await insertUser(authorName);
  const title = uniqueName(info, "bd");
  const boardId = await insertBoard(authorId, title);

  await signIn(page.context(), authorId);
  await page.goto(`/boards/${boardId}`);
  await addColumn(page, "Сделать");
  await addColumn(page, "Готово");

  const todo = column(page, "Сделать");
  await todo.getByTestId("task-add").click();
  const form = page.getByTestId("task-form");
  await expect(form.getByRole("heading", { name: "Новая задача" })).toBeVisible();
  await expect(page.getByTestId("task-assignee")).toContainText(authorName);
  await page.getByTestId("task-submit").click();
  await expect(page.getByTestId("task-title-error")).toHaveText("Введите название");
  await expect(todo.getByTestId("task-card")).toHaveCount(0);

  await page.getByTestId("task-title").fill("Первая");
  await page.getByTestId("task-submit").click();
  await expect(form).toHaveCount(0);
  await expect(page).toHaveURL(`/boards/${boardId}`);

  await todo.getByTestId("task-add").click();
  await expect(page.getByTestId("task-assignee")).toContainText(authorName);
  await page.getByTestId("task-assignee").click();
  await page.getByRole("option", { name: "Не назначен", exact: true }).click();
  await page.getByTestId("task-title").fill("Вторая");
  await page.getByTestId("task-submit").click();
  await expect(form).toHaveCount(0);

  const cards = todo.getByTestId("task-card");
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText("Первая");
  await expect(cards.nth(0)).toContainText(authorName);
  await expect(cards.nth(1)).toContainText("Вторая");
  await expect(cards.nth(1)).toContainText("Не назначен");

  await cards.nth(0).click();
  await expect(page).toHaveURL(new RegExp(`/boards/${boardId}/tasks/\\d+$`));
  const view = page.getByTestId("task-view");
  await expect(view.getByRole("heading", { name: "Первая" })).toBeVisible();
  await expect(page.getByTestId("task-view-assignee")).toHaveText(authorName);
  await page.getByTestId("task-edit").click();
  await expect(page.getByTestId("task-title")).toHaveValue("Первая");
  await page.getByTestId("task-title").fill("Черновик");
  await page.getByTestId("task-cancel").click();
  await expect(view.getByRole("heading", { name: "Первая" })).toBeVisible();

  await page.getByTestId("task-edit").click();
  await page.getByTestId("task-title").fill("Готовая");
  await page.getByTestId("task-description").fill("Текст");
  await page.getByTestId("task-submit").click();
  await expect(view.getByRole("heading", { name: "Готовая" })).toBeVisible();
  await expect(page.getByTestId("task-view-description")).toHaveText("Текст");
  await page.keyboard.press("Escape");
  await expect(view).toHaveCount(0);
  await expect(todo.getByTestId("task-card").nth(0)).toContainText("Готовая");

  await dragCard(page, todo.getByTestId("task-card").nth(1), todo.getByTestId("task-card").nth(0));
  await expect(todo.getByTestId("task-card").nth(0)).toContainText("Вторая");
  await page.reload();
  await expect(column(page, "Сделать").getByTestId("task-card").nth(0)).toContainText("Вторая");

  const done = column(page, "Готово");
  await dragCard(page, column(page, "Сделать").getByTestId("task-card").nth(0), done);
  await expect(done.getByTestId("task-card")).toContainText("Вторая");
  await expect(column(page, "Сделать").getByTestId("task-card")).toHaveCount(1);

  await column(page, "Сделать").getByTestId("task-card").click();
  await page.getByTestId("task-delete").click();
  await page.getByTestId("task-delete-dialog-cancel").click();
  await expect(page.getByTestId("task-view")).toBeVisible();
  await page.getByTestId("task-delete").click();
  await page.getByTestId("task-delete-dialog-confirm").click();
  await expect(page).toHaveURL(`/boards/${boardId}`);
  await expect(column(page, "Сделать").getByTestId("task-card")).toHaveCount(0);

  await dragCard(page, column(page, "Готово").getByTestId("task-card"), column(page, "Сделать"));
  await expect(column(page, "Сделать").getByTestId("task-card")).toContainText("Вторая");
  await expect(column(page, "Готово").getByTestId("task-card")).toHaveCount(0);
  await page.reload();
  await expect(column(page, "Сделать").getByTestId("task-card")).toContainText("Вторая");

  await page.goto(`/boards/${boardId}/tasks/2147483646`);
  await expect(page.getByTestId("forbidden-page")).toBeVisible();
  await expect(page.getByTestId("board-header")).toHaveCount(0);
});

test("a bystander cannot delete, and a removed assignee shows deleted_user", async ({ page, browser }, info) => {
  const authorName = uniqueName(info, "ow");
  const memberName = uniqueName(info, "as");
  const otherName = uniqueName(info, "ot");
  const authorId = await insertUser(authorName);
  const memberId = await insertUser(memberName);
  const otherId = await insertUser(otherName);
  const title = uniqueName(info, "sh");
  const boardId = await insertBoard(authorId, title, [memberId, otherId]);

  await signIn(page.context(), authorId);
  await page.goto(`/boards/${boardId}`);
  await addColumn(page, "Сделать");
  await column(page, "Сделать").getByTestId("task-add").click();
  await page.getByTestId("task-assignee").click();
  await page.getByRole("option", { name: memberName, exact: true }).click();
  await page.getByTestId("task-title").fill("Чужая");
  await page.getByTestId("task-submit").click();
  await expect(column(page, "Сделать").getByTestId("task-card")).toContainText(memberName);

  const otherContext = await browser.newContext();
  await signIn(otherContext, otherId);
  const other = await otherContext.newPage();
  await other.goto(`/boards/${boardId}`);
  await other.getByTestId("task-card").click();
  await expect(other.getByTestId("task-view")).toBeVisible();
  await expect(other.getByTestId("task-delete")).toHaveCount(0);
  await otherContext.close();

  await boardRow(page, "owned-board", title).getByTestId("board-menu").click();
  await page.getByTestId("board-share").click();
  await page.getByTestId("share-member").filter({ hasText: memberName }).getByTestId("share-remove").click();
  await expect(page.getByTestId("share-member").filter({ hasText: memberName })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(column(page, "Сделать").getByTestId("task-card")).toContainText("deleted_user");
});
