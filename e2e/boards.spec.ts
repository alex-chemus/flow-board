import { expect, test, type Page } from "@playwright/test";
import { USER_NOT_FOUND } from "@/lib/constants/messages";
import { boardRow, insertBoard, insertUser, signIn, uniqueName, userId } from "./utils/support";

async function asAdmin(page: Page) {
  await signIn(page.context(), await userId("admin"));
  await page.goto("/");
}

test("home has no open board and the chosen row is the only highlight", async ({ page, browser }, info) => {
  await asAdmin(page);
  await expect(page.getByTestId("home-prompt")).toHaveText(
    "Выберите или создайте доску, чтобы начать работать",
  );
  await expect(page.getByTestId("app-header")).toBeVisible();
  await expect(page.getByTestId("sidebar")).toBeVisible();
  await expect(page.getByTestId("board-header")).toHaveCount(0);
  await expect(page.getByTestId("current-board")).toHaveCount(0);
  await expect(page.getByTestId("shared-empty")).toHaveText("Нет досок");

  const admin = await userId("admin");
  const first = uniqueName(info, "a");
  const second = uniqueName(info, "b");
  await insertBoard(admin, first);
  await insertBoard(admin, second);
  await page.reload();

  const owned = page.getByTestId("owned-section").getByTestId("owned-board");
  const texts = await owned.allTextContents();
  expect(texts.findIndex((text) => text.includes(second))).toBeLessThan(
    texts.findIndex((text) => text.includes(first)),
  );

  await boardRow(page, "owned-board", first).getByTestId("board-title").click();
  await expect(page.getByTestId("current-board")).toHaveCount(1);
  await expect(page.getByTestId("current-board")).toContainText(first);

  await boardRow(page, "owned-board", second).getByTestId("board-title").click();
  await expect(page.getByTestId("current-board")).toHaveCount(1);
  await expect(page.getByTestId("current-board")).toContainText(second);

  const memberName = uniqueName(info, "m");
  const memberId = await insertUser(memberName);
  const sharedTitle = uniqueName(info, "s");
  await insertBoard(admin, sharedTitle, [memberId]);
  const memberContext = await browser.newContext();
  await signIn(memberContext, memberId);
  const member = await memberContext.newPage();
  await member.goto("/");
  await boardRow(member, "shared-board", sharedTitle).getByTestId("board-title").click();
  await expect(member.getByTestId("current-board")).toHaveCount(1);
  await expect(member.getByTestId("current-board")).toContainText(sharedTitle);
  await expect(member.getByTestId("owned-section")).not.toContainText(sharedTitle);
  await memberContext.close();

  const freshContext = await browser.newContext();
  await signIn(freshContext, await insertUser(uniqueName(info, "e")));
  const fresh = await freshContext.newPage();
  await fresh.goto("/");
  await expect(fresh.getByTestId("owned-empty")).toHaveText("Нет досок");
  await expect(fresh.getByTestId("current-board")).toHaveCount(0);
  await freshContext.close();
});

