import "../../scripts/eval/load-env";
import { lookup } from "node:dns/promises";
import { encode } from "next-auth/jwt";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../../db";
import { accounts, repoAnalyses, userSkills, users } from "../../db/schema";

export const TEST_USER_ID = "e2e-test-user";
const TEST_EMAIL = "e2e-test-user@repocrawler.invalid";

/** Why the full-flow test can't run here, or null if it can. */
export async function e2eBlocker(): Promise<string | null> {
  if (!process.env.GITHUB_TOKEN) return "GITHUB_TOKEN is not set in .env.local (the analysis reads GitHub with it)";
  if (!process.env.AUTH_SECRET) return "AUTH_SECRET is not set";
  try {
    await lookup(new URL(process.env.DATABASE_URL!).hostname);
  } catch {
    return "DATABASE_URL host does not resolve (check the Neon endpoint)";
  }
  return null;
}

/** Creates (or resets) a throwaway user whose GitHub token is GITHUB_TOKEN. */
export async function seedTestUser(): Promise<void> {
  await db
    .insert(users)
    .values({ id: TEST_USER_ID, email: TEST_EMAIL, name: "E2E Test", githubLogin: "e2e-test" })
    .onConflictDoNothing();
  await db.delete(repoAnalyses).where(eq(repoAnalyses.userId, TEST_USER_ID));
  await db
    .delete(accounts)
    .where(and(eq(accounts.userId, TEST_USER_ID), eq(accounts.provider, "github")));
  await db.insert(accounts).values({
    userId: TEST_USER_ID,
    type: "oauth",
    provider: "github",
    providerAccountId: "e2e-test-user",
    access_token: process.env.GITHUB_TOKEN!,
    token_type: "bearer",
    scope: "read:user,user:email",
  });
  await db.delete(userSkills).where(eq(userSkills.userId, TEST_USER_ID));
  await db.insert(userSkills).values([
    { userId: TEST_USER_ID, skill: "TypeScript", level: "4", isLanguage: 1 },
    { userId: TEST_USER_ID, skill: "React", level: "4", isLanguage: 0 },
  ]);
}

/** Deletes only the test user; accounts, skills, analyses and requests cascade. */
export async function removeTestUser(): Promise<void> {
  await db.delete(users).where(eq(users.id, TEST_USER_ID));
}

export async function analysisRowCount(owner: string, repo: string): Promise<number> {
  const rows = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(repoAnalyses)
    .where(
      and(
        eq(repoAnalyses.userId, TEST_USER_ID),
        sql`lower(${repoAnalyses.owner}) = lower(${owner})`,
        sql`lower(${repoAnalyses.repo}) = lower(${repo})`,
      ),
    );
  return rows[0]?.n ?? 0;
}

/** Session cookie for the test user, signed with AUTH_SECRET like a real sign-in. */
export async function sessionCookie(baseURL: string) {
  const name = "authjs.session-token";
  const value = await encode({
    token: { id: TEST_USER_ID, sub: TEST_USER_ID, name: "E2E Test", email: TEST_EMAIL },
    secret: process.env.AUTH_SECRET!,
    salt: name,
    maxAge: 60 * 60,
  });
  return { name, value, url: baseURL, httpOnly: true, sameSite: "Lax" as const };
}
