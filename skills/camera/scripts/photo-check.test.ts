import assert from "node:assert/strict";
import { mkdtemp, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { checkPhoto, photoResult } from "./photo-check.ts";

const PERMIT = { ok: true as const, camera: "Desk Camera", photoPath: "/cam/photos/p.jpg", token: "t1", expiresAt: 5 };
const GRANT = { token: "t1", expiresAt: 5 };

it("gives the photo path and the token when the photo was taken", () => {
  const result = photoResult(PERMIT, { taken: true, ffmpegErrors: "" });
  assert.deepEqual(result, { ok: true, photoPath: "/cam/photos/p.jpg", ...GRANT });
});

it("reports ffmpeg's last error line, with the camera name, and keeps the token", () => {
  const result = photoResult(PERMIT, { taken: false, ffmpegErrors: "first\nInput/output error\n\n" });
  assert.deepEqual(result, { ok: false, error: "No photo from Desk Camera: Input/output error", ...GRANT });
});

it("explains a photo that never came: macOS may be asking for camera access for Agent Camera", () => {
  const result = photoResult(PERMIT, { taken: false, ffmpegErrors: " \n" });
  assert.ok(!result.ok && "token" in result);
  assert.match(result.error, /^No photo from Desk Camera: the camera did not answer\. .*Agent Camera/);
  assert.deepEqual({ token: result.token, expiresAt: result.expiresAt }, GRANT);
});

async function newPhotoPath(): Promise<string> {
  return join(await mkdtemp(join(tmpdir(), "camera-photo-")), "p.jpg");
}

it("counts a non-empty photo file as taken", async () => {
  const photoPath = await newPhotoPath();
  await writeFile(photoPath, "jpeg");
  assert.deepEqual(await checkPhoto(photoPath), { taken: true, ffmpegErrors: "" });
});

it("counts a missing photo file as not taken", async () => {
  assert.equal((await checkPhoto(await newPhotoPath())).taken, false);
});

it("counts an empty photo file as not taken", async () => {
  const photoPath = await newPhotoPath();
  await writeFile(photoPath, "");
  assert.equal((await checkPhoto(photoPath)).taken, false);
});

it("reads ffmpeg's errors beside the photo, then deletes them", async () => {
  const photoPath = await newPhotoPath();
  await writeFile(`${photoPath}.err`, "Input/output error\n");
  assert.deepEqual(await checkPhoto(photoPath), { taken: false, ffmpegErrors: "Input/output error\n" });
  await assert.rejects(stat(`${photoPath}.err`));
});
