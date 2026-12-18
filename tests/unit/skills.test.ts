import { test } from "node:test";
import assert from "node:assert/strict";
import { isGeneralTopic, normalizeSkill, projectNames } from "../../lib/analysis/skills";

test("framework spellings collapse to one key", () => {
  for (const [a, b] of [
    ["React.js", "React"],
    ["ReactJS", "react"],
    ["NextJS", "Next.js"],
    ["next.js", "Next"],
    ["Node.js", "NodeJS"],
    ["Vue.js", "vue"],
    ["Express.js", "express"],
  ]) {
    assert.equal(normalizeSkill(a), normalizeSkill(b), `${a} vs ${b}`);
  }
});

test("aliases map to the canonical language", () => {
  assert.equal(normalizeSkill("JS"), "javascript");
  assert.equal(normalizeSkill("ts"), "typescript");
  assert.equal(normalizeSkill("Golang"), "go");
  assert.equal(normalizeSkill("Postgres"), "postgresql");
  assert.equal(normalizeSkill("C#"), "csharp");
});

test("different skills stay different", () => {
  assert.notEqual(normalizeSkill("Java"), normalizeSkill("JavaScript"));
  assert.notEqual(normalizeSkill("React"), normalizeSkill("Preact"));
  assert.notEqual(normalizeSkill("C"), normalizeSkill("C++"));
});

test("general topics are told apart from languages and tools", () => {
  for (const t of ["Testing", "ORM", "code generation", "Networking"]) assert.equal(isGeneralTopic(t), true, t);
  for (const t of ["SQLite", "MSSQL", "pytest", "asyncio", "CSS", "React"]) assert.equal(isGeneralTopic(t), false, t);
});

test("project names cover the repo and its sibling packages, not other tools", () => {
  const names = projectNames({ owner: "drizzle-team", repo: "drizzle-orm" }, ["drizzle-kit", "docs"], ["TypeScript"]);
  assert.ok(names.has(normalizeSkill("Drizzle ORM")));
  assert.ok(names.has(normalizeSkill("drizzle-kit")));
  assert.ok(!names.has("docs"));
  // "react" here is a real requirement, not the project's name.
  assert.ok(!projectNames({ owner: "o", repo: "react-table" }, ["packages/react"], []).has("react"));
});

test("a project named after its language still requires that language", () => {
  assert.equal(projectNames({ owner: "golang", repo: "go" }, [], ["Go"]).has("go"), false);
});
