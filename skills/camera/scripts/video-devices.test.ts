import assert from "node:assert/strict";
import { it } from "node:test";
import { videoDeviceNames } from "./video-devices.ts";

const PREFIX = "[AVFoundation indev @ 0x11ce060e0]";
const FFMPEG_OUTPUT = [
  `${PREFIX} AVFoundation video devices:`,
  `${PREFIX} [0] FaceTime HD Camera`,
  `${PREFIX} [1] OBS Virtual Camera`,
  `${PREFIX} [2] Example iPhone Camera`,
  `${PREFIX} [3] Example iPhone Desk View Camera`,
  `${PREFIX} [4] Capture screen 0`,
  `${PREFIX} AVFoundation audio devices:`,
  `${PREFIX} [0] MacBook Pro Microphone`,
  `: Input/output error`,
].join("\n");

it("lists the video devices, and no audio device", () => {
  assert.deepEqual(videoDeviceNames(FFMPEG_OUTPUT), [
    "FaceTime HD Camera",
    "OBS Virtual Camera",
    "Example iPhone Camera",
    "Example iPhone Desk View Camera",
    "Capture screen 0",
  ]);
});

it("lists one video device", () => {
  const output = `${PREFIX} AVFoundation video devices:\n${PREFIX} [0] FaceTime HD Camera\n${PREFIX} AVFoundation audio devices:\n`;
  assert.deepEqual(videoDeviceNames(output), ["FaceTime HD Camera"]);
});

it("lists none when there are no video devices", () => {
  assert.deepEqual(videoDeviceNames(`${PREFIX} AVFoundation video devices:\n${PREFIX} AVFoundation audio devices:\n`), []);
});

it("lists the video devices when no audio heading follows", () => {
  assert.deepEqual(videoDeviceNames(`${PREFIX} AVFoundation video devices:\r\n${PREFIX} [0] Desk Camera\r\n`), ["Desk Camera"]);
});

it("lists none when the output has no device list", () => {
  assert.deepEqual(videoDeviceNames("ffmpeg: command not found\n"), []);
});
