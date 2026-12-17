import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeSkill } from "../../lib/analysis/skills";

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
