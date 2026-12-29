import { createReadStream, existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join, sep } from "node:path";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import { createGunzip } from "node:zlib";
import {
  type TranscriptEntry,
  type TranscriptFile,
  addTranscript,
  emptyYearStats,
  preferLiveTranscripts,
  summariseTranscript,
  yearReport,
} from "./claude-transcripts.ts";
import { orUsageError, parseYear } from "./cli-args.ts";

const DEFAULT_PHRASES = "please,thanks,thank you,why,wait,yes,no,great,perfect,love,oops,hmm,wow";

const { values } = parseArgs({
  options: {
    year: { type: "string", default: String(new Date().getFullYear()) },
    projects: { type: "string", default: join(homedir(), ".claude", "projects") },
    archives: { type: "string" },
    words: { type: "string", default: DEFAULT_PHRASES },
  },
});

async function transcriptFiles(folder: string | undefined, extension: string): Promise<TranscriptFile[]> {
  if (!folder || !existsSync(folder)) return [];
  const names = await readdir(folder, { recursive: true });
  return names
    .filter((name) => name.endsWith(extension))
    .map((name) => ({ relativePath: name.slice(0, name.length - extension.length), path: join(folder, name) }));
}

async function readEntries(path: string): Promise<TranscriptEntry[]> {
  const raw = createReadStream(path);
  const input = path.endsWith(".gz") ? raw.pipe(createGunzip()) : raw;
  const entries: TranscriptEntry[] = [];
  for await (const line of createInterface({ input, crlfDelay: Infinity })) {
    const entry = parseLine(line);
    if (entry) entries.push(entry);
  }
  return entries;
}

function parseLine(line: string): TranscriptEntry | undefined {
  try {
    return JSON.parse(line);
  } catch {
    return undefined;
  }
}

const year = orUsageError(() => parseYear(values.year));
const phrases = values.words.split(",").map((phrase) => phrase.trim()).filter(Boolean);
const files = preferLiveTranscripts(
  await transcriptFiles(values.projects, ".jsonl"),
  await transcriptFiles(values.archives, ".jsonl.gz"),
);
const stats = emptyYearStats();
for (const file of files) {
  const isSubagent = file.relativePath.includes(`${sep}subagents${sep}`);
  addTranscript(stats, summariseTranscript(await readEntries(file.path), year, isSubagent), phrases, homedir());
}
console.log(JSON.stringify({ transcriptFiles: files.length, ...yearReport(stats, year) }, null, 1));
