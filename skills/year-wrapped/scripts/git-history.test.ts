import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type Commit, authoredBy, daysInYear, parseLog, uniqueByHash, yearSummary } from "./git-history.ts";

const commit = (hash: string, day: string, repo = "a", authorName = "Me", authorEmail = "me@x.org"): Commit => ({
  hash,
  day,
  repo,
  authorName,
  authorEmail,
});
const anyone = () => true;

describe("parseLog", () => {
  it("reads nothing from an empty log", () => assert.deepEqual(parseLog("\n", "a"), []));

  it("keeps the author's own calendar day", () => {
    assert.deepEqual(parseLog("abc\t2026-12-31T23:30:00-08:00\tMe Too\tme@x.org\n", "repo"), [
      commit("abc", "2026-12-31", "repo", "Me Too"),
    ]);
  });
});

describe("authoredBy", () => {
  it("matches a name or an email, ignoring case", () => {
    const isMine = authoredBy(["me", "work@corp.com"]);
    assert.equal(isMine(commit("1", "2026-01-01", "a", "ME")), true);
    assert.equal(isMine(commit("1", "2026-01-01", "a", "Bob", "WORK@corp.com")), true);
    assert.equal(isMine(commit("1", "2026-01-01", "a", "Bob", "bob@x.org")), false);
  });

  it("matches only a whole name or a whole email", () => {
    const isAnn = authoredBy(["Ann", "ann@x.org"]);
    assert.equal(isAnn(commit("1", "2026-01-01", "a", "Joanna", "joanna@x.org")), false);
    assert.equal(isAnn(commit("1", "2026-01-01", "a", "Ann Smith", "smith@x.org")), false);
    assert.equal(isAnn(commit("1", "2026-01-01", "a", "Someone", "ann@x.org.uk")), false);
    assert.equal(isAnn(commit("1", "2026-01-01", "a", " ann ", "a@b.c")), true);
  });

  it("matches nobody with no patterns", () => {
    assert.equal(authoredBy([" ", ""])(commit("1", "2026-01-01")), false);
  });
});

describe("uniqueByHash", () => {
  it("keeps the first copy of a commit seen in several repos", () => {
    assert.deepEqual(uniqueByHash([commit("1", "2026-01-01", "a"), commit("1", "2026-01-01", "fork")]), [commit("1", "2026-01-01", "a")]);
  });
});

describe("daysInYear", () => {
  it("knows leap years", () => {
    assert.equal(daysInYear(2026), 365);
    assert.equal(daysInYear(2028), 366);
  });
});

describe("yearSummary", () => {
  it("is empty without commits", () => {
    const summary = yearSummary([], 2026, anyone);
    assert.equal(summary.uniqueCommits, 0);
    assert.deepEqual(summary.perMonth, Array(12).fill(0));
    assert.deepEqual(summary.newRepos, []);
  });

  it("counts my commits in the year once, per day, month and repo", () => {
    const commits = [
      commit("1", "2026-01-05", "a"),
      commit("1", "2026-01-05", "a-fork"),
      commit("2", "2026-01-05", "b"),
      commit("3", "2026-03-01", "b"),
      commit("4", "2025-12-31", "a"),
      commit("5", "2026-03-01", "b", "Other", "o@x.org"),
    ];
    const summary = yearSummary(commits, 2026, authoredBy(["me"]));
    assert.equal(summary.uniqueCommits, 3);
    assert.equal(summary.commitDays, 2);
    assert.equal(summary.perMonth[0], 2);
    assert.equal(summary.perMonth[2], 1);
    assert.deepEqual(summary.busiestDays, [["2026-01-05", 2], ["2026-03-01", 1]]);
    assert.deepEqual(summary.perRepo, [{ repo: "b", commits: 2 }, { repo: "a", commits: 1 }]);
    assert.deepEqual(summary.perDay, { "2026-01-05": 2, "2026-03-01": 1 });
  });

  it("lists repos whose first commit is in the year, once per shared history", () => {
    const commits = [
      commit("old", "2025-06-01", "old-repo"),
      commit("x", "2026-02-01", "old-repo"),
      commit("root", "2026-04-01", "new"),
      commit("root", "2026-04-01", "new-copy"),
      commit("y", "2026-05-01", "new"),
      commit("y", "2026-05-01", "new-copy"),
    ];
    assert.deepEqual(yearSummary(commits, 2026, anyone).newRepos, [{ repo: "new", firstCommit: "2026-04-01" }]);
  });

  it("leaves out a new repo where I made no commit in the year", () => {
    const commits = [commit("1", "2026-04-01", "theirs", "Other", "o@x.org")];
    assert.deepEqual(yearSummary(commits, 2026, authoredBy(["me"])).newRepos, []);
  });
});
