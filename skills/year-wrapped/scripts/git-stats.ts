import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { join, relative } from "node:path";
import { parseArgs, promisify } from "node:util";
import { orUsageError, parseYear } from "./cli-args.ts";
import { type Commit, LOG_FORMAT, authoredBy, parseLog, yearSummary } from "./git-history.ts";

const MAX_DEPTH = 4;
const SKIPPED_FOLDERS = new Set(["node_modules", "vendor", "dist", "build", "target"]);
const run = promisify(execFile);

const { values } = parseArgs({
  options: {
    year: { type: "string", default: String(new Date().getFullYear()) },
    root: { type: "string" },
    author: { type: "string" },
  },
});

if (!values.root || !values.author) {
  console.error("usage: git-stats.ts --year 2026 --root DIR --author 'Name,email@x.org'");
  process.exit(2);
}
const year = orUsageError(() => parseYear(values.year));

async function findRepos(folder: string, depth = 0): Promise<string[]> {
  if (existsSync(join(folder, ".git"))) return [folder];
  if (depth >= MAX_DEPTH) return [];
  const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
  const children = entries.filter((entry) => entry.isDirectory() && !entry.name.startsWith(".") && !SKIPPED_FOLDERS.has(entry.name));
  const found = await Promise.all(children.map((child) => findRepos(join(folder, child.name), depth + 1)));
  return found.flat();
}

async function commitsIn(repo: string, root: string): Promise<Commit[]> {
  try {
    const { stdout } = await run("git", ["-C", repo, "log", "--branches", "--tags", "--remotes", `--format=${LOG_FORMAT}`], { maxBuffer: 1 << 30 });
    return parseLog(stdout, relative(root, repo) || ".");
  } catch {
    return [];
  }
}

const repos = (await findRepos(values.root)).sort();
if (!repos.length) {
  console.error(`no git repository found under ${values.root} (searched ${MAX_DEPTH} folders deep)`);
  process.exit(2);
}
const commits: Commit[] = [];
for (const repo of repos) commits.push(...(await commitsIn(repo, values.root)));
const summary = yearSummary(commits, year, authoredBy(values.author.split(",")));
console.log(JSON.stringify({ reposScanned: repos.length, authors: values.author, ...summary }, null, 1));
