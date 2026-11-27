import { expect, test, type Locator, type Page } from "@playwright/test";
import { insertBoard, insertUser, signIn, uniqueName } from "./utils/support";

function column(page: Page, title: string): Locator {
  return page
    .getByTestId("board-column")
    .filter({ has: page.getByRole("heading", { name: title }) });
}

function card(scope: Locator, title: string): Locator {
  return scope.getByTestId("task-card").filter({ hasText: title });
}

async function addColumn(page: Page, title: string) {
  await page.getByTestId("add-state").click();
  await page.getByTestId("add-state-title").fill(title);
  await page.getByTestId("add-state-submit").click();
  await expect(page.getByTestId("add-state-dialog")).toHaveCount(0);
}

async function addTagToEditor(page: Page, title: string) {
  await page.getByTestId("tag-input").fill(title);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("tag-input")).toHaveValue("");
}

async function createTask(
  page: Page,
  target: Locator,
  title: string,
  tags: string[],
) {
  await target.getByTestId("task-add").click();
  await expect(page.getByTestId("task-form")).toBeVisible();
  await page.getByTestId("task-title").fill(title);
  for (const tagTitle of tags) {
    await addTagToEditor(page, tagTitle);
  }
  await page.getByTestId("task-submit").click();
  await expect(page.getByTestId("task-form")).toHaveCount(0);
}

// Picks a hue on the right side of the wheel (about 90 degrees) for one tag in the open editor.
async function recolorTag(page: Page, tagTitle: string) {
  const chip = page
    .getByTestId("task-tags")
    .getByTestId("task-tag")
    .filter({ hasText: tagTitle });
  await chip.getByTestId("tag-color").click();
  const wheel = page.getByTestId("tag-hue-wheel");
  await expect(wheel).toBeVisible();
  const box = await wheel.boundingBox();
  if (!box) {
    throw new Error("hue wheel has no box");
  }
  // The ring is centered at 64px from the wheel center, so a click there lands on it.
  await page.mouse.click(box.x + box.width * 0.9, box.y + box.height / 2);
  // Clicking the title closes the wheel without closing the dialog.
  await page.getByTestId("task-title").click();
}

test("a new tag is stored on save and a recolor reaches every card", async ({
  page,
}, info) => {
  const authorId = await insertUser(uniqueName(info, "au"));
  const boardId = await insertBoard(authorId, uniqueName(info, "bd"));

  await signIn(page.context(), authorId);
  await page.goto(`/boards/${boardId}`);
  await addColumn(page, "Сделать");
  const todo = column(page, "Сделать");

  await createTask(page, todo, "Первая", ["Релиз"]);
  await expect(card(todo, "Первая")).toContainText("Релиз");

  await todo.getByTestId("task-add").click();
  await page.getByTestId("task-title").fill("Вторая");
  await page.getByTestId("tag-input").fill("  Релиз  ");
  await expect(page.getByTestId("tag-option-new")).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("tag-input")).toHaveValue("");
  await page.getByTestId("task-submit").click();
  await expect(page.getByTestId("task-form")).toHaveCount(0);
  await expect(card(todo, "Вторая").getByTestId("task-tag")).toHaveCount(1);

  await createTask(page, todo, "Третья", ["релиз"]);
  await expect(card(todo, "Третья")).toContainText("релиз");
  await expect(card(todo, "Вторая")).toContainText("Релиз");

  await card(todo, "Первая").click();
  const view = page.getByTestId("task-view");
  const beforeStyle = await view
    .getByTestId("task-view-tags")
    .getByTestId("task-tag")
    .first()
    .getAttribute("style");

  await page.getByTestId("task-edit").click();
  await recolorTag(page, "Релиз");
  await page.getByTestId("task-submit").click();
  await expect(view.getByTestId("task-view-tags")).toBeVisible();
  const chipStyle = () =>
    view
      .getByTestId("task-view-tags")
      .getByTestId("task-tag")
      .first()
      .getAttribute("style");
  await expect.poll(chipStyle).not.toBe(beforeStyle);
  const afterStyle = await chipStyle();

  await page.keyboard.press("Escape");
  await expect(view).toHaveCount(0);
  const secondStyle = await card(todo, "Вторая")
    .getByTestId("task-tag")
    .first()
    .getAttribute("style");
  expect(secondStyle).toBe(afterStyle);
});

test("cancel stores neither a new tag nor a tag color", async ({
  page,
}, info) => {
  const authorId = await insertUser(uniqueName(info, "au"));
  const boardId = await insertBoard(authorId, uniqueName(info, "bd"));

  await signIn(page.context(), authorId);
  await page.goto(`/boards/${boardId}`);
  await addColumn(page, "Сделать");
  const todo = column(page, "Сделать");
  await createTask(page, todo, "Первая", []);

  await card(todo, "Первая").click();
  await page.getByTestId("task-edit").click();
  await addTagToEditor(page, "Черновой");
  await page.getByTestId("task-cancel").click();
  await expect(page.getByTestId("task-view")).toBeVisible();
  await expect(
    page.getByTestId("task-view-tags").getByTestId("task-tag"),
  ).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(page.getByTestId("task-view")).toHaveCount(0);
  await expect(card(todo, "Первая").getByTestId("task-tag")).toHaveCount(0);

  await todo.getByTestId("task-add").click();
  await page.getByTestId("task-title").fill("Вторая");
  await addTagToEditor(page, "Новый");
  await page.getByTestId("task-cancel").click();
  await expect(page.getByTestId("task-form")).toHaveCount(0);

  // The cancelled title was not stored, so it is offered again as a new tag.
  await todo.getByTestId("task-add").click();
  await page.getByTestId("tag-input").fill("Новый");
  await expect(page.getByTestId("tag-option-new")).toBeVisible();
  await page.getByTestId("task-cancel").click();
});

