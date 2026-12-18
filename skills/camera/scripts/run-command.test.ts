import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { captureCommand, runCommand } from "./run-command.ts";

const env = process.env;

function run(argv: string[], timeoutMs = 5000) {
  return runCommand({ argv, env, timeoutMs });
}

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== "ESRCH";
  }
}

async function isGoneSoon(pid: number): Promise<boolean> {
  for (let tries = 0; tries < 20 && isRunning(pid); tries++) await sleep(50);
  return !isRunning(pid);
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
  const pidFile = join(await mkdtemp(join(tmpdir(), "run-command-")), "grandchild.pid");
  const outcome = await run(["sh", "-c", `sleep 30 & echo $! > '${pidFile}'; wait`], 300);
  assert.deepEqual(outcome, { ok: false, error: "timed out" });
  assert.equal(await isGoneSoon(Number(await readFile(pidFile, "utf8"))), true);
});

it("captures stdout and stderr of a command that fails", async () => {
  const output = await captureCommand({ argv: ["sh", "-c", "echo out; echo err >&2; exit 251"], env, timeoutMs: 5000 });
  assert.deepEqual(output, { exited: true, code: 251, stdout: "out\n", stderr: "err\n" });
});
