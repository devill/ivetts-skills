import assert from "node:assert/strict";
import { it } from "node:test";
import { captureCommand, runCommand } from "./run-command.ts";

const env = process.env;

function run(argv: string[], timeoutMs = 5000) {
  return runCommand({ argv, env, timeoutMs });
}

it("gives the stdout of a command that succeeds", async () => {
  assert.deepEqual(await run(["printf", "hello"]), { ok: true, stdout: "hello" });
});

it("passes the arguments without a shell", async () => {
  assert.deepEqual(await run(["printf", "%s", "$HOME; echo x"]), { ok: true, stdout: "$HOME; echo x" });
});

it("closes stdin, so a command reading it does not wait", async () => {
  assert.deepEqual(await run(["cat"]), { ok: true, stdout: "" });
});

it("reports the last non-empty stderr line of a command that fails", async () => {
  const outcome = await run(["sh", "-c", "echo first >&2; echo last >&2; echo >&2; exit 1"]);
  assert.deepEqual(outcome, { ok: false, error: "last" });
});

it("reports the exit code of a command that fails silently", async () => {
  assert.deepEqual(await run(["sh", "-c", "exit 3"]), { ok: false, error: "exited with code 3" });
});

it("reports a command that does not exist", async () => {
  assert.deepEqual(await run(["no-such-command-for-camera-tests"]), { ok: false, error: "command not found" });
});

it("stops a command that runs too long, with its children", async () => {
  const started = Date.now();
  assert.deepEqual(await run(["sh", "-c", "sleep 30 & wait"], 100), { ok: false, error: "timed out" });
  assert.ok(Date.now() - started < 5000);
});

it("captures stdout and stderr of a command that fails", async () => {
  const output = await captureCommand({ argv: ["sh", "-c", "echo out; echo err >&2; exit 251"], env, timeoutMs: 5000 });
  assert.deepEqual(output, { exited: true, code: 251, stdout: "out\n", stderr: "err\n" });
});
