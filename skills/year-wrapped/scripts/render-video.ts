import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs, promisify } from "node:util";
import { orUsageError, parsePositive } from "./cli-args.ts";
import { type Track, captureStills } from "./slide-stills.ts";
import {
  CROSSFADE_SECONDS,
  type MusicCut,
  type SlideStill,
  assignTracks,
  crossfadeFilter,
  even,
  musicCuts,
  musicFilter,
  overlayFilter,
  roundedMaskExpression,
  slideDurations,
  trackRuns,
  videoKbpsUnder,
  videoSeconds,
} from "./video-plan.ts";

const AUDIO_KBPS = 192;
const SMALL_AUDIO_KBPS = 128;
const run = promisify(execFile);

const { values, positionals } = parseArgs({ allowPositionals: true, options: { "max-mb": { type: "string" } } });
if (positionals.length !== 2) {
  console.error("usage: render-video.ts <page.html> <out.mp4> [--max-mb N]");
  process.exit(2);
}

async function ffmpeg(args: string[]): Promise<void> {
  await run("ffmpeg", ["-loglevel", "error", "-y", ...args], { maxBuffer: 1 << 26 });
}

async function secondsOf(file: string): Promise<number> {
  const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]);
  return Number.parseFloat(stdout);
}

async function renderSegment(slide: SlideStill, seconds: number, file: string, work: string): Promise<void> {
  const inputs = ["-loop", "1", "-t", `${seconds}`, "-i", slide.image];
  for (const [index, clip] of slide.clips.entries()) {
    const mask = join(work, file.replace(/\.mp4$/, `-mask${index}.png`));
    await drawMask(mask, even(clip.width), even(clip.height), clip.radius);
    inputs.push("-stream_loop", "-1", "-t", `${seconds}`, "-i", clip.src, "-loop", "1", "-t", `${seconds}`, "-i", mask);
  }
  const output = ["-map", "[v]", "-t", `${seconds}`, "-c:v", "libx264", "-crf", "17", "-preset", "medium", join(work, file)];
  await ffmpeg([...inputs, "-filter_complex", overlayFilter(slide.clips), ...output]);
}

async function drawMask(file: string, width: number, height: number, radius: number): Promise<void> {
  const source = `color=c=black:s=${width}x${height}`;
  await ffmpeg(["-f", "lavfi", "-i", source, "-frames:v", "1", "-vf", `format=gray,geq=lum='${roundedMaskExpression(radius)}'`, file]);
}

async function joinSegments(segments: string[], durations: number[], file: string): Promise<void> {
  const inputs = segments.flatMap((segment) => ["-i", segment]);
  const { filter, output } = crossfadeFilter(durations);
  const graph = filter ? ["-filter_complex", filter, "-map", output] : ["-map", "0:v"];
  await ffmpeg([...inputs, ...graph, "-c:v", "libx264", "-crf", "18", "-preset", "slow", "-pix_fmt", "yuv420p", file]);
}

async function mixMusic(cuts: MusicCut[], tracks: Track[], file: string): Promise<void> {
  const fileOf = new Map(tracks.map((track) => [track.key, track.file]));
  const inputs = cuts.flatMap((cut) => ["-stream_loop", "-1", "-ss", cut.offset.toFixed(3), "-t", cut.seconds.toFixed(3), "-i", fileOf.get(cut.track) ?? ""]);
  await ffmpeg([...inputs, "-filter_complex", musicFilter(cuts), "-map", "[aout]", "-c:a", "aac", "-b:a", `${AUDIO_KBPS}k`, file]);
}

async function trackLengths(tracks: Track[]): Promise<Record<string, number>> {
  const lengths: Record<string, number> = {};
  for (const track of tracks) lengths[track.key] = await secondsOf(track.file);
  return lengths;
}

async function soundtrack(slideTracks: string[], tracks: Track[], durations: number[], work: string): Promise<string | undefined> {
  if (!slideTracks.length) return undefined;
  const runs = trackRuns(slideTracks, durations);
  const file = join(work, "music.m4a");
  await mixMusic(musicCuts(runs, await trackLengths(tracks)), tracks, file);
  return file;
}

async function mux(video: string, music: string | undefined, out: string): Promise<void> {
  const audio = music ? ["-i", music, "-c:a", "copy", "-shortest"] : [];
  await ffmpeg(["-i", video, ...audio, "-c:v", "copy", "-movflags", "+faststart", out]);
}

async function encodeUnder(maxMegabytes: number, source: string, seconds: number): Promise<string> {
  const out = source.replace(/\.mp4$/, "") + `-under-${maxMegabytes}mb.mp4`;
  const kbps = videoKbpsUnder(maxMegabytes, seconds, SMALL_AUDIO_KBPS);
  const rate = ["-b:v", `${kbps}k`, "-maxrate", `${kbps}k`, "-bufsize", `${kbps * 2}k`];
  await ffmpeg(["-i", source, "-c:v", "libx264", "-preset", "slow", ...rate, "-c:a", "aac", "-b:a", `${SMALL_AUDIO_KBPS}k`, "-movflags", "+faststart", out]);
  return out;
}

const maxMegabytes = values["max-mb"] === undefined ? undefined : orUsageError(() => parsePositive("--max-mb", values["max-mb"] ?? ""));
const [pagePath, outPath] = positionals.map((path) => resolve(path));
await mkdir(dirname(outPath), { recursive: true });
const work = await mkdtemp(join(tmpdir(), "year-wrapped-"));
try {
  const { slides, tracks } = await captureStills(pathToFileURL(pagePath).href, work);
  const slideTracks = assignTracks(slides.map((slide) => slide.track), tracks.map((track) => track.key));
  const durations = slideDurations(slides);
  const segments = slides.map((_, index) => `segment-${String(index).padStart(2, "0")}.mp4`);
  for (const [index, slide] of slides.entries()) await renderSegment(slide, durations[index] + CROSSFADE_SECONDS, segments[index], work);
  const silent = join(work, "silent.mp4");
  await joinSegments(segments.map((segment) => join(work, segment)), durations, silent);
  await mux(silent, await soundtrack(slideTracks, tracks, durations, work), outPath);
  const seconds = videoSeconds(durations);
  console.log(`${outPath}: ${slides.length} slides, ${seconds.toFixed(1)} s, music: ${tracks.map((track) => track.key).join(", ") || "none"}`);
  if (maxMegabytes) console.log(await encodeUnder(maxMegabytes, outPath, seconds));
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
} finally {
  await rm(work, { recursive: true, force: true });
}