test("creation dialog stages members and stores the trimmed title", async ({ page, browser }, info) => {
  await asAdmin(page);
  await page.getByTestId("create-board").click();
  await expect(page.getByTestId("create-board-dialog")).toBeVisible();
  await expect(page).toHaveURL(/\/$/);

  const titled = uniqueName(info, "t");
  await page.getByTestId("create-board-title").fill(` ${titled} `);
  await page.getByTestId("create-board-title").press("Enter");
  await expect(page.getByTestId("create-board-dialog")).toBeVisible();
  await expect(page).toHaveURL(/\/$/);

  const exact = uniqueName(info, "x");
  const second = uniqueName(info, "y");
  const dropped = uniqueName(info, "z");
  await insertUser(exact);
  await insertUser(second);
  await insertUser(dropped);
  const differentCase = exact.toUpperCase();

  await page.getByTestId("create-board-username").fill(`  ${exact}  `);
  await page.getByTestId("create-board-add").click();
  await expect(page.getByTestId("create-board-member")).toContainText(exact);
  await expect(page.getByTestId("create-board-username")).toHaveValue("");

  await page.getByTestId("create-board-username").fill(second);
  await page.getByTestId("create-board-username").press("Enter");
  await expect(page.getByTestId("create-board-member").nth(1)).toContainText(second);
  await expect(page.getByTestId("create-board-dialog")).toBeVisible();

  await page.getByTestId("create-board-username").fill(dropped);
  await page.getByTestId("create-board-add").click();
  await page.getByTestId("create-board-member").filter({ hasText: dropped }).getByTestId("create-board-remove").click();
  await expect(page.getByTestId("create-board-member").filter({ hasText: dropped })).toHaveCount(0);

  await page.getByTestId("create-board-username").fill(differentCase);
  await page.getByTestId("create-board-add").click();
  await expect(page.getByTestId("create-board-username-error")).toHaveText(USER_NOT_FOUND);

  await page.getByTestId("create-board-username").fill("");
  await page.getByTestId("create-board-add").click();
  await expect(page.getByTestId("create-board-username-error")).toHaveText("Введите имя пользователя");

  await page.getByTestId("create-board-username").fill("admin");
  await page.getByTestId("create-board-add").click();
  await expect(page.getByTestId("create-board-username-error")).toHaveText("Этот пользователь уже автор доски");

  await page.getByTestId("create-board-username").fill("deleted_user");
  await page.getByTestId("create-board-add").click();
  await expect(page.getByTestId("create-board-username-error")).toHaveText(USER_NOT_FOUND);

  await page.getByTestId("create-board-username").fill(exact);
  await page.getByTestId("create-board-add").click();
  await expect(page.getByTestId("create-board-username-error")).toHaveText("Уже есть доступ");
  await expect(page.getByTestId("create-board-member")).toHaveCount(2);

  await page.getByTestId("create-board-submit").click();
  await expect(page.getByTestId("create-board-dialog")).toHaveCount(0);
  await expect(page.getByTestId("board-header")).toContainText(titled);
  await expect(page.getByTestId("current-board")).toContainText(titled);
  await expect(page.getByTestId("board-header")).toBeVisible();

  await boardRow(page, "owned-board", titled).getByTestId("board-menu").click();
  await page.getByTestId("board-share").click();
  await expect(page.getByTestId("share-dialog").getByTestId("share-member")).toHaveCount(2);
  await expect(page.getByTestId("share-dialog")).not.toContainText("admin");

  for (const username of [exact, second]) {
    const context = await browser.newContext();
    await signIn(context, await userId(username));
    const member = await context.newPage();
    await member.goto("/");
    await expect(boardRow(member, "shared-board", titled)).toBeVisible();
    await expect(member.getByTestId("owned-section")).not.toContainText(titled);
    await context.close();
  }

  const droppedContext = await browser.newContext();
  await signIn(droppedContext, await userId(dropped));
  const droppedPage = await droppedContext.newPage();
  await droppedPage.goto("/");
  await expect(droppedPage.getByTestId("shared-section")).not.toContainText(titled);
  await droppedContext.close();
});

test("blank titles and cancelling the draft", async ({ page }, info) => {
  await asAdmin(page);
  await page.getByTestId("create-board").click();
  await page.getByTestId("create-board-title").fill("   ");
  await page.getByTestId("create-board-submit").click();
  await expect(page.getByTestId("board-header")).toContainText("Без названия");
  await expect(page.getByTestId("current-board")).toContainText("Без названия");

  const draft = uniqueName(info, "c");
  const person = uniqueName(info, "p");
  await insertUser(person);
  await page.goto("/");
  await page.getByTestId("create-board").click();
  await page.getByTestId("create-board-title").fill(draft);
  await page.getByTestId("create-board-username").fill(person);
  await page.getByTestId("create-board-add").click();
  await expect(page.getByTestId("create-board-member")).toContainText(person);
  await page.getByTestId("create-board-cancel").click();
  await expect(page.getByTestId("create-board-dialog")).toHaveCount(0);
  await expect(page.getByTestId("owned-section")).not.toContainText(draft);

  await page.getByTestId("create-board").click();
  await expect(page.getByTestId("create-board-title")).toHaveValue("");
  await expect(page.getByTestId("create-board-member")).toHaveCount(0);
});

