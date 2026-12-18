import assert from "node:assert/strict";
import { it, mock } from "node:test";
import { answerCameraRequest, type CameraWork, GRANT_MS, NOT_ALLOWED, photoPathAt } from "./camera-request.ts";
import type { DialogAnswer } from "./permission-dialog.ts";

const NOW = Date.UTC(2026, 11, 18, 15, 4, 5);
const FOLDER = "/cam/photos";
const PHOTO_PATH = "/cam/photos/photo-2026-12-18T15-04-05.000Z.jpg";
const REQUEST = { camera: "Desk Camera", folder: "/Users/me/game" };

function cameraWork(grants: Record<string, number>, dialog: DialogAnswer = { ok: true, allowed: true }) {
  return {
    cameraFolder: FOLDER,
    now: () => NOW,
    newToken: () => "new-token",
    readGrants: mock.fn(async () => grants),
    saveGrants: mock.fn(async (_grants: Record<string, number>) => undefined),
    askHuman: mock.fn(async (_folder: string) => dialog),
  } satisfies CameraWork;
}

it("permits the photo without asking when the token is granted and unexpired", async () => {
  const work = cameraWork({ granted: NOW + 1 });
  const result = await answerCameraRequest({ ...REQUEST, token: "granted" }, work);
  assert.equal(work.askHuman.mock.callCount(), 0);
  assert.deepEqual(result, { ok: true, camera: "Desk Camera", photoPath: PHOTO_PATH, token: "granted", expiresAt: NOW + 1 });
});

for (const [name, token] of [["no token", undefined], ["an unknown token", "unknown"], ["a token that expires right now", "expiring"], ["an expired token", "expired"]]) {
  it(`asks the user for ${name}`, async () => {
    const work = cameraWork({ expiring: NOW, expired: NOW - 1 });
    await answerCameraRequest({ ...REQUEST, token }, work);
    assert.deepEqual(work.askHuman.mock.calls.map((call) => call.arguments), [["/Users/me/game"]]);
  });
}

it("on Allow saves a new token for one hour, drops expired grants, and plans the photo", async () => {
  const work = cameraWork({ expired: NOW - 1, other: NOW + 5 });
  const result = await answerCameraRequest(REQUEST, work);
  assert.deepEqual(work.saveGrants.mock.calls.map((call) => call.arguments), [[{ other: NOW + 5, "new-token": NOW + GRANT_MS }]]);
  assert.deepEqual(result, { ok: true, camera: "Desk Camera", photoPath: PHOTO_PATH, token: "new-token", expiresAt: NOW + GRANT_MS });
});

it("on Deny permits no photo and saves no grant", async () => {
  const work = cameraWork({}, { ok: true, allowed: false });
  assert.deepEqual(await answerCameraRequest(REQUEST, work), { ok: false, error: NOT_ALLOWED });
  assert.equal(work.saveGrants.mock.callCount(), 0);
});

it("reports a dialog that failed as a failure, not as a refusal", async () => {
  const work = cameraWork({}, { ok: false, error: "timed out" });
  assert.deepEqual(await answerCameraRequest(REQUEST, work), { ok: false, error: "The permission dialog failed: timed out" });
  assert.equal(work.saveGrants.mock.callCount(), 0);
});

it("names the photo after the time it is taken, in the photo folder, with no colons", () => {
  assert.equal(photoPathAt(FOLDER, NOW), PHOTO_PATH);
});

for (const camera of ["Desk\nCamera", "Desk\rCamera", "Capture screen 1"]) {
  it(`refuses the camera ${JSON.stringify(camera)} from the request file without asking`, async () => {
    const work = cameraWork({ granted: NOW + 1 });
    const result = await answerCameraRequest({ ...REQUEST, camera, token: "granted" }, work);
    assert.equal(result.ok, false);
    assert.equal(work.askHuman.mock.callCount(), 0);
  });
}
