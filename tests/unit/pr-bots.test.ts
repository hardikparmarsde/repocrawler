import { test } from "node:test";
import assert from "node:assert/strict";
import { detectPrBots } from "../../lib/analysis/pr-bots";

const detect = (text: string) => detectPrBots([{ name: "w.yml", text }]);
const onTarget = "on:\n  pull_request_target:\n    types: [opened]\npermissions:\n  pull-requests: write\n";
const onSchedule = "on:\n  schedule:\n    - cron: '0 0 * * *'\npermissions:\n  pull-requests: write\n";

test("a stale bot's PR timers are read, and its issue timers ignored", () => {
  const [bot] = detect(
    `${onSchedule}jobs:\n  s:\n    steps:\n      - uses: actions/stale@v9\n        with:\n          days-before-issue-stale: 365\n          days-before-pr-stale: 60 # two months\n          days-before-pr-close: 7\n`,
  );
  assert.equal(bot.kind, "inactivity");
  assert.match(bot.detail!, /60 days are marked stale, then closed 7 days later/);
});

test("stale bots that never close PRs are left out", () => {
  const off = `${onSchedule}jobs:\n  s:\n    steps:\n      - uses: actions/stale@v9\n        with:\n          days-before-pr-close: -1\n`;
  assert.deepEqual(detect(off), []);
  const issuesOnly = off.replace("pull-requests: write", "issues: write").replace("-1", "7");
  assert.deepEqual(detect(issuesOnly), []);
});

test("rule bots are described in the workflow's own words", () => {
  const jobs = detect(`name: PR Triaging\n${onTarget}jobs:\n  close-from-default-branch:\n    uses: o/r/.github/workflows/x.yml@v1\n`);
  assert.deepEqual([jobs[0].title, jobs[0].detail], ["PR Triaging", "close from default branch"]);

  const code = detect(
    `name: Guard\n${onTarget}jobs:\n  check:\n    steps:\n      - with:\n          script: |\n            await c.createComment({ body: \`This PR modifies dependency files, which only members of \${owner} may do. Thanks!\` });\n            await github.rest.pulls.update({ pull_number: 1, state: 'closed' });\n`,
  );
  assert.equal(code[0].detail, "This PR modifies dependency files, which only members of … may do.");
});

test("workflows that can't close an outsider's PR are ignored", () => {
  const body = "jobs:\n  x:\n    steps:\n      - name: Close PRs\n        run: gh pr close 1\n";
  assert.equal(detect(onTarget + body).length, 1);
  assert.deepEqual(detect("on:\n  workflow_dispatch:\n" + body), []);
  assert.deepEqual(detect("on: pull_request\n" + body), []);
  assert.deepEqual(detect(onTarget + "jobs:\n  clean:\n    steps:\n      - name: Remove reports on PR close\n        run: rm -r x\n"), []);
  assert.deepEqual(detect(onTarget + "jobs:\n  x:\n    steps:\n      # - run: gh pr close 1\n      - run: echo hi\n"), []);
});

test("a comment is quoted without the YAML around it", () => {
  const [bot] = detect(
    `name: autoclose\n${onTarget}jobs:\n  c:\n    steps:\n      - name: comment on a potential autoclose\n        env:\n          BODY: >\n            This pull request might be automatically closed in two weeks from now.\n\n            Thank you for it.\n`,
  );
  assert.equal(bot.detail, "This pull request might be automatically closed in two weeks from now.");
});
