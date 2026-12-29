import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { headlessChromium } from "./playwright.ts";
import { type ClipPlacement, PIXEL_RATIO, VIDEO_VIEWPORT, type SlideStill, readingWords } from "./video-plan.ts";

const SETTLE_MS = 1500;
const SCROLL_SETTLE_MS = 200;

export type Track = { key: string; file: string };
export type PageStills = { slides: SlideStill[]; tracks: Track[] };

type RawSlide = { text: string; captions: string[]; media: number; track?: string; clips: ClipPlacement[] };

function readSlide({ index, pixelRatio }: { index: number; pixelRatio: number }): RawSlide {
  const section = document.querySelectorAll("section")[index];
  const wrapScale = Number.parseFloat(section.querySelector<HTMLElement>(".wrap")?.style.scale || "1");
  section.scrollIntoView({ block: "start" });
  let withTrack: Element | null = section;
  while (withTrack && !(withTrack as HTMLElement).dataset.track) withTrack = withTrack.previousElementSibling;
  const clips = [...section.querySelectorAll("video")].map((video) => {
    const box = video.getBoundingClientRect();
    const style = getComputedStyle(video);
    return {
      src: video.currentSrc || video.src,
      x: box.left * pixelRatio,
      y: box.top * pixelRatio,
      width: box.width * pixelRatio,
      height: box.height * pixelRatio,
      objectPosition: style.objectPosition,
      radius: Number.parseFloat(style.borderTopLeftRadius) * wrapScale * pixelRatio,
    };
  });
  return {
    text: section.innerText,
    captions: [...section.querySelectorAll("figcaption,.thumbs a")].map((caption) => (caption as HTMLElement).innerText),
    media: section.querySelectorAll("img,video").length,
    track: (withTrack as HTMLElement | null)?.dataset.track,
    clips,
  };
}

function readTracks(): { key: string; src: string }[] {
  return [...document.querySelectorAll<HTMLAudioElement>("audio[id^='t-']")].map((audio) => ({ key: audio.id.slice(2), src: audio.src }));
}

export async function captureStills(pageUrl: string, folder: string): Promise<PageStills> {
  const browser = await headlessChromium();
  const page = await browser.newPage({ viewport: VIDEO_VIEWPORT, deviceScaleFactor: PIXEL_RATIO });
  await page.goto(`${pageUrl}?video`, { waitUntil: "load" });
  await page.waitForTimeout(SETTLE_MS);
  await page.addStyleTag({ content: ".reveal{transition:none!important} video{visibility:hidden}" });
  await page.evaluate(() => document.querySelectorAll("section").forEach((section) => section.classList.add("in")));
  const tracks = (await page.evaluate(readTracks)).map(({ key, src }: { key: string; src: string }) => ({ key, file: fileURLToPath(src) }));
  const count: number = await page.locator("section").count();
  const slides: SlideStill[] = [];
  for (let index = 0; index < count; index++) {
    const raw: RawSlide = await page.evaluate(readSlide, { index, pixelRatio: PIXEL_RATIO });
    await page.waitForTimeout(SCROLL_SETTLE_MS);
    const image = join(folder, `slide-${String(index).padStart(2, "0")}.png`);
    await page.screenshot({ path: image });
    slides.push(toStill(raw, image));
  }
  await browser.close();
  return { slides, tracks };
}

function toStill(raw: RawSlide, image: string): SlideStill {
  const clips = raw.clips.map((clip) => ({ ...clip, src: fileURLToPath(clip.src) }));
  return { image, words: readingWords(raw.text, raw.captions), media: raw.media, track: raw.track, clips };
}
