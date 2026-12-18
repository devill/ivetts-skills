import { join } from "node:path";
import type { DialogAnswer } from "./permission-dialog.ts";
import { cameraNameError } from "./video-devices.ts";

export const GRANT_MS = 60 * 60 * 1000;
export const NOT_ALLOWED = "The user did not allow the camera.";

type Grants = Record<string, number>;
export type CameraRequest = { camera: string; token?: string; folder: string };
export type Grant = { token: string; expiresAt: number };
export type Permit = ({ ok: true; camera: string; photoPath: string } & Grant) | { ok: false; error: string };

export type CameraWork = {
  cameraFolder: string;
  now: () => number;
  newToken: () => string;
  readGrants: () => Promise<Grants>;
  saveGrants: (grants: Grants) => Promise<void>;
  askHuman: (folder: string) => Promise<DialogAnswer>;
};

type Refusal = { error: string };

export async function answerCameraRequest(request: CameraRequest, work: CameraWork): Promise<Permit> {
  const nameError = cameraNameError(request.camera);
  if (nameError) return { ok: false, error: nameError };
  const grant = (await grantedBefore(request.token, work)) ?? (await askForGrant(request.folder, work));
  if ("error" in grant) return { ok: false, error: grant.error };
  return { ok: true, camera: request.camera, photoPath: photoPathAt(work.cameraFolder, work.now()), ...grant };
}

export function photoPathAt(cameraFolder: string, now: number): string {
  return join(cameraFolder, `photo-${new Date(now).toISOString().replaceAll(":", "-")}.jpg`);
}

async function grantedBefore(token: string | undefined, work: CameraWork): Promise<Grant | null> {
  if (token === undefined) return null;
  const expiresAt = (await work.readGrants())[token];
  return expiresAt !== undefined && expiresAt > work.now() ? { token, expiresAt } : null;
}

async function askForGrant(folder: string, work: CameraWork): Promise<Grant | Refusal> {
  const answer = await work.askHuman(folder);
  if (!answer.ok) return { error: `The permission dialog failed: ${answer.error}` };
  if (!answer.allowed) return { error: NOT_ALLOWED };
  const grant = { token: work.newToken(), expiresAt: work.now() + GRANT_MS };
  await work.saveGrants({ ...unexpired(await work.readGrants(), work.now()), [grant.token]: grant.expiresAt });
  return grant;
}

function unexpired(grants: Grants, now: number): Grants {
  return Object.fromEntries(Object.entries(grants).filter(([, expiresAt]) => expiresAt > now));
}
