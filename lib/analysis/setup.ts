/** Setup steps read from a repo's own files. Nothing here is guessed by AI, and every step names its file. */

export interface SetupFiles {
  /** Names in the repo's root folder. */
  root: string[];
  packageJson: string | null;
  /** .nvmrc or .node-version. */
  nodeVersion: { file: string; text: string } | null;
  pythonVersion: string | null;
  pyproject: string | null;
}

export interface SetupStep {
  label: string;
  /** A command to run, or null when the step is a fact such as a version. */
  command: string | null;
  note: string | null;
  file: string;
}

const JS_INSTALL: Array<[string, string, string]> = [
  ["pnpm-lock.yaml", "pnpm", "pnpm install"],
  ["yarn.lock", "yarn", "yarn install"],
  ["bun.lock", "bun", "bun install"],
  ["bun.lockb", "bun", "bun install"],
  ["package-lock.json", "npm", "npm ci"],
];

const OTHER_INSTALL: Array<[string, string]> = [
  ["uv.lock", "uv sync"],
  ["poetry.lock", "poetry install"],
  ["Cargo.lock", "cargo build"],
  ["go.mod", "go mod download"],
  ["Gemfile.lock", "bundle install"],
];

const SCRIPTS: Array<[string, string]> = [
  ["dev", "Run locally"],
  ["build", "Build"],
  ["test", "Test"],
  ["lint", "Lint"],
  ["typecheck", "Check types"],
];

const JS_LANGUAGES = new Set(["JavaScript", "TypeScript", "Vue", "Svelte", "Astro", "MDX", "HTML", "CSS"]);

interface PackageJson {
  scripts?: Record<string, unknown>;
  engines?: { node?: unknown };
  packageManager?: unknown;
}

function parsePackageJson(text: string | null): PackageJson | null {
  if (!text) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === "object" ? (parsed as PackageJson) : null;
  } catch {
    return null;
  }
}

/** A script that only tells you to run something else: it prints a message and fails. */
const isPlaceholder = (body: string) => /exit\(?\s*1\b/.test(body) && /\b(echo|console\.(error|log))\b/.test(body);

const short = (s: string, max = 120) => (s.length > max ? `${s.slice(0, max)}…` : s);

export function setupSteps(files: SetupFiles, primaryLanguage: string | null): SetupStep[] {
  const steps: SetupStep[] = [];
  const has = (name: string) => files.root.includes(name);
  const pkg = parsePackageJson(files.packageJson);

  const node = files.nodeVersion?.text.trim().split("\n")[0];
  if (files.nodeVersion && node) {
    steps.push({ label: "Node version", command: null, note: short(node, 40), file: files.nodeVersion.file });
  } else if (typeof pkg?.engines?.node === "string") {
    steps.push({ label: "Node version", command: null, note: short(pkg.engines.node, 40), file: "package.json" });
  }
  const python = files.pythonVersion?.trim().split("\n")[0];
  const requires = files.pyproject?.match(/^requires-python\s*=\s*["']([^"']+)["']/m)?.[1];
  if (python) steps.push({ label: "Python version", command: null, note: short(python, 40), file: ".python-version" });
  else if (requires) steps.push({ label: "Python version", command: null, note: short(requires, 40), file: "pyproject.toml" });

  for (const [file, command] of OTHER_INSTALL) {
    if (has(file)) steps.push({ label: "Install", command, note: null, file });
  }

  if (pkg) {
    const jsOnly = primaryLanguage && !JS_LANGUAGES.has(primaryLanguage) ? "JavaScript part only" : null;
    const lock = JS_INSTALL.find(([file]) => has(file));
    const declared = typeof pkg.packageManager === "string" ? pkg.packageManager.split("@")[0] : null;
    const manager = lock?.[1] ?? (["pnpm", "yarn", "bun"].includes(declared ?? "") ? declared! : "npm");
    steps.push({ label: "Install", command: lock?.[2] ?? `${manager} install`, note: jsOnly, file: lock?.[0] ?? "package.json" });
    for (const [name, label] of SCRIPTS) {
      const body = pkg.scripts?.[name];
      if (typeof body !== "string") continue;
      if (isPlaceholder(body)) {
        steps.push({ label, command: null, note: `The root "${name}" script only prints a message. Check the contributing guide.`, file: "package.json" });
        continue;
      }
      const runs = `runs: ${short(body)}`;
      steps.push({ label, command: `${manager} run ${name}`, note: jsOnly ? `${jsOnly}; ${runs}` : runs, file: "package.json" });
    }
  }

  if (has("Makefile")) steps.push({ label: "More commands", command: null, note: "See the targets in the Makefile", file: "Makefile" });
  if (has(".devcontainer") || has(".devcontainer.json")) {
    steps.push({
      label: "Ready-made environment",
      command: null,
      note: "Has a dev container, so you can open it in VS Code or Codespaces without installing tools",
      file: has(".devcontainer") ? ".devcontainer" : ".devcontainer.json",
    });
  }
  return steps;
}
