import { test, expect } from "@playwright/test";
import { analysisRowCount, e2eBlocker, removeTestUser, seedFinishedAnalysis, seedTestUser, sessionCookie } from "./fixtures/test-user";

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

test("saving an issue, seeing its state, and removing it", async ({ page }) => {
  test.setTimeout(3 * 60 * 1000);
  await seedFinishedAnalysis("encode", "httpx", 1);

  await page.goto("/analyze/encode/httpx");
  await expect(page.getByText(/Checked on GitHub just now/)).toBeVisible({ timeout: 60_000 });
  const save = page.getByRole("button", { name: /^Save issue #/ }).first();
  const label = (await save.getAttribute("aria-label"))!;
  await expect(save).toHaveAttribute("aria-pressed", "false");
  await save.click();
  await expect(page.getByRole("button", { name: label, exact: true })).toHaveAttribute("aria-pressed", "true");

  // It is still saved after a reload, so it came from the database.
  await page.reload();
  await expect(page.getByRole("button", { name: label, exact: true })).toHaveAttribute("aria-pressed", "true");

  await page.goto("/contributions");
  await expect(page.getByRole("heading", { name: "Saved issues" })).toBeVisible();
  await expect(page.getByText("Still open, with no assignee or linked PR found")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/This issue is (closed|deleted or moved)/)).toBeVisible();
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `${process.env.E2E_SCREENSHOTS}/contributions.png` });

  const saved = page.getByRole("button", { name: label, exact: true });
  await saved.click();
  await expect(saved).toHaveCount(0);
  await expect(page.getByText("Already closed issue")).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/analyze/encode/httpx");
  await expect(page.getByText(/Checked on GitHub just now/)).toBeVisible({ timeout: 60_000 });
  // On a phone the page uses the full width and never scrolls sideways.
  const main = page.locator("main");
  expect((await main.boundingBox())!.width).toBe(390);
  expect(await main.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `${process.env.E2E_SCREENSHOTS}/phone.png` });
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
  const rows = page.locator("section:has(h2:has-text('Matched Issues')) .divide-y > div > a");
  const empty = page.getByText("No issues to suggest.");
  await expect(rows.first().or(empty)).toBeVisible();
  if (await empty.isVisible()) {
    await expect(page.getByText(/issues? checked/)).toBeVisible();
  } else {
    const more = page.getByText(/^Show \d+ more$/);
    if (await more.isVisible()) await more.click();
    const count = await rows.count();
    for (let i = 0; i < count; i++) {
      const row = rows.nth(i);
      await expect(row).toHaveAttribute("href", new RegExp(`^https://github.com/${OWNER}/${NAME}/issues/\\d+$`, "i"));
      await expect(row.getByText(/maintainers want help|AI-estimated/)).toBeVisible();
      await expect(row.getByText(/last activity /)).toBeVisible();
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
