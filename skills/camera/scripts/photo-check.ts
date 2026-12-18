import { readFile, rm, stat } from "node:fs/promises";
import type { Grant, Permit } from "./camera-request.ts";
import { lastLine } from "./run-command.ts";

const NO_ANSWER = "the camera did not answer. If macOS asks for camera access for Agent Camera, allow it, then try again.";

export type PhotoCheck = { taken: boolean; ffmpegErrors: string };
type Failure = { ok: false; error: string };
export type CameraResult = ({ ok: true; photoPath: string } & Grant) | (Failure & Grant) | Failure;

type Permitted = Extract<Permit, { ok: true }>;

export function photoResult({ camera, photoPath, token, expiresAt }: Permitted, check: PhotoCheck): CameraResult {
  if (check.taken) return { ok: true, photoPath, token, expiresAt };
  return { ok: false, error: `No photo from ${camera}: ${lastLine(check.ffmpegErrors) ?? NO_ANSWER}`, token, expiresAt };
}

export async function checkPhoto(photoPath: string): Promise<PhotoCheck> {
  const errorFile = `${photoPath}.err`;
  const taken = await stat(photoPath).then((photo) => photo.size > 0, () => false);
  const ffmpegErrors = await readFile(errorFile, "utf8").catch(() => "");
  await rm(errorFile, { force: true });
  return { taken, ffmpegErrors };
}
