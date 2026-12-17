import { test, expect } from "@playwright/test";
import { analysisRowCount, e2eBlocker, removeTestUser, seedTestUser, sessionCookie } from "./fixtures/test-user";

// Full analysis flow against a real repo. Override with E2E_REPO=owner/name.
const REPO = process.env.E2E_REPO ?? "refinedev/refine";
const [OWNER, NAME] = REPO.split("/");

test.describe.configure({ mode: "serial" });

let blocker: string | null = null;

test.beforeAll(async () => {
  blocker = await e2eBlocker();
  if (!blocker) await seedTestUser();
});

test.afterAll(async () => {
  if (!blocker) await removeTestUser();
});

test.beforeEach(async ({ context, baseURL }) => {
  test.skip(!!blocker, blocker ?? "");
  await context.addCookies([await sessionCookie(baseURL!)]);
});

test(`analyzes ${REPO} end to end`, async ({ page, context }) => {
  test.setTimeout(8 * 60 * 1000);

  await page.goto("/analyze");
  await expect(page.getByRole("heading", { name: "Analyze a repository" })).toBeVisible();
  await expect(page.getByText(/analyses used in the last 24h/)).toHaveCount(0);

  await page.getByPlaceholder("github.com/vercel/next.js").fill(`https://github.com/${REPO}`);
  await page.getByRole("button", { name: /Analyze/ }).click();
  await expect(page).toHaveURL(new RegExp(`/analyze/${OWNER}/${NAME}$`, "i"));

  // Same repo in other casing while it runs: lands on the canonical page, no duplicate row, no second run.
  const other = await context.newPage();
  await other.goto("/analyze");
  await other.getByPlaceholder("github.com/vercel/next.js").fill(`${OWNER.toUpperCase()}/${NAME.toUpperCase()}`);
  await other.getByRole("button", { name: /Analyze/ }).click();
  await expect(other).toHaveURL(new RegExp(`/analyze/${OWNER}/${NAME}$`));
  expect(await analysisRowCount(OWNER, NAME)).toBe(1);
  await other.close();

  // Loading state names the real provider and gives a time estimate.
  const loading = page.getByText(/Analyzing —|Analysis queued/);
  if (await loading.isVisible()) {
    await expect(page.getByText(/This takes /)).toBeVisible();
    await expect(page.getByText("~45 seconds")).toHaveCount(0);
  }

  // Wait for the run to finish (auto-refresh every 4s; runs time out after 6 minutes).
  await expect(page.getByText(/^(complete|failed)$/)).toBeVisible({ timeout: 7 * 60 * 1000 });
  const failed = await page.getByText("Analysis failed").isVisible();
  if (failed) {
    const reason = await page.locator("text=Analysis failed >> xpath=following-sibling::p").innerText();
    throw new Error(`Analysis failed: ${reason}`);
  }

  // Policy banner at the top, with its source files.
  await expect(page.getByText("CONTRIBUTION POLICY")).toBeVisible();

  // Matched issues: either ranked rows with a source badge, or a plain explanation.
  const rows = page.locator("section:has(h2:has-text('Matched Issues')) .divide-y > a");
  const empty = page.getByText("No issues to suggest.");
  await expect(rows.first().or(empty)).toBeVisible();
  if (await empty.isVisible()) {
    await expect(page.getByText(/issues? checked/)).toBeVisible();
  } else {
    const count = await rows.count();
    for (let i = 0; i < count; i++) {
      const row = rows.nth(i);
      await expect(row).toHaveAttribute("href", new RegExp(`^https://github.com/${OWNER}/${NAME}/issues/\\d+$`, "i"));
      await expect(row.getByText(/labelled beginner-friendly|AI-estimated/)).toBeVisible();
      await expect(row.getByText(/updated /)).toBeVisible();
    }
  }

  // Real data, not LLM guesses.
  await expect(page.getByText("Median time to merge")).toBeVisible();
  await expect(page.getByText(/merged or approved PRs in the last 30 days/).first()).toBeVisible();
  await expect(page.getByText("(includes PRs)")).toHaveCount(0);
  await expect(page.getByText(/^cost: /)).toBeVisible();

  // Codebase map entries must be real folders.
  const mapPaths = await page.locator("section:has(h2:has-text('Codebase Map')) .mono").allInnerTexts();
  for (const p of mapPaths) {
    const res = await page.request.get(`https://api.github.com/repos/${OWNER}/${NAME}/contents/${p.replace(/\/$/, "")}`, {
      headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` },
    });
    expect(res.status(), `codebase map path ${p} should exist`).toBe(200);
  }
});

test("unknown repos show a clear error", async ({ page }) => {
  await page.goto("/analyze");
  await page.getByPlaceholder("github.com/vercel/next.js").fill("this-owner-does-not-exist-9f3/nope");
  await page.getByRole("button", { name: /Analyze/ }).click();
  await expect(page.getByText(/couldn.t find that repository/)).toBeVisible();
});
