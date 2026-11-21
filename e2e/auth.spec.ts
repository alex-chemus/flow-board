import { expect, test, type Page } from "@playwright/test";
import { expiredCookie, uniqueName, userId } from "./utils/support";

const PASSWORD = "Testpass1";

async function register(page: Page, username: string, password = PASSWORD, confirm = password) {
  await page.goto("/register");
  await page.getByTestId("register-username").fill(username);
  await page.getByTestId("register-password").fill(password);
  await page.getByTestId("register-confirm").fill(confirm);
  await page.getByTestId("register-submit").click();
}

test("registration opens home as the new user", async ({ page }, info) => {
  const username = uniqueName(info, "r");
  await register(page, username);
  await expect(page.getByTestId("home-prompt")).toBeVisible();
  await expect(page.getByTestId("header-username")).toHaveText(username);
  await expect(page.getByTestId("sidebar")).toBeVisible();
});

test("duplicate and admin usernames stay on the form", async ({ page }, info) => {
  const username = uniqueName(info, "d");
  await register(page, username);
  await expect(page.getByTestId("header-username")).toHaveText(username);
  await page.getByTestId("header-logout").click();
  await expect(page.getByTestId("header-login")).toBeVisible();

  await register(page, username);
  await expect(page.getByTestId("register-form")).toBeVisible();
  await expect(page.getByTestId("action-alert")).toHaveText("Это имя пользователя уже занято.");

  await register(page, "admin");
  await expect(page.getByTestId("register-form")).toBeVisible();
  await expect(page.getByTestId("action-alert")).toHaveText("Это имя пользователя уже занято.");
});

test("empty submit shows every field and does not post", async ({ page }) => {
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") posts.push(request.url());
  });

  await page.goto("/login");
  await page.getByTestId("login-submit").click();
  await expect(page.getByTestId("login-username-error")).toHaveText("Введите имя пользователя");
  await expect(page.getByTestId("login-password-error")).toHaveText("Введите пароль");
  await expect(page.getByTestId("action-alert")).toHaveCount(0);

  await page.goto("/register");
  await page.getByTestId("register-submit").click();
  await expect(page.getByTestId("register-username-error")).toHaveText("Введите имя пользователя");
  await expect(page.getByTestId("register-password-error")).toHaveText("Пароль должен быть не короче 8 символов");
  await expect(page.getByTestId("register-confirm-error")).toHaveText("Повторите пароль");
  await expect(page.getByTestId("action-alert")).toHaveCount(0);
  expect(posts).toEqual([]);
});

test("password rules and mismatch stay under the edited field", async ({ page }, info) => {
  await page.goto("/register");
  await page.getByTestId("register-password").fill("Ab1");
  await expect(page.getByTestId("register-password-error")).toHaveText(
    "Пароль должен быть не короче 8 символов",
  );
  await expect(page.getByTestId("register-username-error")).toHaveCount(0);
  await expect(page.getByTestId("register-confirm-error")).toHaveCount(0);

  await page.getByTestId("register-password").fill("abcdefg1");
  await expect(page.getByTestId("register-password-error")).toHaveText(
    "Пароль должен содержать хотя бы одну заглавную букву",
  );
  await page.getByTestId("register-password").fill("Abcdefgh");
  await expect(page.getByTestId("register-password-error")).toHaveText(
    "Пароль должен содержать хотя бы одну цифру",
  );

  await page.getByTestId("register-password").fill(PASSWORD);
  await page.getByTestId("register-confirm").fill("Testpass2");
  await expect(page.getByTestId("register-confirm-error")).toHaveText("Пароли не совпадают");
  await page.getByTestId("register-password").fill("Testpass2");
  await expect(page.getByTestId("register-confirm-error")).toHaveCount(0);
  await page.getByTestId("register-confirm").fill(PASSWORD);
  await expect(page.getByTestId("register-confirm-error")).toHaveText("Пароли не совпадают");

  await page.getByTestId("register-username").fill(uniqueName(info, "w"));
  await page.getByTestId("register-password").fill("Ab1");
  await page.getByTestId("register-confirm").fill("Ab1");
  await page.getByTestId("register-submit").click();
  await expect(page.getByTestId("register-form")).toBeVisible();
  await expect(page.getByTestId("header-username")).toHaveCount(0);
});

test("admin login and the same refusal for unknown and wrong passwords", async ({ page }) => {
  await page.goto("/login");
  await page.getByTestId("login-username").fill("admin");
  await page.getByTestId("login-password").fill("admin");
  await page.getByTestId("login-submit").click();
  await expect(page.getByTestId("home-prompt")).toBeVisible();
  await expect(page.getByTestId("header-username")).toHaveText("admin");

  await page.getByTestId("header-logout").click();
  await page.goto("/login");
  await page.getByTestId("login-username").fill("missing-user");
  await page.getByTestId("login-password").fill(PASSWORD);
  await page.getByTestId("login-submit").click();
  const unknown = await page.getByTestId("action-alert").innerText();

  await page.getByTestId("login-username").fill("admin");
  await page.getByTestId("login-password").fill("wrong-pass");
  await page.getByTestId("login-submit").click();
  await expect(page.getByTestId("action-alert")).toHaveText(unknown);
  expect(unknown).toBe("Неверное имя пользователя или пароль.");
});

test("guests are sent to login and auth pages have no sidebar", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByTestId("login-form")).toBeVisible();
  await expect(page.getByTestId("sidebar")).toHaveCount(0);
  await expect(page.getByTestId("forbidden-page")).toHaveCount(0);

  await page.goto("/boards/1");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByTestId("forbidden-page")).toHaveCount(0);

  await page.goto("/register");
  await expect(page.getByTestId("sidebar")).toHaveCount(0);
});

test("logout clears this browser and leaves a copied session", async ({ page, browser }) => {
  await page.goto("/login");
  await page.getByTestId("login-username").fill("admin");
  await page.getByTestId("login-password").fill("admin");
  await page.getByTestId("login-submit").click();
  await expect(page.getByTestId("header-username")).toHaveText("admin");

  const other = await browser.newContext();
  await other.addCookies(await page.context().cookies());
  const copied = await other.newPage();
  await copied.goto("/");
  await expect(copied.getByTestId("header-username")).toHaveText("admin");

  await page.getByTestId("header-logout").click();
  await expect(page.getByTestId("header-login")).toBeVisible();
  await copied.reload();
  await expect(copied.getByTestId("header-username")).toHaveText("admin");
  await other.close();
});

test("a tampered or expired cookie is signed out", async ({ page }) => {
  await page.context().addCookies([
    {
      name: "session",
      value: "tampered",
      url: "http://localhost:3100",
      httpOnly: true,
      secure: true,
      sameSite: "Lax",
    },
  ]);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);

  await page.context().clearCookies();
  await page.context().addCookies([await expiredCookie(await userId("admin"))]);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
});
