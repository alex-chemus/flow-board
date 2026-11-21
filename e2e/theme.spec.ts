import { expect, test } from "@playwright/test";
import { signIn, userId } from "./utils/support";

test("theme choice is per browser and sits beside the account controls", async ({ page, browser }) => {
  await page.goto("/login");
  await page.getByTestId("theme-select").click();
  await expect(page.getByTestId("theme-system")).toBeVisible();
  await expect(page.getByTestId("theme-light")).toBeVisible();
  await expect(page.getByTestId("theme-dark")).toBeVisible();
  const themeBox = await page.getByTestId("theme-select").boundingBox();
  const loginBox = await page.getByTestId("header-login").boundingBox();
  expect(themeBox!.x).toBeLessThan(loginBox!.x);

  await page.getByTestId("theme-dark").click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByTestId("theme-select")).toContainText("Тёмная");
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);

  await signIn(page.context(), await userId("admin"));
  await page.goto("/");
  const signedInTheme = await page.getByTestId("theme-select").boundingBox();
  const username = await page.getByTestId("header-username").boundingBox();
  expect(signedInTheme!.x).toBeLessThan(username!.x);
  await expect(page.locator("html")).toHaveClass(/dark/);

  await page.emulateMedia({ colorScheme: "dark" });
  await page.getByTestId("theme-select").click();
  await page.getByTestId("theme-light").click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);

  await page.getByTestId("theme-select").click();
  await page.getByTestId("theme-system").click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).not.toHaveClass(/dark/);

  const second = await page.context().newPage();
  await second.goto("/login");
  await page.getByTestId("theme-select").click();
  await page.getByTestId("theme-dark").click();
  await expect(second.locator("html")).toHaveClass(/dark/);

  const fresh = await browser.newContext();
  const freshPage = await fresh.newPage();
  await freshPage.emulateMedia({ colorScheme: "light" });
  await freshPage.goto("/login");
  await expect(freshPage.locator("html")).not.toHaveClass(/dark/);
  await fresh.close();
  await second.close();
});
