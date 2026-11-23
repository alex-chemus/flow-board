import { expect, test } from "@playwright/test";
import { insertBoard, insertUser, signIn, uniqueName } from "./utils/support";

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
  await expect(columns).toHaveText(["Сделать"]);

  await page.getByTestId("add-state").click();
  await page.getByTestId("add-state-title").fill("В работе");
  await page.getByTestId("add-state-submit").click();
  await expect(columns).toHaveText(["Сделать", "В работе"]);

  await page.getByTestId("add-state").click();
  await page.getByTestId("add-state-title").fill(" Сделать ");
  await page.getByTestId("add-state-submit").click();
  await expect(page.getByTestId("add-state-title-error")).toHaveText(
    "Состояние с таким названием уже есть",
  );
  await expect(columns).toHaveText(["Сделать", "В работе"]);

  await page.getByTestId("add-state-title").fill("Готово");
  await page.getByTestId("add-state-submit").click();
  await page.getByTestId("add-state").click();
  await page.getByTestId("add-state-title").fill("готово");
  await page.getByTestId("add-state-submit").click();
  await page.getByTestId("add-state").click();
  await page.getByTestId("add-state-title").fill("Проверка");
  await page.getByTestId("add-state-title").press("Enter");
  await expect(columns).toHaveText(["Сделать", "В работе", "Готово", "готово", "Проверка"]);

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
  await expect(memberPage.getByTestId("board-column")).toHaveText([
    "Сделать",
    "В работе",
    "Готово",
    "готово",
    "Проверка",
  ]);
  await memberContext.close();
});
