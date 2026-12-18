export const LIST_DEVICES_ARGV = ["ffmpeg", "-hide_banner", "-f", "avfoundation", "-list_devices", "true", "-i", ""];

const VIDEO_HEADING = "AVFoundation video devices:";
const AUDIO_HEADING = "AVFoundation audio devices:";
const DEVICE_LINE = /\] \[\d+\] (.+)$/;

export function videoDeviceNames(ffmpegOutput: string): string[] {
  const lines = ffmpegOutput.split(/\r?\n/);
  const start = lines.findIndex((line) => line.endsWith(VIDEO_HEADING));
  if (start === -1) return [];
  const end = lines.findIndex((line, index) => index > start && line.endsWith(AUDIO_HEADING));
  return lines.slice(start + 1, end === -1 ? undefined : end).flatMap(deviceName);
}

function deviceName(line: string): string[] {
  const name = DEVICE_LINE.exec(line)?.[1]?.trim();
  return name ? [name] : [];
}
