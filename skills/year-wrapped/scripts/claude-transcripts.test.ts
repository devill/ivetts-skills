import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  type TranscriptEntry,
  addTranscript,
  emptyYearStats,
  humanPromptText,
  phraseCounts,
  preferLiveTranscripts,
  projectName,
  summariseTranscript,
  yearReport,
} from "./claude-transcripts.ts";

const typed = (text: unknown, extra: Partial<TranscriptEntry> = {}): TranscriptEntry => ({
  type: "user",
  timestamp: "2026-03-04T10:00:00",
  message: { content: text },
  ...extra,
});

const toolUse = (name: string, timestamp = "2026-03-04T10:01:00"): TranscriptEntry => ({
  type: "assistant",
  timestamp,
  message: { model: "model-a", content: [{ type: "tool_use", name }] },
});

describe("humanPromptText", () => {
  it("keeps a typed string prompt", () => {
    assert.equal(humanPromptText(typed("  fix the test  ")), "fix the test");
  });

  it("joins the text parts of a list prompt", () => {
    assert.equal(humanPromptText(typed([{ type: "text", text: "a" }, { type: "image" }, { type: "text", text: "b" }])), "a b");
  });

  for (const [why, entry] of [
    ["tool results", typed([{ type: "tool_result", content: "ok" }])],
    ["empty text", typed("   ")],
    ["harness tags", typed("<command-name>/clear</command-name>")],
    ["interruptions", typed("[Request interrupted by user]")],
    ["caveats", typed("Caveat: the messages below")],
    ["sidechain messages", typed("hi", { isSidechain: true })],
    ["meta messages", typed("hi", { isMeta: true })],
    ["assistant messages", typed("hi", { type: "assistant" })],
    ["compaction summaries", typed("This session is being continued from a previous conversation", { isCompactSummary: true })],
    ["messages from a non-human origin", typed("task finished", { origin: { kind: "task-notification" } })],
  ] as const) {
    it(`ignores ${why}`, () => assert.equal(humanPromptText(entry), undefined));
  }
});

describe("humanPromptText origin", () => {
  it("keeps a message whose origin is human", () => {
    assert.equal(humanPromptText(typed("hi", { origin: { kind: "human" } })), "hi");
  });

  it("keeps a message whose origin names a repo, not a kind", () => {
    assert.equal(humanPromptText(typed("hi", { origin: { host: "github.com" } })), "hi");
  });
});

describe("summariseTranscript", () => {
  it("is inactive when nothing falls in the year", () => {
    const summary = summariseTranscript([typed("hi", { timestamp: "2025-12-31T23:00:00" })], 2026, false);
    assert.equal(summary.first, undefined);
    assert.equal(summary.prompts.length, 0);
  });

  it("counts prompts, tools and models inside the year only", () => {
    const summary = summariseTranscript(
      [typed("one two three", { cwd: "/w" }), toolUse("Bash"), toolUse("Read", "2027-01-01T00:00:00"), typed("hi", { timestamp: undefined })],
      2026,
      false,
    );
    assert.deepEqual(summary.prompts.map((prompt) => prompt.words), [3]);
    assert.deepEqual(summary.tools, { Bash: 1 });
    assert.deepEqual(summary.models, { "model-a": 1 });
    assert.equal(summary.cwd, "/w");
  });

  it("ignores synthetic models", () => {
    const summary = summariseTranscript([{ type: "assistant", timestamp: "2026-01-01T09:00:00", message: { model: "<synthetic>" } }], 2026, false);
    assert.deepEqual(summary.models, {});
  });

  it("counts no prompts in a sub-agent transcript", () => {
    assert.equal(summariseTranscript([typed("do the thing")], 2026, true).prompts.length, 0);
  });
});

describe("preferLiveTranscripts", () => {
  it("keeps one copy per relative path, the live one", () => {
    const files = preferLiveTranscripts(
      [{ relativePath: "p/a", path: "live/p/a.jsonl" }],
      [{ relativePath: "p/a", path: "arch/p/a.jsonl.gz" }, { relativePath: "p/b", path: "arch/p/b.jsonl.gz" }],
    );
    assert.deepEqual(files.map((file) => file.path).sort(), ["arch/p/b.jsonl.gz", "live/p/a.jsonl"]);
  });
});

describe("phraseCounts", () => {
  it("counts whole words and phrases, case-insensitively", () => {
    assert.deepEqual(phraseCounts("Please, thank you. PLEASE pleased no-no", ["please", "thank you", "no", "why"]), {
      please: 2,
      "thank you": 1,
      no: 2,
      why: 0,
    });
  });

  it("treats regex characters in a phrase literally", () => {
    assert.deepEqual(phraseCounts("why? why", ["why?"]), { "why?": 1 });
  });
});

describe("projectName", () => {
  it("shortens the home folder to ~", () => assert.equal(projectName("/home/me/code/x", "/home/me"), "~/code/x"));
  it("keeps other paths", () => assert.equal(projectName("/srv/x", "/home/me"), "/srv/x"));
  it("names a missing folder", () => assert.equal(projectName(undefined, "/home/me"), "(unknown)"));
});

describe("headless runs", () => {
  it("reports SDK runs separately and keeps their prompts out of the typed prompts", () => {
    const stats = emptyYearStats();
    const headless = summariseTranscript([typed("run the nightly job", { entrypoint: "sdk-cli" }), toolUse("Bash")], 2026, false);
    addTranscript(stats, headless, ["job"], "/home/me");

    const report = yearReport(stats, 2026);
    assert.equal(report.sessions, 0);
    assert.equal(report.prompts, 0);
    assert.deepEqual(report.phrases, {});
    assert.equal(report.headlessSessions, 1);
    assert.equal(report.headlessPrompts, 1);
    assert.equal(report.toolCalls, 1);
  });
});

describe("yearReport", () => {
  it("reports zeros for an empty year", () => {
    const report = yearReport(emptyYearStats(), 2026);
    assert.equal(report.sessions, 0);
    assert.equal(report.prompts, 0);
    assert.equal(report.firstDay, null);
    assert.deepEqual(report.promptsPerMonth, Array(12).fill(0));
  });

  it("adds sessions, sub-agent runs and prompts across transcripts", () => {
    const stats = emptyYearStats();
    const session = summariseTranscript([typed("please go", { cwd: "/home/me/a" }), toolUse("Bash", "2026-03-04T12:30:00")], 2026, false);
    const later = summariseTranscript([typed("thanks", { timestamp: "2026-07-01T23:00:00", cwd: "/home/me/a" })], 2026, false);
    const subagent = summariseTranscript([toolUse("Read")], 2026, true);
    for (const summary of [session, later, subagent]) addTranscript(stats, summary, ["please", "thanks"], "/home/me");

    const report = yearReport(stats, 2026);
    assert.equal(report.sessions, 2);
    assert.equal(report.subagentRuns, 1);
    assert.equal(report.prompts, 2);
    assert.equal(report.promptWords, 3);
    assert.equal(report.toolCalls, 2);
    assert.equal(report.promptsPerMonth[2], 1);
    assert.equal(report.promptsPerMonth[6], 1);
    assert.equal(report.promptsPerHour[23], 1);
    assert.deepEqual(report.phrases, { please: 1, thanks: 1 });
    assert.deepEqual(report.projects, [{ project: "~/a", sessions: 2 }]);
    assert.equal("longestSessions" in report, false);
    assert.equal(report.headlessSessions, 0);
    assert.equal(report.firstDay, "2026-03-04");
    assert.equal(report.lastDay, "2026-07-01");
  });
});
