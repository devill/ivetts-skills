// Runs inside "Agent Camera.app" as `camera-app.ts permit <request file> <result file>`. On permission it prints the
// camera and the photo path, one per line, for the app's zsh to run ffmpeg: a child that Node spawns loses the app's
// camera permission.
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { answerCameraRequest, type CameraRequest, type CameraWork, type Permit } from "./camera-request.ts";
import { readJsonOr, saveJsonAtomically } from "./json-file.ts";
import { dialogAnswer, dialogArgv, DIALOG_TIMEOUT_MS } from "./permission-dialog.ts";
import { runCommand } from "./run-command.ts";

const env = process.env;
const cameraHome = env.AGENT_CAMERA_HOME || join(homedir(), ".agent-camera");
const grantsFile = join(cameraHome, "grants.json");
const photoFolder = join(cameraHome, "photos");

const work: CameraWork = {
  cameraFolder: photoFolder,
  now: Date.now,
  newToken: randomUUID,
  readGrants: () => readJsonOr(grantsFile, {}),
  saveGrants: (grants) => saveJsonAtomically(grantsFile, grants),
  askHuman: (folder) => runCommand({ argv: dialogArgv(folder), env, timeoutMs: DIALOG_TIMEOUT_MS }).then(dialogAnswer),
};

async function answer(requestFile: string): Promise<Permit> {
  try {
    await mkdir(photoFolder, { recursive: true, mode: 0o700 });
    const request = JSON.parse(await readFile(requestFile, "utf8")) as CameraRequest;
    return await answerCameraRequest(request, work);
  } catch (error) {
    return { ok: false, error: `Agent Camera failed: ${String(error)}` };
  }
}

async function permit([command, requestFile, resultFile]: string[]): Promise<number> {
  if (command !== "permit") return 2;
  const permitted = await answer(requestFile);
  const saved = await writeFile(resultFile, JSON.stringify(permitted)).then(() => true, () => false);
  if (!saved || !permitted.ok) return 1;
  process.stdout.write(`${permitted.camera}\n${permitted.photoPath}\n`);
  return 0;
}

process.exitCode = await permit(process.argv.slice(2));
