import { expect, test } from "@playwright/test";

const PASSWORD = "Passw0rd!demo";

async function signIn(page: import("@playwright/test").Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("a protected console redirects anonymous visitors to login", async ({ page }) => {
  await page.goto("/riverside/northfield/admin");
  await expect(page).toHaveURL(/\/login\?next=%2Friverside%2Fnorthfield%2Fadmin/);
});

test("a wrong password shows an error and keeps the visitor on the form", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("ad@northfield.test");
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Email or password is incorrect.")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test("a school admin lands in their own school console", async ({ page }) => {
  await signIn(page, "ad@northfield.test");
  await page.waitForURL("**/riverside/northfield/admin");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("northfield admin");
});

test("a district admin lands in the district console", async ({ page }) => {
  await signIn(page, "district.admin@riverside.test");
  await page.waitForURL("**/riverside/district");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("District console");
});

test("platform staff land in the platform console", async ({ page }) => {
  await signIn(page, "owner@platform.test");
  await page.waitForURL("**/platform");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Platform console");
});

test("login honours a safe next target", async ({ page }) => {
  await page.goto("/login?next=%2Friverside%2Fnorthfield%2Fadmin");
  await page.getByLabel("Email").fill("ad@northfield.test");
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/riverside/northfield/admin");
});

test("a school admin cannot open another school's console", async ({ page }) => {
  await signIn(page, "ad@northfield.test");
  await page.waitForURL("**/riverside/northfield/admin");
  const response = await page.goto("/riverside/southfield/admin");
  expect(response?.status()).toBe(404);
});

test("signing out returns to the public site", async ({ page }) => {
  await signIn(page, "ad@northfield.test");
  await page.waitForURL("**/riverside/northfield/admin");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/");
  await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
});
