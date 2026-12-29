import { type Counter, bump, mostCommon, monthlyCounts } from "./counter.ts";

export type Commit = { hash: string; day: string; authorName: string; authorEmail: string; repo: string };

export const LOG_FORMAT = "%H%x09%aI%x09%an%x09%ae";

export function parseLog(text: string, repo: string): Commit[] {
  return text
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => {
      const [hash, authorDate, authorName, authorEmail] = line.split("\t");
      return { hash, day: authorDate.slice(0, 10), authorName, authorEmail, repo };
    });
}

export function authoredBy(identities: string[]): (commit: Commit) => boolean {
  const mine = new Set(identities.map(normalised).filter(Boolean));
  return (commit) => mine.has(normalised(commit.authorName)) || mine.has(normalised(commit.authorEmail));
}

function normalised(identity: string): string {
  return identity.trim().toLowerCase();
}

export function uniqueByHash(commits: Commit[]): Commit[] {
  const byHash = new Map<string, Commit>();
  for (const commit of commits) if (!byHash.has(commit.hash)) byHash.set(commit.hash, commit);
  return [...byHash.values()];
}

export function daysInYear(year: number): number {
  return (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86_400_000;
}

export function yearSummary(allCommits: Commit[], year: number, isAuthor: (commit: Commit) => boolean) {
  const mine = uniqueByHash(allCommits.filter((commit) => isAuthor(commit) && commit.day.startsWith(`${year}-`)));
  const perDay: Counter = {};
  const perRepo: Counter = {};
  for (const commit of mine) {
    bump(perDay, commit.day);
    bump(perRepo, commit.repo);
  }
  return {
    year,
    uniqueCommits: mine.length,
    commitDays: Object.keys(perDay).length,
    daysInYear: daysInYear(year),
    perMonth: monthlyCounts(perDay),
    busiestDays: mostCommon(perDay, 5),
    perRepo: mostCommon(perRepo, Infinity).map(([repo, commits]) => ({ repo, commits })),
    newRepos: reposStartedIn(allCommits, year, new Set(Object.keys(perRepo))),
    perDay: Object.fromEntries(Object.entries(perDay).sort()),
  };
}

function reposStartedIn(allCommits: Commit[], year: number, reposWithMyCommits: Set<string>) {
  const firstCommits = new Map<string, Commit>();
  for (const commit of allCommits) {
    const first = firstCommits.get(commit.repo);
    if (!first || commit.day < first.day) firstCommits.set(commit.repo, commit);
  }
  const started = [...firstCommits.values()]
    .filter((first) => first.day.startsWith(`${year}-`) && reposWithMyCommits.has(first.repo))
    .sort((a, b) => a.day.localeCompare(b.day) || a.repo.localeCompare(b.repo));
  return uniqueByHash(started).map((first) => ({ repo: first.repo, firstCommit: first.day }));
}
