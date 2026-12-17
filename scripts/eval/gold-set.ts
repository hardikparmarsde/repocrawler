import type { UserProfile } from "../../lib/analysis/types";

const PROFILE_TS_REACT: UserProfile = {
  skills: [
    { skill: "TypeScript", level: 4, isLanguage: true },
    { skill: "JavaScript", level: 4, isLanguage: true },
    { skill: "React", level: 4, isLanguage: false },
    { skill: "Next.js", level: 4, isLanguage: false },
    { skill: "Node.js", level: 3, isLanguage: true },
  ],
};

const PROFILE_TS_BACKEND: UserProfile = {
  skills: [
    { skill: "TypeScript", level: 4, isLanguage: true },
    { skill: "Node.js", level: 3, isLanguage: true },
    { skill: "PostgreSQL", level: 3, isLanguage: false },
    { skill: "SQL", level: 3, isLanguage: false },
  ],
};

const PROFILE_PYTHON: UserProfile = {
  skills: [
    { skill: "Python", level: 4, isLanguage: true },
    { skill: "FastAPI", level: 3, isLanguage: false },
    { skill: "pytest", level: 3, isLanguage: false },
  ],
};

export interface GoldQuery {
  label: string;
  owner: string;
  repo: string;
  profile: UserProfile;
}

export const GOLD_SET: GoldQuery[] = [
  { label: "ts-backend · drizzle-orm", owner: "drizzle-team", repo: "drizzle-orm", profile: PROFILE_TS_BACKEND },
  { label: "ts-react-mid · tanstack-query", owner: "TanStack", repo: "query", profile: PROFILE_TS_REACT },
  { label: "ts-react-mid · shadcn-ui", owner: "shadcn-ui", repo: "ui", profile: PROFILE_TS_REACT },
  { label: "ts-backend · zod", owner: "colinhacks", repo: "zod", profile: PROFILE_TS_BACKEND },
  { label: "ts-react-mid · trpc", owner: "trpc", repo: "trpc", profile: PROFILE_TS_REACT },
  { label: "ts-react-mid · remix", owner: "remix-run", repo: "remix", profile: PROFILE_TS_REACT },
  { label: "python-mid · fastapi", owner: "fastapi", repo: "fastapi", profile: PROFILE_PYTHON },
  { label: "python-mid · httpx", owner: "encode", repo: "httpx", profile: PROFILE_PYTHON },
  { label: "ts-backend · prisma", owner: "prisma", repo: "prisma", profile: PROFILE_TS_BACKEND },
  { label: "ts-react-mid · nextjs", owner: "vercel", repo: "next.js", profile: PROFILE_TS_REACT },
];

export const repoKey = (q: { owner: string; repo: string }) => `${q.owner}/${q.repo}`;
export const fileKey = (q: { owner: string; repo: string }) => `${q.owner}__${q.repo}`.replace(/[^A-Za-z0-9_.-]/g, "_");

export function profileText(p: UserProfile): string {
  return p.skills.map((s) => `${s.skill} ${s.level}/5`).join(", ");
}
