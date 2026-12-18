import { type ChildProcess, spawn } from "node:child_process";

export type CommandRun = { argv: string[]; env: NodeJS.ProcessEnv; timeoutMs: number };
export type CommandOutcome = { ok: true; stdout: string } | { ok: false; error: string };
export type CommandOutput = { exited: true; code: number | null; stdout: string; stderr: string } | { exited: false; error: string };

type Output = { stdout: string; stderr: string };
const TIMED_OUT: CommandOutput = { exited: false, error: "timed out" };

export async function runCommand(run: CommandRun): Promise<CommandOutcome> {
  const output = await captureCommand(run);
  if (!output.exited) return { ok: false, error: output.error };
  if (output.code === 0) return { ok: true, stdout: output.stdout };
  return { ok: false, error: lastLine(output.stderr) ?? `exited with code ${output.code}` };
}

export function captureCommand({ argv, env, timeoutMs }: CommandRun): Promise<CommandOutput> {
  const child = spawn(argv[0], argv.slice(1), { env, stdio: "pipe", detached: true });
  child.stdin.on("error", () => {});
  child.stdin.end();
  return outputWithin(child, timeoutMs);
}

export function lastLine(text: string): string | undefined {
  return text.split(/\r?\n/).filter((line) => line.trim() !== "").at(-1);
}

function outputWithin(child: ChildProcess, timeoutMs: number): Promise<CommandOutput> {
  let timer: NodeJS.Timeout | undefined;
  const timedOut = new Promise<CommandOutput>((resolve) => {
    timer = setTimeout(() => resolve(stopped(child)), timeoutMs);
  });
  return Promise.race([outputOf(child), timedOut]).finally(() => clearTimeout(timer));
}

function stopped(child: ChildProcess): CommandOutput {
  child.stdout?.destroy();
  child.stderr?.destroy();
  if (child.pid !== undefined) killGroupIfRunning(child.pid);
  return TIMED_OUT;
}

function killGroupIfRunning(pid: number): void {
  try {
    process.kill(-pid, "SIGKILL");
  } catch {}
}

function outputOf(child: ChildProcess): Promise<CommandOutput> {
  const output: Output = { stdout: "", stderr: "" };
  child.stdout?.setEncoding("utf8").on("data", (chunk: string) => (output.stdout += chunk));
  child.stderr?.setEncoding("utf8").on("data", (chunk: string) => (output.stderr += chunk));
  return new Promise((resolve) => {
    child.on("error", (error: NodeJS.ErrnoException) => resolve({ exited: false, error: spawnError(error) }));
    child.on("close", (code) => resolve({ exited: true, code, ...output }));
  });
}

function spawnError(error: NodeJS.ErrnoException): string {
  return error.code === "ENOENT" ? "command not found" : (error.code ?? "could not start");
}
