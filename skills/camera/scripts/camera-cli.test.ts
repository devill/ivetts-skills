import assert from "node:assert/strict";
import { it } from "node:test";
import { cameraAnswer, cameraRequest, DEFAULT_CAMERA, listAnswer, openAppArgv, parseCameraArgs } from "./camera-cli.ts";

const FILES = { requestFile: "/tmp/x/request.json", resultFile: "/tmp/x/result.json" };
const EXPIRES = Date.UTC(2026, 11, 18, 16, 0, 0);
const FOLDER = "/Users/me/game";
const DEVICES = "[AVFoundation indev @ 0x1] AVFoundation video devices:\n[AVFoundation indev @ 0x1] [0] Desk Camera\n";

it("reads a bare photo command", () => {
  assert.deepEqual(parseCameraArgs(["photo"]), { ok: true, command: "photo", camera: undefined, token: undefined });
});

it("reads the camera and the token", () => {
  const parsed = parseCameraArgs(["photo", "--camera", "Desk View", "--token", "t1"]);
  assert.deepEqual(parsed, { ok: true, command: "photo", camera: "Desk View", token: "t1" });
});

it("reads the list command", () => {
  assert.deepEqual(parseCameraArgs(["list"]), { ok: true, command: "list" });
});

for (const args of [[], ["video"], ["photo", "--zoom", "2"], ["photo", "--token"], ["photo", "extra"], ["list", "--camera", "x"]]) {
  it(`refuses ${JSON.stringify(args)}`, () => {
    assert.deepEqual(parseCameraArgs(args), { ok: false });
  });
}

for (const [name, error] of [["Desk\nCamera", "line break"], ["Desk\rCamera", "line break"], ["Capture screen 0", "screen"]]) {
  it(`refuses the camera name ${JSON.stringify(name)} with a clear error`, () => {
    const parsed = parseCameraArgs(["photo", "--camera", name]);
    assert.equal(parsed.ok, false);
    assert.match("error" in parsed ? parsed.error : "", new RegExp(error));
  });
}

it("asks for the first camera when nothing chooses one", () => {
  assert.deepEqual(cameraRequest({ token: "t1" }, {}, FOLDER), { camera: DEFAULT_CAMERA, token: "t1", folder: FOLDER });
  assert.equal(DEFAULT_CAMERA, "0");
});

it("asks for the camera named in AGENT_CAMERA over the default", () => {
  assert.equal(cameraRequest({}, { AGENT_CAMERA: "FaceTime HD Camera" }, FOLDER).camera, "FaceTime HD Camera");
});

it("asks for the camera the agent names over the configured one", () => {
  assert.equal(cameraRequest({ camera: "Desk Camera" }, { AGENT_CAMERA: "FaceTime HD Camera" }, FOLDER).camera, "Desk Camera");
});

it("ignores a blank camera name", () => {
  assert.equal(cameraRequest({ camera: " " }, { AGENT_CAMERA: "" }, FOLDER).camera, DEFAULT_CAMERA);
});

it("opens a new instance of the app, waits for it, and passes node, PATH and the request and result files", () => {
  const launch = { appPath: "/repo/Cam.app", nodePath: "/bin/node", env: { PATH: "/bin" }, ...FILES };
  assert.deepEqual(openAppArgv(launch), [
    "open", "-W", "-n", "/repo/Cam.app", "--env", "AGENT_CAMERA_NODE=/bin/node", "--env", "PATH=/bin",
    "--args", FILES.requestFile, FILES.resultFile,
  ]);
});

it("passes AGENT_CAMERA_HOME on when it is set", () => {
  const launch = { appPath: "/a.app", nodePath: "/n", env: { PATH: "/p", AGENT_CAMERA_HOME: "/cam" }, ...FILES };
  assert.deepEqual(openAppArgv(launch), [
    "open", "-W", "-n", "/a.app", "--env", "AGENT_CAMERA_NODE=/n", "--env", "PATH=/p", "--env", "AGENT_CAMERA_HOME=/cam",
    "--args", FILES.requestFile, FILES.resultFile,
  ]);
});

it("answers a photo with its path, the token and when the token expires", () => {
  const answer = cameraAnswer({ ok: true, photoPath: "/cam/photos/p.jpg", token: "t1", expiresAt: EXPIRES });
  assert.equal(answer.exitCode, 0);
  assert.match(answer.text, /^Photo: \/cam\/photos\/p\.jpg\n/);
  assert.match(answer.text, /--token t1/);
  assert.match(answer.text, /2026-12-18T16:00:00\.000Z/);
});

it("answers a refusal with the error and exit code 1", () => {
  const answer = cameraAnswer({ ok: false, error: "The user did not allow the camera." });
  assert.deepEqual(answer, { exitCode: 1, text: "The user did not allow the camera." });
});

it("still gives the token when the photo failed after a grant", () => {
  const answer = cameraAnswer({ ok: false, error: "No photo", token: "t1", expiresAt: EXPIRES });
  assert.equal(answer.exitCode, 1);
  assert.match(answer.text, /^No photo\n.*--token t1/);
});

it("lists the cameras that ffmpeg found, even though ffmpeg exits with an error", () => {
  const answer = listAnswer({ exited: true, code: 251, stdout: "", stderr: `${DEVICES}: Input/output error\n` });
  assert.deepEqual(answer, { exitCode: 0, text: "Desk Camera" });
});

it("reports ffmpeg's last error line when it listed no camera", () => {
  const answer = listAnswer({ exited: true, code: 1, stdout: "", stderr: "first\nUnknown input format: avfoundation\n" });
  assert.deepEqual(answer, { exitCode: 1, text: "ffmpeg listed no camera: Unknown input format: avfoundation" });
});

it("reports an ffmpeg that could not run", () => {
  const answer = listAnswer({ exited: false, error: "command not found" });
  assert.deepEqual(answer, { exitCode: 1, text: "Could not run ffmpeg: command not found" });
});
