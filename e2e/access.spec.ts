import { expect, test, type Page } from "@playwright/test";
import { USER_NOT_FOUND } from "@/lib/constants/messages";
import { boardRow, insertBoard, insertUser, signIn, uniqueName, userId } from "./utils/support";

async function openShare(page: Page, title: string) {
  await boardRow(page, "owned-board", title).getByTestId("board-menu").click();
  await page.getByTestId("board-share").click();
  return page.getByTestId("share-dialog");
}

test("the author manages members and a stranger does not see the board", async ({ page, browser }, info) => {
  const admin = await userId("admin");
  const title = uniqueName(info, "h");
  await insertBoard(admin, title);
  await signIn(page.context(), admin);
  await page.goto("/");

  const dialog = await openShare(page, title);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTestId("share-member")).toHaveCount(0);
  await expect(dialog).not.toContainText("admin");

  const memberName = uniqueName(info, "i");
  await insertUser(memberName);
  await dialog.getByTestId("share-username").fill(`  ${memberName}  `);
  await dialog.getByTestId("share-add").click();
  await expect(dialog.getByTestId("share-member")).toContainText(memberName);
  await expect(dialog.getByTestId("action-alert")).toHaveCount(0);

  const memberContext = await browser.newContext();
  await signIn(memberContext, await userId(memberName));
  const member = await memberContext.newPage();
  await member.goto("/");
  await expect(boardRow(member, "shared-board", title)).toBeVisible();
  await memberContext.close();

  const strangerName = uniqueName(info, "j");
  const strangerId = await insertUser(strangerName);
  const hidden = uniqueName(info, "k");
  const sharedWithStranger = uniqueName(info, "g");
  await insertBoard(strangerId, hidden);
  await insertBoard(admin, sharedWithStranger, [strangerId]);
  await page.reload();
  await expect(page.getByTestId("sidebar")).not.toContainText(hidden);

  const stranger = await browser.newContext();
  await signIn(stranger, strangerId);
  const strangerPage = await stranger.newPage();
  await strangerPage.goto("/");
  await boardRow(strangerPage, "shared-board", sharedWithStranger).getByTestId("board-menu").click();
  await expect(strangerPage.getByTestId("board-share")).toHaveCount(0);
  await expect(strangerPage.getByTestId("board-delete")).toHaveCount(0);
  await stranger.close();

  await openShare(page, title);
  const share = page.getByTestId("share-dialog");
  await share.getByTestId("share-username").fill(memberName.toUpperCase());
  await share.getByTestId("share-add").click();
  await expect(share.getByTestId("share-username-error")).toHaveText(USER_NOT_FOUND);
  await expect(share.getByTestId("action-alert")).toHaveCount(0);

  await share.getByTestId("share-username").fill("");
  await share.getByTestId("share-add").click();
  await expect(share.getByTestId("share-username-error")).toHaveText("Введите имя пользователя");

  await share.getByTestId("share-username").fill("nobody-here");
  await share.getByTestId("share-add").click();
  await expect(share.getByTestId("share-username-error")).toHaveText(USER_NOT_FOUND);

  await share.getByTestId("share-username").fill("deleted_user");
  await share.getByTestId("share-add").click();
  await expect(share.getByTestId("share-username-error")).toHaveText(USER_NOT_FOUND);

  await share.getByTestId("share-username").fill("admin");
  await share.getByTestId("share-add").click();
  await expect(share.getByTestId("share-username-error")).toHaveText("Этот пользователь уже автор доски");

  await share.getByTestId("share-username").fill(memberName);
  await share.getByTestId("share-add").click();
  await expect(share.getByTestId("share-username-error")).toHaveText("Уже есть доступ");
  await expect(share.getByTestId("share-member")).toHaveCount(1);
});

test("a removed member can be added again", async ({ page, browser }, info) => {
  const admin = await userId("admin");
  const title = uniqueName(info, "q");
  const boardId = await insertBoard(admin, title);
  const memberName = uniqueName(info, "w");
  const memberId = await insertUser(memberName);
  await signIn(page.context(), admin);
  await page.goto(`/boards/${boardId}`);

  const dialog = await openShare(page, title);
  await dialog.getByTestId("share-username").fill(memberName);
  await dialog.getByTestId("share-add").click();
  await dialog.getByTestId("share-member").getByTestId("share-remove").click();
  await expect(page).toHaveURL(new RegExp(`/boards/${boardId}`));
  await expect(page.getByTestId("board-header")).toContainText(title);

  const memberContext = await browser.newContext();
  await signIn(memberContext, memberId);
  const member = await memberContext.newPage();
  await member.goto(`/boards/${boardId}`);
  await expect(member.getByTestId("forbidden-page")).toBeVisible();
  await member.goto("/");
  await expect(member.getByTestId("sidebar")).not.toContainText(title);

  await page.getByTestId("share-dialog").getByTestId("share-username").fill(memberName);
  await page.getByTestId("share-dialog").getByTestId("share-add").click();
  await expect(page.getByTestId("share-member")).toContainText(memberName);
  await member.goto("/");
  await expect(boardRow(member, "shared-board", title)).toBeVisible();
  await boardRow(member, "shared-board", title).getByTestId("board-title").click();
  await expect(member.getByTestId("board-header")).toContainText(title);
  await memberContext.close();
});

test("an inaccessible board address is the forbidden page", async ({ page }, info) => {
  const strangerId = await insertUser(uniqueName(info, "u"));
  const hiddenId = await insertBoard(strangerId, uniqueName(info, "b"));
  await signIn(page.context(), await userId("admin"));

  for (const path of [`/boards/${hiddenId}`, "/boards/999999999", "/boards/0", "/boards/abc"]) {
    await page.goto(path);
    await expect(page.getByTestId("forbidden-title")).toHaveText("Доска недоступна");
    await expect(page.getByTestId("forbidden-message")).toHaveText("У вас нет доступа к этой доске.");
    await expect(page.getByTestId("forbidden-home")).toBeVisible();
    await expect(page.getByTestId("app-header")).toBeVisible();
    await expect(page.getByTestId("sidebar")).toBeVisible();
    await expect(page.getByTestId("board-header")).toHaveCount(0);
    await expect(page.getByTestId("current-board")).toHaveCount(0);
    await expect(page.getByTestId("not-found-page")).toHaveCount(0);
    await expect(page.getByTestId("forbidden-page")).not.toContainText("Повторить");
    await expect(page.getByTestId("forbidden-page")).not.toContainText("Не получилось загрузить страницу");
  }

  await page.getByTestId("forbidden-home").click();
  await expect(page.getByTestId("home-prompt")).toBeVisible();
});