test("tags overflow into an ellipsis whose tooltip lists every tag", async ({
  page,
}, info) => {
  const authorId = await insertUser(uniqueName(info, "au"));
  const boardId = await insertBoard(authorId, uniqueName(info, "bd"));

  await signIn(page.context(), authorId);
  await page.goto(`/boards/${boardId}`);
  await addColumn(page, "Сделать");
  const todo = column(page, "Сделать");

  const tags = [
    "Метка один длинная",
    "Метка два длинная",
    "Метка три длинная",
    "Метка четыре длинная",
  ];
  await createTask(page, todo, "Длинная", tags);

  const more = card(todo, "Длинная").getByTestId("task-tags-more");
  await expect(more).toBeVisible();
  await more.hover();
  const tooltip = page.getByTestId("task-tags-tooltip");
  await expect(tooltip).toBeVisible();
  for (const tagTitle of tags) {
    await expect(tooltip).toContainText(tagTitle);
  }
});

test("a member saves a tag on a task the author created", async ({
  page,
}, info) => {
  const authorId = await insertUser(uniqueName(info, "au"));
  const memberId = await insertUser(uniqueName(info, "mb"));
  const boardId = await insertBoard(authorId, uniqueName(info, "bd"), [
    memberId,
  ]);

  await signIn(page.context(), authorId);
  await page.goto(`/boards/${boardId}`);
  await addColumn(page, "Сделать");
  const todo = column(page, "Сделать");
  await createTask(page, todo, "Общая", []);

  await page.context().clearCookies();
  await signIn(page.context(), memberId);
  await page.goto(`/boards/${boardId}`);
  await card(column(page, "Сделать"), "Общая").click();
  await page.getByTestId("task-edit").click();
  await addTagToEditor(page, "От участника");
  await page.getByTestId("task-submit").click();

  const view = page.getByTestId("task-view");
  await expect(view.getByTestId("task-view-tags")).toContainText(
    "От участника",
  );
  await page.keyboard.press("Escape");
  await expect(card(column(page, "Сделать"), "Общая")).toContainText(
    "От участника",
  );
});

test("unlinking a tag keeps its recolored color for the board", async ({
  page,
}, info) => {
  const authorId = await insertUser(uniqueName(info, "au"));
  const boardId = await insertBoard(authorId, uniqueName(info, "bd"));

  await signIn(page.context(), authorId);
  await page.goto(`/boards/${boardId}`);
  await addColumn(page, "Сделать");
  const todo = column(page, "Сделать");
  await createTask(page, todo, "Первая", ["Релиз"]);

  await card(todo, "Первая").click();
  const view = page.getByTestId("task-view");
  const chipStyle = () =>
    view
      .getByTestId("task-view-tags")
      .getByTestId("task-tag")
      .first()
      .getAttribute("style");
  const originalStyle = await chipStyle();
  await page.getByTestId("task-edit").click();
  await recolorTag(page, "Релиз");
  await page.getByTestId("task-submit").click();
  await expect.poll(chipStyle).not.toBe(originalStyle);
  const recoloredStyle = await chipStyle();
  await page.keyboard.press("Escape");
  await expect(view).toHaveCount(0);

  await card(todo, "Первая").click();
  await page.getByTestId("task-edit").click();
  await page
    .getByTestId("task-tags")
    .getByTestId("task-tag")
    .filter({ hasText: "Релиз" })
    .getByLabel("Убрать тег")
    .click();
  await page.getByTestId("task-submit").click();
  await expect(view).toBeVisible();
  await expect(
    view.getByTestId("task-view-tags").getByTestId("task-tag"),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(view).toHaveCount(0);

  await createTask(page, todo, "Вторая", ["Релиз"]);
  const secondCardChip = card(todo, "Вторая").getByTestId("task-tag");
  await expect(secondCardChip).toHaveCount(1);
  await expect(secondCardChip).toHaveAttribute("style", recoloredStyle ?? "");
});

test("each tag shows its full title on hover", async ({ page }, info) => {
  const authorId = await insertUser(uniqueName(info, "au"));
  const boardId = await insertBoard(authorId, uniqueName(info, "bd"));

  await signIn(page.context(), authorId);
  await page.goto(`/boards/${boardId}`);
  await addColumn(page, "Сделать");
  const todo = column(page, "Сделать");
  const longTitle = "Очень длинное название тега для проверки подсказки";
  await createTask(page, todo, "Первая", [longTitle]);

  await card(todo, "Первая").getByTestId("task-tag").hover();
  await expect(page.getByTestId("task-tag-title")).toHaveText(longTitle);
});

test("tags wrap onto at most two rows and the rest collapse into an ellipsis", async ({
  page,
}, info) => {
  const authorId = await insertUser(uniqueName(info, "au"));
  const boardId = await insertBoard(authorId, uniqueName(info, "bd"));

  await signIn(page.context(), authorId);
  await page.goto(`/boards/${boardId}`);
  await addColumn(page, "Сделать");
  const todo = column(page, "Сделать");
  const tags = [
    "Тег номер один",
    "Тег номер два",
    "Тег номер три",
    "Тег номер четыре",
    "Тег номер пять",
    "Тег номер шесть",
  ];
  await createTask(page, todo, "Длинная", tags);

  const taskCard = card(todo, "Длинная");
  const line = taskCard.getByTestId("task-card-tags");
  const chip = await taskCard.getByTestId("task-tag").first().boundingBox();
  const lineBox = await line.boundingBox();
  // Two chip rows plus the one 4px gap between them.
  expect(lineBox!.height).toBeLessThanOrEqual(2 * chip!.height + 4 + 1);
  await expect(taskCard.getByTestId("task-tags-more")).toBeVisible();
});
