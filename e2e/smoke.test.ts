import { test, expect } from "@playwright/test";

test("homepage loads", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/.+/);
});

test("landing page links to the project repo and makes no 'reads the codebase' claim", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "GitHub", exact: true })).toHaveAttribute(
    "href",
    "https://github.com/hardikparmarsde/repocrawler",
  );
  await expect(page.getByText("reads the codebase")).toHaveCount(0);
  await expect(page.getByText("Who to ping")).toHaveCount(0);
});

test("signed-out visitors are sent to sign-in from /analyze", async ({ page }) => {
  await page.goto("/analyze");
  await expect(page).toHaveURL(/\/signin/);
});
