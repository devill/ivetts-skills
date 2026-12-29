import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parsePositive, parseYear } from "./cli-args.ts";

describe("parseYear", () => {
  it("reads a four-digit year", () => assert.equal(parseYear("2026"), 2026));

  for (const text of ["", "twenty", "26", "2026.5", "NaN"]) {
    it(`refuses "${text}"`, () => assert.throws(() => parseYear(text), /--year must be a year like 2026/));
  }
});

describe("parsePositive", () => {
  it("reads a positive number", () => assert.equal(parsePositive("--max-mb", "99.5"), 99.5));

  for (const text of ["", "abc", "0", "-5"]) {
    it(`refuses "${text}"`, () => assert.throws(() => parsePositive("--max-mb", text), /--max-mb must be a number above 0/));
  }
});
