import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type CameraAnswer, cameraAnswer, cameraRequest, listAnswer, openAppArgv, parseCameraArgs, USAGE } from "./camera-cli.ts";
import type { CameraRequest, Permit } from "./camera-request.ts";
import { readJsonOr } from "./json-file.ts";
import { type CameraResult, checkPhoto, photoResult } from "./photo-check.ts";
import { captureCommand, runCommand } from "./run-command.ts";
import { LIST_DEVICES_ARGV } from "./video-devices.ts";

const APP_PATH = join(import.meta.dirname, "..", "Agent Camera.app");
const APP_TIMEOUT_MS = 5 * 60 * 1000;
const LIST_TIMEOUT_MS = 15 * 1000;

type RequestFiles = { requestFile: string; resultFile: string };

async function photoThroughApp(request: CameraRequest): Promise<CameraResult> {
  const folder = await mkdtemp(join(tmpdir(), "agent-camera-"));
  const files = { requestFile: join(folder, "request.json"), resultFile: join(folder, "result.json") };
  try {
    await writeFile(files.requestFile, JSON.stringify(request));
    const permit = await askApp(files);
    return permit.ok ? photoResult(permit, await checkPhoto(permit.photoPath)) : permit;
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

async function askApp(files: RequestFiles): Promise<Permit> {
  const launch = { appPath: APP_PATH, nodePath: process.execPath, env: process.env, ...files };
  const opened = await runCommand({ argv: openAppArgv(launch), env: process.env, timeoutMs: APP_TIMEOUT_MS });
  const noAnswer = `Agent Camera gave no answer${opened.ok ? "" : `: ${opened.error}`}.`;
  return readJsonOr<Permit>(files.resultFile, { ok: false, error: noAnswer });
}

async function listCameras(): Promise<CameraAnswer> {
  return listAnswer(await captureCommand({ argv: LIST_DEVICES_ARGV, env: process.env, timeoutMs: LIST_TIMEOUT_MS }));
}

async function run(args: string[]): Promise<CameraAnswer> {
  const parsed = parseCameraArgs(args);
  if (!parsed.ok) return { exitCode: 2, text: [parsed.error, USAGE].filter(Boolean).join("\n") };
  if (parsed.command === "list") return listCameras();
  return cameraAnswer(await photoThroughApp(cameraRequest(parsed, process.env, process.cwd())));
}

const { exitCode, text } = await run(process.argv.slice(2));
(exitCode === 0 ? process.stdout : process.stderr).write(`${text}\n`);
process.exitCode = exitCode;
