// Provider for an APPROVED SCENARIO (TypeScript / Jest + `approvals`).
//
// The key move mirrors the Python template: the case input (prices, quantities,
// date) is parsed *back out of the approved output file itself*. One file carries
// the whole story, so the entire case reviews as a single diff.
//
// For a plain constrained test (input format differs from output), glob the input
// files instead and let the namer map each to its approved output.

import * as fs from "fs";
import * as path from "path";

const ITEM = /(\w+) x (\d+) @ ([\d.]+) = [\d.]+/g;
const DATE = /Date: (\d{4}-\d{2}-\d{2})/;

export interface ParsedReceipt {
  name: string;
  today: string;
  prices: Array<[string, number]>;
  quantities: Array<[string, number]>;
}

function parseReceipt(approvedFile: string): ParsedReceipt {
  const text = fs.readFileSync(approvedFile, "utf8").replace(/\n+$/, "");
  const name = path.basename(approvedFile).replace(/\.approved\.txt$/, "");

  const prices: Array<[string, number]> = [];
  const quantities: Array<[string, number]> = [];
  for (const [, item, qty, price] of text.matchAll(ITEM)) {
    prices.push([item, parseFloat(price)]);
    quantities.push([item, parseInt(qty, 10)]);
  }

  const dateMatch = DATE.exec(text);
  if (!dateMatch) throw new Error(`No Date in ${approvedFile}`);

  return { name, today: dateMatch[1], prices, quantities };
}

export function receiptProvider(approvedDir: string): ParsedReceipt[] {
  return fs
    .readdirSync(approvedDir)
    .filter((f) => f.endsWith(".approved.txt"))
    .sort()
    .map((f) => parseReceipt(path.join(approvedDir, f)));
}
