import { type Counter, addAll, bump, localDay, mostCommon, monthlyCounts, total } from "./counter.ts";

export type TranscriptEntry = {
  type?: string;
  timestamp?: string;
  isSidechain?: boolean;
  isMeta?: boolean;
  cwd?: string;
  isCompactSummary?: boolean;
  origin?: { kind?: string };
  entrypoint?: string;
  message?: { model?: string; content?: unknown };
};

export type TranscriptFile = { relativePath: string; path: string };

export type TranscriptSummary = {
  isSubagent: boolean;
  isHeadless: boolean;
  cwd?: string;
  first?: Date;
  prompts: { at: Date; words: number; text: string }[];
  tools: Counter;
  models: Counter;
};

export type YearStats = {
  sessionsPerProject: Counter;
  subagentRuns: number;
  headlessSessions: number;
  headlessPrompts: number;
  promptsPerDay: Counter;
  promptsPerHour: number[];
  promptsPerWeekday: Counter;
  promptWords: number;
  phrases: Counter;
  tools: Counter;
  models: Counter;
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const SYNTHETIC_MODEL = "<synthetic>";
const HEADLESS_ENTRYPOINT = "sdk-cli";

export function preferLiveTranscripts(live: TranscriptFile[], archived: TranscriptFile[]): TranscriptFile[] {
  const byPath = new Map(archived.map((file) => [file.relativePath, file]));
  for (const file of live) byPath.set(file.relativePath, file);
  return [...byPath.values()];
}

export function humanPromptText(entry: TranscriptEntry): string | undefined {
  if (entry.type !== "user" || entry.isSidechain || entry.isMeta || entry.isCompactSummary) return undefined;
  if (entry.origin?.kind !== undefined && entry.origin.kind !== "human") return undefined;
  const text = textOf(entry.message?.content).trim();
  return isTypedByHuman(text) ? text : undefined;
}

function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .filter((part) => part?.type === "text" && typeof part.text === "string")
    .map((part) => part.text)
    .join(" ");
}

function isTypedByHuman(text: string): boolean {
  if (text === "" || text.startsWith("<") || text.startsWith("[Request interrupted")) return false;
  return !text.slice(0, 20).includes("Caveat:");
}

export function summariseTranscript(entries: TranscriptEntry[], year: number, isSubagent: boolean): TranscriptSummary {
  const summary: TranscriptSummary = { isSubagent, isHeadless: false, prompts: [], tools: {}, models: {} };
  for (const entry of entries) {
    const at = entry.timestamp ? new Date(entry.timestamp) : undefined;
    if (!at || at.getFullYear() !== year) continue;
    summary.first ??= at;
    summary.cwd ??= entry.cwd;
    if (entry.entrypoint === HEADLESS_ENTRYPOINT) summary.isHeadless = true;
    if (entry.type === "assistant") countAssistantWork(summary, entry);
    const prompt = isSubagent ? undefined : humanPromptText(entry);
    if (prompt) summary.prompts.push({ at, words: wordCount(prompt), text: prompt });
  }
  return summary;
}

function countAssistantWork(summary: TranscriptSummary, entry: TranscriptEntry): void {
  const { model, content } = entry.message ?? {};
  if (model && model !== SYNTHETIC_MODEL) bump(summary.models, model);
  if (!Array.isArray(content)) return;
  for (const part of content) if (part?.type === "tool_use") bump(summary.tools, String(part.name));
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

export function phraseCounts(text: string, phrases: string[]): Counter {
  const lower = text.toLowerCase();
  const counts: Counter = {};
  for (const phrase of phrases) counts[phrase] = lower.match(wholePhrase(phrase))?.length ?? 0;
  return counts;
}

function wholePhrase(phrase: string): RegExp {
  const escaped = phrase.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`, "gu");
}

export function emptyYearStats(): YearStats {
  return {
    sessionsPerProject: {},
    subagentRuns: 0,
    headlessSessions: 0,
    headlessPrompts: 0,
    promptsPerDay: {},
    promptsPerHour: Array<number>(24).fill(0),
    promptsPerWeekday: {},
    promptWords: 0,
    phrases: {},
    tools: {},
    models: {},
  };
}

export function addTranscript(stats: YearStats, summary: TranscriptSummary, phrases: string[], home: string): void {
  if (!summary.first) return;
  addAll(stats.tools, summary.tools);
  addAll(stats.models, summary.models);
  if (summary.isSubagent) {
    stats.subagentRuns += 1;
    return;
  }
  if (summary.isHeadless) {
    stats.headlessSessions += 1;
    stats.headlessPrompts += summary.prompts.length;
    return;
  }
  bump(stats.sessionsPerProject, projectName(summary.cwd, home));
  for (const prompt of summary.prompts) addPrompt(stats, prompt, phrases);
}

function addPrompt(stats: YearStats, prompt: TranscriptSummary["prompts"][number], phrases: string[]): void {
  bump(stats.promptsPerDay, localDay(prompt.at));
  stats.promptsPerHour[prompt.at.getHours()] += 1;
  bump(stats.promptsPerWeekday, WEEKDAYS[prompt.at.getDay()]);
  stats.promptWords += prompt.words;
  addAll(stats.phrases, phraseCounts(prompt.text, phrases));
}

export function projectName(cwd: string | undefined, home: string): string {
  if (!cwd) return "(unknown)";
  return cwd.startsWith(home) ? `~${cwd.slice(home.length)}` : cwd;
}

export function yearReport(stats: YearStats, year: number) {
  const days = Object.keys(stats.promptsPerDay).sort();
  return {
    year,
    sessions: total(stats.sessionsPerProject),
    subagentRuns: stats.subagentRuns,
    headlessSessions: stats.headlessSessions,
    headlessPrompts: stats.headlessPrompts,
    prompts: total(stats.promptsPerDay),
    promptWords: stats.promptWords,
    activeDays: days.length,
    firstDay: days.at(0) ?? null,
    lastDay: days.at(-1) ?? null,
    promptsPerMonth: monthlyCounts(stats.promptsPerDay),
    promptsPerHour: stats.promptsPerHour,
    promptsPerWeekday: stats.promptsPerWeekday,
    busiestDays: mostCommon(stats.promptsPerDay, 5),
    phrases: stats.phrases,
    toolCalls: total(stats.tools),
    tools: mostCommon(stats.tools, 20),
    models: mostCommon(stats.models, 10),
    projects: mostCommon(stats.sessionsPerProject, 20).map(([project, sessions]) => ({ project, sessions })),
  };
}
