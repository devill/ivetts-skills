export const CROSSFADE_SECONDS = 0.4;
export const FINAL_HOLD_SECONDS = 1.5;
export const FINAL_FADE_SECONDS = 2;
export const TRACK_FADE_SECONDS = 0.3;
export const PIXEL_RATIO = 2;
export const VIDEO_VIEWPORT = { width: 540, height: 675 };

export type ClipPlacement = { src: string; x: number; y: number; width: number; height: number; objectPosition: string; radius: number };
export type SlideStill = { image: string; words: number; media: number; track?: string; clips: ClipPlacement[] };
export type TrackRun = { track: string; start: number; end: number };
export type MusicCut = { track: string; offset: number; seconds: number; fadeOut: number };

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function countWords(text: string): number {
  return text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

export function readingWords(slideText: string, captionTexts: string[]): number {
  const captionWords = captionTexts.reduce((sum, caption) => sum + countWords(caption), 0);
  return countWords(slideText) - captionWords / 2;
}

export function slideSeconds({ words, media }: { words: number; media: number }): number {
  return clamp(1.5 + words / 4.5 + 0.2 * Math.min(media, 6), 4, 9.5);
}

export function slideDurations(slides: { words: number; media: number }[]): number[] {
  const durations = slides.map(slideSeconds);
  if (durations.length) durations[durations.length - 1] += FINAL_HOLD_SECONDS;
  return durations;
}

export function slideStarts(durations: number[]): number[] {
  const starts: number[] = [];
  let start = 0;
  for (const duration of durations) {
    starts.push(start);
    start += duration;
  }
  return starts;
}

export function videoSeconds(durations: number[]): number {
  return durations.reduce((sum, duration) => sum + duration, 0) + CROSSFADE_SECONDS;
}

export function assignTracks(slideTracks: (string | undefined)[], trackKeys: string[]): string[] {
  slideTracks.forEach((track, index) => {
    if (track !== undefined && !trackKeys.includes(track)) throw new Error(`slide ${index + 1} uses track ${track}, no <audio id=t-${track}>`);
  });
  if (!trackKeys.length) return [];
  return slideTracks.map((track) => track ?? trackKeys[0]);
}

export function trackRuns(tracks: string[], durations: number[]): TrackRun[] {
  const starts = slideStarts(durations);
  const end = videoSeconds(durations);
  const runs: TrackRun[] = [];
  tracks.forEach((track, index) => {
    const slideEnd = starts[index + 1] ?? end;
    const last = runs.at(-1);
    if (last?.track === track) last.end = slideEnd;
    else runs.push({ track, start: starts[index], end: slideEnd });
  });
  return runs;
}

export function musicCuts(runs: TrackRun[], trackLengths: Record<string, number>): MusicCut[] {
  const playedSoFar: Record<string, number> = {};
  return runs.map((run, index) => {
    const seconds = run.end - run.start;
    const played = playedSoFar[run.track] ?? 0;
    playedSoFar[run.track] = played + seconds;
    const fadeOut = index === runs.length - 1 ? FINAL_FADE_SECONDS : TRACK_FADE_SECONDS;
    return { track: run.track, offset: played % trackLengths[run.track], seconds, fadeOut };
  });
}

export function even(value: number): number {
  return Math.round(value / 2) * 2;
}

export function objectPositionFractions(objectPosition: string): [number, number] {
  const [x = "50%", y = "50%"] = objectPosition.trim().split(/\s+/);
  return [percentFraction(x), percentFraction(y)];
}

function percentFraction(value: string): number {
  return value.endsWith("%") ? Number.parseFloat(value) / 100 : 0.5;
}

export function roundedMaskExpression(radius: number): string {
  const r = Math.max(0, Math.round(radius));
  return `255*lte(hypot(max(0,max(${r}-X,X-(W-1-${r}))),max(0,max(${r}-Y,Y-(H-1-${r})))),${r})`;
}

export function overlayFilter(clips: ClipPlacement[]): string {
  const steps = clips.map((clip, index) => clipOverlay(clip, index, index === 0 ? "[0:v]" : `[o${index - 1}]`));
  const last = clips.length ? `[o${clips.length - 1}]` : "[0:v]";
  return [...steps, `${last}fps=30,format=yuv420p,setsar=1[v]`].join(";");
}

function clipOverlay(clip: ClipPlacement, index: number, base: string): string {
  const width = even(clip.width);
  const height = even(clip.height);
  const [px, py] = objectPositionFractions(clip.objectPosition);
  const video = 1 + 2 * index;
  const mask = video + 1;
  return [
    `[${video}:v]scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}:(in_w-${width})*${px}:(in_h-${height})*${py},setsar=1,format=rgba[c${index}]`,
    `[${mask}:v]format=gray,scale=${width}:${height}[m${index}]`,
    `[c${index}][m${index}]alphamerge[r${index}]`,
    `${base}[r${index}]overlay=${Math.round(clip.x)}:${Math.round(clip.y)}:shortest=1[o${index}]`,
  ].join(";");
}

export function crossfadeFilter(durations: number[]): { filter: string; output: string } {
  const starts = slideStarts(durations);
  const steps: string[] = [];
  let previous = "[0:v]";
  for (let index = 1; index < durations.length; index++) {
    steps.push(`${previous}[${index}:v]xfade=transition=smoothup:duration=${CROSSFADE_SECONDS}:offset=${starts[index].toFixed(3)}[x${index}]`);
    previous = `[x${index}]`;
  }
  return { filter: steps.join(";"), output: previous };
}

export function musicFilter(cuts: MusicCut[]): string {
  const fades = cuts.map(
    (cut, index) =>
      `[${index}:a]aresample=44100,afade=t=in:d=${TRACK_FADE_SECONDS},afade=t=out:st=${(cut.seconds - cut.fadeOut).toFixed(3)}:d=${cut.fadeOut}[a${index}]`,
  );
  const inputs = cuts.map((_, index) => `[a${index}]`).join("");
  return [...fades, `${inputs}concat=n=${cuts.length}:v=0:a=1[aout]`].join(";");
}

export function videoKbpsUnder(maxMegabytes: number, seconds: number, audioKbps: number): number {
  const totalKbps = (maxMegabytes * 8 * 1024 * 0.95) / seconds;
  return Math.max(200, Math.floor(totalKbps - audioKbps));
}
