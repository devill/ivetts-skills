import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, it } from "node:test";
import { readJsonOr, saveJsonAtomically } from "./json-file.ts";

let folder = "";

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "camera-json-"));
});

it("reads the JSON in a file", async () => {
  await writeFile(join(folder, "a.json"), '{"t1":5}');
  assert.deepEqual(await readJsonOr(join(folder, "a.json"), {}), { t1: 5 });
});

it("gives the fallback when the file is missing", async () => {
  assert.deepEqual(await readJsonOr(join(folder, "missing.json"), { none: true }), { none: true });
});

it("gives the fallback when the file holds corrupt JSON", async () => {
  await writeFile(join(folder, "a.json"), '{"t1":');
  assert.deepEqual(await readJsonOr(join(folder, "a.json"), {}), {});
});

it("saves JSON that only the owner can read, and leaves no temp file behind", async () => {
  await saveJsonAtomically(join(folder, "grants.json"), { t1: 5 });
  assert.deepEqual(JSON.parse(await readFile(join(folder, "grants.json"), "utf8")), { t1: 5 });
  assert.equal((await stat(join(folder, "grants.json"))).mode & 0o777, 0o600);
  assert.deepEqual(await readdir(folder), ["grants.json"]);
});

it("replaces the file that was there", async () => {
  await writeFile(join(folder, "grants.json"), '{"old":1}');
  await saveJsonAtomically(join(folder, "grants.json"), { new: 2 });
  assert.deepEqual(JSON.parse(await readFile(join(folder, "grants.json"), "utf8")), { new: 2 });
});
