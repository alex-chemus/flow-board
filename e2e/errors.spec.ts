import { expect, test } from "@playwright/test";
import { signIn, userId } from "./utils/support";

test("a signed-in unknown path is the not-found page", async ({ page }) => {
  await signIn(page.context(), await userId("admin"));
  await page.goto("/no-such-page");
  await expect(page.getByTestId("not-found-title")).toHaveText("Страница не найдена");
  await expect(page.getByTestId("not-found-message")).toHaveText("Такой страницы нет.");
  await expect(page.getByTestId("not-found-home")).toBeVisible();
  await expect(page.getByTestId("app-header")).toBeVisible();
  await expect(page.getByTestId("sidebar")).toHaveCount(0);
  await expect(page.getByTestId("not-found-page")).not.toContainText("Повторить");
  await expect(page.getByTestId("forbidden-page")).toHaveCount(0);

  await page.getByTestId("not-found-home").click();
  await expect(page.getByTestId("home-prompt")).toBeVisible();
});

test("a signed-out unknown path opens login", async ({ page }) => {
  await page.goto("/no-such-page");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByTestId("login-form")).toBeVisible();
  await expect(page.getByTestId("not-found-page")).toHaveCount(0);
  await expect(page.getByTestId("forbidden-page")).toHaveCount(0);
});