test("rename keeps one field open and the highlight", async ({ page }, info) => {
  const admin = await userId("admin");
  const first = uniqueName(info, "n");
  await insertBoard(admin, first);
  const untitledId = await insertBoard(admin, null);
  const untitled = page.locator(`[data-testid="owned-board"]:has(a[href="/boards/${untitledId}"])`);
  await asAdmin(page);

  await boardRow(page, "owned-board", first).getByTestId("board-menu").click();
  await page.getByTestId("board-rename").click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId("rename-title")).toHaveValue(first);
  await expect(page.getByTestId("rename-cancel")).toBeVisible();
  await expect(page.getByTestId("rename-confirm")).toBeVisible();
  const cancelBox = await page.getByTestId("rename-cancel").boundingBox();
  const confirmBox = await page.getByTestId("rename-confirm").boundingBox();
  expect(cancelBox!.x).toBeLessThan(confirmBox!.x);
  await expect(
    page.getByTestId("owned-board").filter({ has: page.getByTestId("rename-title") }).getByTestId("board-menu"),
  ).toBeVisible();

  const renamed = `${first}2`;
  await page.getByTestId("rename-title").fill(` ${renamed} `);
  await page.getByTestId("rename-title").press("Enter");
  await expect(boardRow(page, "owned-board", renamed)).toBeVisible();
  await expect(page.getByTestId("rename-title")).toHaveCount(0);

  await boardRow(page, "owned-board", renamed).getByTestId("board-title").click();
  await expect(page).toHaveURL(/\/boards\/\d+$/);
  const openUrl = page.url();
  await boardRow(page, "owned-board", renamed).getByTestId("board-menu").click();
  await page.getByTestId("board-rename").click();
  await expect(page.getByTestId("current-board")).toHaveCount(1);
  await page.getByTestId("rename-title").click();
  await expect(page).toHaveURL(openUrl);

  await page.getByTestId("rename-title").fill("changed");
  await page.getByTestId("rename-title").press("Escape");
  await expect(boardRow(page, "owned-board", renamed)).toBeVisible();
  await expect(page.getByTestId("rename-title")).toHaveCount(0);

  await boardRow(page, "owned-board", renamed).getByTestId("board-menu").click();
  await page.getByTestId("board-rename").click();
  await page.getByTestId("rename-title").fill("changed");
  await page.getByTestId("rename-cancel").click();
  await expect(boardRow(page, "owned-board", renamed)).toBeVisible();

  await boardRow(page, "owned-board", renamed).getByTestId("board-menu").click();
  await page.getByTestId("board-rename").click();
  await page.getByTestId("rename-title").fill("changed");
  await untitled.getByTestId("board-menu").click();
  await page.getByTestId("board-rename").click();
  await expect(boardRow(page, "owned-board", renamed)).toBeVisible();
  await expect(page.getByTestId("rename-title")).toHaveValue("");
  await page.getByTestId("rename-title").fill("   ");
  await page.getByTestId("rename-confirm").click();
  await expect(page.getByTestId("rename-title")).toHaveCount(0);
  await expect(page.locator(`a[href="/boards/${untitledId}"]`)).toContainText("Без названия");

  await page.goto("/");
  await boardRow(page, "owned-board", renamed).getByTestId("board-menu").click();
  await page.getByTestId("board-delete").click();
  await expect(page.getByTestId("delete-warning")).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test("delete and leave follow the open page", async ({ page, browser }, info) => {
  const admin = await userId("admin");
  const openTitle = uniqueName(info, "d");
  const otherTitle = uniqueName(info, "e");
  const openId = await insertBoard(admin, openTitle);
  await insertBoard(admin, otherTitle);
  await asAdmin(page);

  await boardRow(page, "owned-board", otherTitle).getByTestId("board-title").click();
  await expect(page).toHaveURL(/\/boards\/\d+$/);
  const otherUrl = page.url();
  await boardRow(page, "owned-board", openTitle).getByTestId("board-menu").click();
  await page.getByTestId("board-delete").click();
  await page.getByTestId("delete-warning-cancel").click();
  await expect(page).toHaveURL(otherUrl);
  await expect(boardRow(page, "owned-board", openTitle)).toBeVisible();

  await page.goto(`/boards/${openId}`);
  await boardRow(page, "owned-board", otherTitle).getByTestId("board-menu").click();
  await page.getByTestId("board-delete").click();
  await page.getByTestId("delete-warning-confirm").click();
  await expect(page).toHaveURL(new RegExp(`/boards/${openId}`));
  await expect(boardRow(page, "owned-board", otherTitle)).toHaveCount(0);

  await boardRow(page, "owned-board", openTitle).getByTestId("board-menu").click();
  await expect(page.getByTestId("board-leave")).toHaveCount(0);
  await page.getByTestId("board-delete").click();
  await page.getByTestId("delete-warning-confirm").click();
  await expect(page.getByTestId("home-prompt")).toBeVisible();
  await expect(boardRow(page, "owned-board", openTitle)).toHaveCount(0);
  await expect(page.getByTestId("current-board")).toHaveCount(0);

  const memberName = uniqueName(info, "v");
  const memberId = await insertUser(memberName);
  const stay = uniqueName(info, "f");
  const leave = uniqueName(info, "g");
  const stayId = await insertBoard(admin, stay, [memberId]);
  await insertBoard(admin, leave, [memberId]);
  const memberContext = await browser.newContext();
  await signIn(memberContext, memberId);
  const member = await memberContext.newPage();
  await member.goto(`/boards/${stayId}`);

  await boardRow(member, "shared-board", stay).getByTestId("board-menu").click();
  await expect(member.getByTestId("board-delete")).toHaveCount(0);
  await expect(member.getByTestId("board-rename")).toHaveCount(0);
  await member.getByTestId("board-leave").click();
  await member.getByTestId("leave-warning-cancel").click();
  await expect(member).toHaveURL(new RegExp(`/boards/${stayId}`));
  await expect(boardRow(member, "shared-board", stay)).toBeVisible();

  await boardRow(member, "shared-board", leave).getByTestId("board-menu").click();
  await member.getByTestId("board-leave").click();
  await member.getByTestId("leave-warning-confirm").click();
  await expect(member).toHaveURL(new RegExp(`/boards/${stayId}`));
  await expect(boardRow(member, "shared-board", leave)).toHaveCount(0);

  await boardRow(member, "shared-board", stay).getByTestId("board-menu").click();
  await member.getByTestId("board-leave").click();
  await member.getByTestId("leave-warning-confirm").click();
  await expect(member.getByTestId("home-prompt")).toBeVisible();
  await expect(boardRow(member, "shared-board", stay)).toHaveCount(0);
  await memberContext.close();
});
