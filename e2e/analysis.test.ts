import { test, expect } from "@playwright/test";
import { analysisRowCount, e2eBlocker, removeTestUser, runIds, seedFinishedAnalysis, seedRunningAnalysis, seedTestUser, sessionCookie } from "./fixtures/test-user";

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
  await expect(page.getByText("may be done: it mentions PR #4321, which is merged")).toBeVisible();
  // A post that asks for no change shows no estimate or match; real issues do.
  const notATask = page.locator("a", { hasText: "not a task: asks for no change" });
  await expect(notATask).toHaveCount(1);
  await expect(notATask).not.toContainText(/match \d+%|easy ·/);
  await expect(page.locator("a", { hasText: "may be done" })).toContainText(/match \d+%/);
  const save = page.getByRole("button", { name: /^Save issue #/ }).first();
  const label = (await save.getAttribute("aria-label"))!;
  await expect(save).toHaveAttribute("aria-pressed", "false");
  // Hold the request for a moment, so the loading state is there to see.
  await page.route("**/analyze/encode/httpx", async (route) => {
    if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, 700));
    await route.continue();
  });
  await save.click();
  await expect(save).toHaveAttribute("aria-busy", "true");
  await expect(page.getByRole("button", { name: label, exact: true })).toHaveAttribute("aria-pressed", "true");
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `${process.env.E2E_SCREENSHOTS}/saved.png` });
  await page.unroute("**/analyze/encode/httpx");

  // The link leads to the list, and going back still shows the issue as saved.
  await page.getByRole("link", { name: "View saved" }).click();
  await expect(page).toHaveURL(/\/contributions#saved-issues$/);
  await expect(page.getByRole("button", { name: label, exact: true })).toBeVisible();
  await page.goBack();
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

test("refreshing during an analysis continues the same run", async ({ page }) => {
  test.setTimeout(2 * 60 * 1000);
  const { runId, log, stop } = await seedRunningAnalysis("e2e-owner", "refresh");
  const elapsed = async () => {
    const [, min, sec] = (await page.getByText(/\d:\d\d elapsed/).innerText()).match(/(\d+):(\d\d) elapsed/)!;
    return Number(min) * 60 + Number(sec);
  };
  try {
    log.start("details");
    log.say("Before the refresh");
    await log.settled();
    await page.goto("/analyze/e2e-owner/refresh");
    await expect(page.getByText("Before the refresh")).toBeVisible();
    await expect.poll(elapsed, { timeout: 20_000 }).toBeGreaterThanOrEqual(5);
    const before = await elapsed();

    await page.reload();
    await expect(page.getByText(/Analyzing · step 1 of 5/)).toBeVisible();
    await expect(page.getByText("Before the refresh")).toHaveCount(1);
    expect(await elapsed()).toBeGreaterThanOrEqual(before);
    expect(await runIds()).toEqual([runId]);

    // What happens next still arrives by itself.
    log.say("After the refresh");
    await expect(page.getByText("After the refresh")).toBeVisible({ timeout: 15_000 });
  } finally {
    stop();
    await log.settled();
  }
});

test(`analyzes ${REPO} end to end`, async ({ page, context }) => {
  test.setTimeout(13 * 60 * 1000);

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

  // The plan and the timer are there at once; repo facts and issues follow while it still runs.
  await expect(page.getByText(/Analyzing · step \d of 5/)).toBeVisible();
  await expect(page.getByText(/\d:\d\d elapsed · usually /)).toBeVisible();
  await expect(page.getByRole("heading", { name: "While you wait" })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/^Checked \d+ open issues/)).toBeVisible();
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `${process.env.E2E_SCREENSHOTS}/live.png`, fullPage: true });

  // Cancelling keeps what is finished, and a retry goes on from there.
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("Analysis cancelled")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: /Set it up/ })).toBeVisible();
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `${process.env.E2E_SCREENSHOTS}/cancelled.png`, fullPage: true });
  await page.getByRole("button", { name: "Retry from this step" }).click();
  await expect(page.getByText("kept from the last run").first()).toBeVisible({ timeout: 30_000 });

  // Scores arrive without a reload, and a reload shows the same history.
  await expect(page.getByText(/^Scored #\d+/).first()).toBeVisible({ timeout: 4 * 60 * 1000 });
  await page.reload();
  await expect(page.getByText(/^Scored #\d+/).first()).toBeVisible();
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `${process.env.E2E_SCREENSHOTS}/scoring.png`, fullPage: true });

  // The finished report replaces the live page by itself.
  await expect(page.getByText(/^(complete|failed)$/).first()).toBeVisible({ timeout: 7 * 60 * 1000 });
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
  await expect(page.getByText("Median time to merge", { exact: true })).toBeVisible();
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
  await expect(page.getByText(/couldn.t find this-owner-does-not-exist-9f3\/nope/)).toBeVisible();
  // What was typed is still there to correct.
  await expect(page.getByPlaceholder("github.com/vercel/next.js")).toHaveValue("this-owner-does-not-exist-9f3/nope");
});
