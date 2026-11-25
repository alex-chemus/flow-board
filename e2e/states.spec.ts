import { expect, test, type Page } from "@playwright/test";
import { insertBoard, insertUser, signIn, uniqueName } from "./utils/support";

async function dragRowBefore(page: Page, fromTitle: string, toTitle: string) {
  const dialog = page.getByTestId("edit-states-dialog");
  const from = dialog
    .getByTestId("edit-states-row")
    .filter({ hasText: fromTitle })
    .getByText(fromTitle, { exact: true });
  const to = dialog.getByTestId("edit-states-row").filter({ hasText: toTitle });
  const fromBox = await from.boundingBox();
  const toBox = await to.boundingBox();
  if (!fromBox || !toBox) {
    throw new Error("drag target missing");
  }
  await page.mouse.move(fromBox.x + fromBox.width / 2, fromBox.y + fromBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(toBox.x + toBox.width / 2, toBox.y + 4, { steps: 25 });
  await page.mouse.up();
}

test("author adds states and a member sees the same columns", async ({ page, browser }, info) => {
  const authorId = await insertUser(uniqueName(info, "au"));
  const memberId = await insertUser(uniqueName(info, "me"));
  const title = uniqueName(info, "bd");
  const boardId = await insertBoard(authorId, title, [memberId]);

  await signIn(page.context(), authorId);
  await page.goto(`/boards/${boardId}`);

  const columns = page.getByTestId("board-column");
  await expect(columns).toHaveCount(0);
  await expect(page.getByTestId("board-columns")).toBeVisible();
  await expect(page.getByTestId("add-state")).toBeVisible();
  await page.getByTestId("add-state").hover();
  await expect(page.getByText("Добавить состояние", { exact: true })).toBeVisible();

  await page.getByTestId("add-state").click();
  const dialog = page.getByTestId("add-state-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Добавить состояние" })).toBeVisible();
  await expect(page.getByTestId("add-state-title")).toHaveValue("");
  await expect(columns).toHaveCount(0);

  await page.getByTestId("add-state-title").fill("Черновик");
  await page.getByTestId("add-state-cancel").click();
  await expect(dialog).toHaveCount(0);
  await expect(columns).toHaveCount(0);

  await page.getByTestId("add-state").click();
  await expect(page.getByTestId("add-state-title")).toHaveValue("");
  await page.getByTestId("add-state-submit").click();
  await expect(page.getByTestId("add-state-title-error")).toHaveText("Введите название");

  await page.getByTestId("add-state-title").fill("   ");
  await page.getByTestId("add-state-submit").click();
  await expect(page.getByTestId("add-state-title-error")).toHaveText("Введите название");
  await expect(columns).toHaveCount(0);

  await page.getByTestId("add-state-title").fill("Сделать");
  await page.getByTestId("add-state-submit").click();
  await expect(dialog).toHaveCount(0);
  await expect(columns.locator("h2")).toHaveText(["Сделать"]);

  await page.getByTestId("add-state").click();
  await page.getByTestId("add-state-title").fill("В работе");
  await page.getByTestId("add-state-submit").click();
  await expect(columns.locator("h2")).toHaveText(["Сделать", "В работе"]);

  await page.getByTestId("add-state").click();
  await page.getByTestId("add-state-title").fill(" Сделать ");
  await page.getByTestId("add-state-submit").click();
  await expect(page.getByTestId("add-state-title-error")).toHaveText(
    "Состояние с таким названием уже есть",
  );
  await expect(columns.locator("h2")).toHaveText(["Сделать", "В работе"]);

  await page.getByTestId("add-state-title").fill("Готово");
  await page.getByTestId("add-state-submit").click();
  await page.getByTestId("add-state").click();
  await page.getByTestId("add-state-title").fill("готово");
  await page.getByTestId("add-state-submit").click();
  await page.getByTestId("add-state").click();
  await page.getByTestId("add-state-title").fill("Проверка");
  await page.getByTestId("add-state-title").press("Enter");
  await expect(columns.locator("h2")).toHaveText(["Сделать", "В работе", "Готово", "готово", "Проверка"]);

  const strip = page.getByTestId("board-columns");
  const sidebar = page.getByTestId("sidebar");
  const header = page.getByTestId("board-header");
  const sidebarBefore = await sidebar.boundingBox();
  const headerBefore = await header.boundingBox();
  await strip.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect.poll(async () => strip.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  const sidebarAfter = await sidebar.boundingBox();
  const headerAfter = await header.boundingBox();
  expect(sidebarAfter?.x).toBe(sidebarBefore?.x);
  expect(headerAfter?.x).toBe(headerBefore?.x);

  const memberContext = await browser.newContext();
  await signIn(memberContext, memberId);
  const memberPage = await memberContext.newPage();
  await memberPage.goto(`/boards/${boardId}`);
  await expect(memberPage.getByTestId("add-state")).toHaveCount(0);
  await expect(memberPage.getByTestId("board-column").locator("h2")).toHaveText([
    "Сделать",
    "В работе",
    "Готово",
    "готово",
    "Проверка",
  ]);
  await memberContext.close();
});

