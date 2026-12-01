import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { boardRow, insertBoard, insertUser, signIn, uniqueName } from "./utils/support";

async function seedBoards(
  authorId: number,
  count: number,
  info: TestInfo,
  label: string,
  memberIds: number[] = [],
) {
  const titles: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const title = uniqueName(info, `${label}${index}`);
    titles.push(title);
    await insertBoard(authorId, title, memberIds);
  }
  return titles;
}

async function signedInUser(page: Page, info: TestInfo) {
  const userId = await insertUser(uniqueName(info, "me"));
  await signIn(page.context(), userId);
  return userId;
}

function listMetrics(list: Locator) {
  return list.evaluate((element) => ({
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
    scrollTop: element.scrollTop,
  }));
}

async function expectFits(list: Locator) {
  const metrics = await listMetrics(list);
  expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight + 1);
}

async function expectOverflows(list: Locator) {
  const metrics = await listMetrics(list);
  expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight);
}

async function expectSidebarFillsWindow(page: Page) {
  const delta = await page.getByTestId("sidebar").evaluate((element) => {
    return Math.abs(element.getBoundingClientRect().bottom - window.innerHeight);
  });
  expect(delta).toBeLessThanOrEqual(1);
  const documentFits = await page.evaluate(
    () => document.documentElement.scrollHeight <= document.documentElement.clientHeight + 1,
  );
  expect(documentFits).toBe(true);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
}

test("one section overflows inside itself", async ({ page }, info) => {
  const userId = await signedInUser(page, info);
  const titles = await seedBoards(userId, 40, info, "o");
  await page.goto("/");

  const owned = page.getByTestId("owned-section-list");
  const shared = page.getByTestId("shared-section-list");
  await expectOverflows(owned);
  await expectFits(shared);
  await expect(page.getByTestId("shared-empty")).toHaveText("Нет досок");
  await expectSidebarFillsWindow(page);
  await expect(page.getByTestId("create-board")).toBeVisible();

  const oldest = boardRow(page, "owned-board", titles[0]);
  await expect(oldest).not.toBeInViewport();
  await owned.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expect(oldest).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("both sections overflow on their own and the open one grows when the other collapses", async ({
  page,
}, info) => {
  const userId = await signedInUser(page, info);
  const authorId = await insertUser(uniqueName(info, "au"));
  await seedBoards(userId, 40, info, "o");
  const sharedTitles = await seedBoards(authorId, 40, info, "s", [userId]);
  await page.goto("/");

  const owned = page.getByTestId("owned-section-list");
  const shared = page.getByTestId("shared-section-list");
  await expectOverflows(owned);
  await expectOverflows(shared);

  const clipped = boardRow(page, "shared-board", sharedTitles[0]);
  await expect(clipped).not.toBeInViewport();
  const sharedTop = (await listMetrics(shared)).scrollTop;
  await owned.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  expect((await listMetrics(shared)).scrollTop).toBe(sharedTop);
  await expect(clipped).not.toBeInViewport();

  const before = (await listMetrics(owned)).clientHeight;
  await page.getByTestId("shared-section-trigger").click();
  await expect(shared).toHaveCount(0);
  const after = await listMetrics(owned);
  expect(after.clientHeight).toBeGreaterThan(before);
  expect(after.scrollHeight).toBeGreaterThan(after.clientHeight);
  await expectSidebarFillsWindow(page);
});

test("sections start expanded, collapse independently, and a reload opens both", async ({ page }, info) => {
  const userId = await signedInUser(page, info);
  await seedBoards(userId, 2, info, "o");
  await page.goto("/");

  await expect(page.getByTestId("owned-section-trigger")).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("shared-section-trigger")).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("owned-section-list")).toBeVisible();
  await expect(page.getByTestId("shared-section-list")).toBeVisible();

  await page.getByTestId("shared-section-trigger").click();
  await expect(page.getByTestId("shared-section-list")).toHaveCount(0);
  await expect(page.getByTestId("owned-section-list")).toBeVisible();
  await expect(page.getByTestId("owned-section-trigger")).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("shared-section-trigger")).toHaveAttribute("aria-expanded", "false");

  await page.reload();
  await expect(page.getByTestId("owned-section-list")).toBeVisible();
  await expect(page.getByTestId("shared-section-list")).toBeVisible();
  await expect(page.getByTestId("owned-section-trigger")).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("shared-section-trigger")).toHaveAttribute("aria-expanded", "true");
});

test("expanded sections share the height when one is empty", async ({ page }, info) => {
  const userId = await signedInUser(page, info);
  await seedBoards(userId, 2, info, "o");
  await page.goto("/");

  await expect(page.getByTestId("shared-empty")).toHaveText("Нет досок");
  const owned = await page.getByTestId("owned-section").boundingBox();
  const shared = await page.getByTestId("shared-section").boundingBox();
  expect(owned).not.toBeNull();
  expect(shared).not.toBeNull();
  expect(Math.abs(owned!.height - shared!.height)).toBeLessThanOrEqual(1);
});

test("collapsing both sections leaves the headings and the create control", async ({ page }, info) => {
  const userId = await signedInUser(page, info);
  await seedBoards(userId, 2, info, "o");
  await page.goto("/");

  await page.getByTestId("owned-section-trigger").click();
  await page.getByTestId("shared-section-trigger").click();
  await expect(page.getByTestId("owned-section-list")).toHaveCount(0);
  await expect(page.getByTestId("shared-section-list")).toHaveCount(0);
  await expect(page.getByTestId("owned-board")).toHaveCount(0);
  await expect(page.getByTestId("create-board")).toBeVisible();
  await expect(page.getByTestId("owned-section-trigger")).toBeVisible();
  await expect(page.getByTestId("shared-section-trigger")).toBeVisible();
  await expect(page.getByTestId("owned-section-trigger")).toContainText("Мои доски");
  await expect(page.getByTestId("shared-section-trigger")).toContainText("Общие");
});

test("the main column scrolls without moving the sidebar", async ({ page }, info) => {
  await signedInUser(page, info);
  await page.goto("/");

  const before = await page.getByTestId("sidebar").boundingBox();
  await page.evaluate(() => {
    const sidebar = document.querySelector("[data-testid='sidebar']");
    const main = sidebar?.nextElementSibling;
    if (!(main instanceof HTMLElement)) {
      throw new Error("Content column was not found.");
    }
    const probe = document.createElement("div");
    probe.dataset.testid = "scroll-probe";
    probe.style.flexShrink = "0";
    probe.style.minHeight = "3000px";
    main.appendChild(probe);
  });
  await expect.poll(async () => {
    return page.getByTestId("scroll-probe").evaluate((element) => {
      const main = element.parentElement;
      return main instanceof HTMLElement ? main.scrollHeight - main.clientHeight : 0;
    });
  }).toBeGreaterThan(0);
  await page.getByTestId("scroll-probe").evaluate((element) => {
    const main = element.parentElement;
    if (!(main instanceof HTMLElement)) {
      throw new Error("Content column was not found.");
    }
    main.scrollTop = main.scrollHeight;
  });
  const after = await page.getByTestId("sidebar").boundingBox();
  expect(after).toEqual(before);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const mainScroll = await page.evaluate(() => {
    const sidebar = document.querySelector("[data-testid='sidebar']");
    const main = sidebar?.nextElementSibling;
    return main instanceof HTMLElement ? main.scrollTop : 0;
  });
  expect(mainScroll).toBeGreaterThan(0);
});
