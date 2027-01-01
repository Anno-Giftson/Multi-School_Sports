import { expect, test } from "@playwright/test";

test.describe("district page", () => {
  test("renders the published district page", async ({ page }) => {
    const response = await page.goto("/riverside");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("One district, every school");
    await expect(page.getByRole("link", { name: /Northfield High Athletics/ })).toBeVisible();
  });

  test("canonical URL and title are set", async ({ page }) => {
    await page.goto("/riverside");
    await expect(page).toHaveTitle(/Riverside Athletics/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/riverside$/);
  });

  test("does not link to unpublished schools", async ({ page }) => {
    await page.goto("/riverside");
    await expect(page.locator('a[href="/riverside/southfield"]')).toHaveCount(0);
  });

  test("school directory page lists published schools", async ({ page }) => {
    const response = await page.goto("/riverside/schools");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Schools in Riverside");
    await expect(page.getByRole("link", { name: /Northfield High Athletics/ })).toBeVisible();
  });
});

test.describe("school page", () => {
  test("renders a published school page", async ({ page }) => {
    const response = await page.goto("/riverside/northfield");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Home of the Falcons");
    await expect(page.getByText("Northfield High School athletics.")).toBeVisible();
  });

  test("has per-school metadata", async ({ page }) => {
    await page.goto("/riverside/northfield");
    await expect(page).toHaveTitle(/Northfield High Athletics/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/riverside\/northfield$/);
  });

  test("includes organization JSON-LD", async ({ page }) => {
    await page.goto("/riverside/northfield");
    const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
    expect(jsonLd).toContain("SportsOrganization");
    expect(jsonLd).toContain("Northfield High Athletics");
  });

  test("never exposes staff emails in the public payload", async ({ request }) => {
    const response = await request.get("/riverside/northfield");
    const html = await response.text();
    expect(html).not.toContain("ad@northfield.test");
    expect(html).not.toContain("coach@northfield.test");
    expect(html).not.toContain("parent@example.test");
  });

  test("login link preserves school context", async ({ page }) => {
    await page.goto("/riverside/northfield");
    await expect(page.locator('a[href^="/login?next="]').first()).toHaveAttribute(
      "href",
      "/login?next=%2Friverside%2Fnorthfield%2Fadmin",
    );
  });
});

test.describe("tenant 404s", () => {
  test("an unpublished school page is a 404", async ({ page }) => {
    const response = await page.goto("/riverside/southfield");
    expect(response?.status()).toBe(404);
  });

  test("an unknown district is a 404", async ({ page }) => {
    const response = await page.goto("/not-a-district");
    expect(response?.status()).toBe(404);
  });

  test("an unknown school inside a real district is a 404", async ({ page }) => {
    const response = await page.goto("/riverside/not-a-school");
    expect(response?.status()).toBe(404);
  });
});

test.describe("crawling", () => {
  test("sitemap lists published pages only", async ({ request }) => {
    const response = await request.get("/sitemap.xml");
    expect(response.status()).toBe(200);
    const xml = await response.text();
    expect(xml).toContain("/riverside/northfield");
    expect(xml).not.toContain("/riverside/southfield");
  });

  test("robots.txt keeps app routes out of the index", async ({ request }) => {
    const response = await request.get("/robots.txt");
    expect(response.status()).toBe(200);
    const body = await response.text();
    expect(body).toContain("/login");
    expect(body).toContain("sitemap.xml");
  });
});