test("author reorders columns and a member sees the new order", async ({ page, browser }, info) => {
  const authorId = await insertUser(uniqueName(info, "au"));
  const memberId = await insertUser(uniqueName(info, "me"));
  const boardId = await insertBoard(authorId, uniqueName(info, "bd"), [memberId]);

  await signIn(page.context(), authorId);
  await page.goto(`/boards/${boardId}`);

  const pencil = page.getByTestId("edit-states");
  const plus = page.getByTestId("add-state");
  const columns = page.getByTestId("board-column");
  await expect(pencil).toBeVisible();
  await expect(plus).toBeVisible();
  const pencilBox = await pencil.boundingBox();
  const plusBox = await plus.boundingBox();
  expect(pencilBox && plusBox && pencilBox.x < plusBox.x).toBe(true);

  await pencil.hover();
  await expect(page.getByText("Редактировать", { exact: true })).toBeVisible();

  await pencil.click();
  const dialog = page.getByTestId("edit-states-dialog");
  await expect(dialog.getByRole("heading", { name: "Редактировать" })).toBeVisible();
  await expect(dialog.getByTestId("edit-states-row")).toHaveCount(0);
  await expect(columns).toHaveCount(0);
  await dialog.getByTestId("edit-states-cancel").click();
  await expect(dialog).toHaveCount(0);

  await plus.click();
  await page.getByTestId("add-state-title").fill("Сделать");
  await page.getByTestId("add-state-submit").click();
  await plus.click();
  await page.getByTestId("add-state-title").fill("Готово");
  await page.getByTestId("add-state-submit").click();
  await expect(columns.locator("h2")).toHaveText(["Сделать", "Готово"]);

  await pencil.click();
  await expect(dialog.getByTestId("edit-states-row")).toHaveText(["Сделать", "Готово"]);
  await expect(dialog.getByTestId("edit-states-handle")).toHaveCount(2);
  await expect(columns.locator("h2")).toHaveText(["Сделать", "Готово"]);

  const title = dialog.getByTestId("edit-states-row").filter({ hasText: "Готово" }).getByText("Готово", { exact: true });
  const titleBox = await title.boundingBox();
  if (!titleBox) {
    throw new Error("title missing");
  }
  await page.mouse.move(titleBox.x + titleBox.width / 2, titleBox.y + titleBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(titleBox.x - 80, titleBox.y + titleBox.height / 2, { steps: 12 });
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined)))),
  );
  const clip = await dialog
    .locator('[data-dnd-dragging="true"]')
    .evaluate((element) => getComputedStyle(element).clipPath);
  expect(clip).not.toBe("none");
  await page.mouse.move(titleBox.x + titleBox.width / 2, titleBox.y + titleBox.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(dialog.getByTestId("edit-states-row")).toHaveText(["Сделать", "Готово"]);

  await dragRowBefore(page, "Готово", "Сделать");
  await expect(dialog.getByTestId("edit-states-row")).toHaveText(["Готово", "Сделать"]);
  await expect(columns.locator("h2")).toHaveText(["Сделать", "Готово"]);
  await dialog.getByTestId("edit-states-cancel").click();
  await expect(dialog).toHaveCount(0);
  await expect(columns.locator("h2")).toHaveText(["Сделать", "Готово"]);

  await pencil.click();
  await dragRowBefore(page, "Готово", "Сделать");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(columns.locator("h2")).toHaveText(["Сделать", "Готово"]);

  await pencil.click();
  await dialog.getByTestId("edit-states-save").click();
  await expect(dialog).toHaveCount(0);
  await expect(columns.locator("h2")).toHaveText(["Сделать", "Готово"]);

  await pencil.click();
  await dragRowBefore(page, "Готово", "Сделать");
  await dialog.getByTestId("edit-states-save").click();
  await expect(dialog).toHaveCount(0);
  await expect(columns.locator("h2")).toHaveText(["Готово", "Сделать"]);

  const memberContext = await browser.newContext();
  await signIn(memberContext, memberId);
  const memberPage = await memberContext.newPage();
  await memberPage.goto(`/boards/${boardId}`);
  await expect(memberPage.getByTestId("edit-states")).toHaveCount(0);
  await expect(memberPage.getByTestId("board-column").locator("h2")).toHaveText(["Готово", "Сделать"]);
  await memberContext.close();

  await plus.click();
  await page.getByTestId("add-state-title").fill("Проверка");
  await page.getByTestId("add-state-submit").click();
  await expect(columns.locator("h2")).toHaveText(["Готово", "Сделать", "Проверка"]);
});
