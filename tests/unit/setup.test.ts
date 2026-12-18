import { test } from "node:test";
import assert from "node:assert/strict";
import { setupSteps, type SetupFiles } from "../../lib/analysis/setup";

const files = (over: Partial<SetupFiles>): SetupFiles => ({
  root: [], packageJson: null, nodeVersion: null, pythonVersion: null, pyproject: null, ...over,
});

test("the lockfile decides the package manager, and each step names its file", () => {
  const steps = setupSteps(
    files({
      root: ["pnpm-lock.yaml", "package.json"],
      packageJson: JSON.stringify({ scripts: { test: "vitest", deploy: "x" }, engines: { node: ">=20" } }),
    }),
    "TypeScript",
  );
  assert.deepEqual(steps.map((s) => [s.command, s.file]), [
    [null, "package.json"],
    ["pnpm install", "pnpm-lock.yaml"],
    ["pnpm run test", "package.json"],
  ]);
});

test("a root test script that only prints an error is not suggested", () => {
  const packageJson = JSON.stringify({ scripts: { test: "node -e \"console.error('Run ./scripts/test.sh'); process.exit(1)\"" } });
  const step = setupSteps(files({ packageJson }), "TypeScript").find((s) => s.label === "Test")!;
  assert.equal(step.command, null);
  assert.match(step.note!, /only prints a message/);
});

test("package.json in a Python project is marked as the JavaScript part", () => {
  const steps = setupSteps(
    files({ root: ["uv.lock"], packageJson: JSON.stringify({ scripts: { test: "grunt test" } }), pyproject: 'requires-python = ">= 3.12"' }),
    "Python",
  );
  assert.equal(steps[0].note, ">= 3.12");
  assert.equal(steps[1].command, "uv sync");
  assert.match(steps.find((s) => s.label === "Test")!.note!, /JavaScript part only/);
});

test("broken or missing files give no steps instead of crashing", () => {
  assert.deepEqual(setupSteps(files({ packageJson: "{ not json" }), null), []);
  assert.deepEqual(setupSteps(files({}), null), []);
});
