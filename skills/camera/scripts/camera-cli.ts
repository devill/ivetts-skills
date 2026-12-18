import { parseArgs } from "node:util";
import type { CameraRequest } from "./camera-request.ts";
import type { CameraResult } from "./photo-check.ts";
import { type CommandOutput, lastLine } from "./run-command.ts";
import { cameraNameError, videoDeviceNames } from "./video-devices.ts";

export const USAGE = `Usage: camera list
       camera photo [--camera NAME] [--token TOKEN]
list: prints the names of the Mac's cameras.
photo: takes one photo after the user allows the camera in a macOS dialog, and prints the JPEG's path.
Without --camera it uses $AGENT_CAMERA, or else the first camera.
Pass the token from the previous answer to skip the dialog until it expires.`;
export const DEFAULT_CAMERA = "0";
const CAMERA_SETTING = "AGENT_CAMERA";
const HOME_SETTING = "AGENT_CAMERA_HOME";

type Env = Record<string, string | undefined>;
type Choices = { camera?: string; token?: string };
type CameraArgs = { ok: true; command: "list" } | ({ ok: true; command: "photo" } & Choices) | { ok: false; error?: string };
type AppLaunch = { appPath: string; nodePath: string; env: Env; requestFile: string; resultFile: string };
export type CameraAnswer = { exitCode: number; text: string };

const OPTIONS = { camera: { type: "string" }, token: { type: "string" } } as const;

export function parseCameraArgs(args: string[]): CameraArgs {
  try {
    const { values, positionals } = parseArgs({ args, options: OPTIONS, allowPositionals: true });
    return commandFrom(positionals, values);
  } catch {
    return { ok: false };
  }
}

export function cameraRequest({ camera, token }: Choices, env: Env, folder: string): CameraRequest {
  return { camera: chosenCamera(camera, env), token, folder };
}

export function openAppArgv({ appPath, nodePath, env, requestFile, resultFile }: AppLaunch): string[] {
  const home = env[HOME_SETTING] ? ["--env", `${HOME_SETTING}=${env[HOME_SETTING]}`] : [];
  const passed = ["--env", `AGENT_CAMERA_NODE=${nodePath}`, "--env", `PATH=${env.PATH ?? ""}`, ...home];
  return ["open", "-W", "-n", appPath, ...passed, "--args", requestFile, resultFile];
}

export function cameraAnswer(result: CameraResult): CameraAnswer {
  const tokenLine = "token" in result ? [tokenText(result.token, result.expiresAt)] : [];
  if (result.ok) return { exitCode: 0, text: [`Photo: ${result.photoPath}`, ...tokenLine].join("\n") };
  return { exitCode: 1, text: [result.error, ...tokenLine].join("\n") };
}

export function listAnswer(output: CommandOutput): CameraAnswer {
  if (!output.exited) return { exitCode: 1, text: `Could not run ffmpeg: ${output.error}` };
  const names = videoDeviceNames(output.stderr);
  if (names.length > 0) return { exitCode: 0, text: names.join("\n") };
  return { exitCode: 1, text: `ffmpeg listed no camera${detail(output.stderr)}` };
}

function commandFrom(positionals: string[], choices: Choices): CameraArgs {
  if (positionals.length !== 1) return { ok: false };
  if (positionals[0] === "photo") return photoCommand(choices);
  const hasChoices = choices.camera !== undefined || choices.token !== undefined;
  return positionals[0] === "list" && !hasChoices ? { ok: true, command: "list" } : { ok: false };
}

function photoCommand({ camera, token }: Choices): CameraArgs {
  const error = camera === undefined ? undefined : cameraNameError(camera);
  return error ? { ok: false, error } : { ok: true, command: "photo", camera, token };
}

function chosenCamera(requested: string | undefined, env: Env): string {
  return [requested, env[CAMERA_SETTING]].map((name) => name?.trim()).find((name) => name) ?? DEFAULT_CAMERA;
}

function tokenText(token: string, expiresAt: number): string {
  return `Token: ${token}, valid until ${new Date(expiresAt).toISOString()}. Pass --token ${token} to skip the dialog until then.`;
}

function detail(stderr: string): string {
  const line = lastLine(stderr);
  return line ? `: ${line}` : ".";
}
