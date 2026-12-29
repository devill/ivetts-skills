import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { type Browser, headlessChromium } from "./playwright.ts";
import { DEFAULT_SIZES, type SlideMeasure, type Viewport, describeOverflow, overflow, parseScale, parseSizes, screenLabel } from "./slide-fit.ts";
import { VIDEO_VIEWPORT } from "./video-plan.ts";

const SETTLE_MS = 1500;

type RawMeasure = Omit<SlideMeasure, "scale"> & { scaleText: string };
type Screen = { viewport: Viewport; query: "" | "?video" };

const { values, positionals } = parseArgs({ allowPositionals: true, options: { sizes: { type: "string", default: DEFAULT_SIZES } } });
if (positionals.length !== 1) {
  console.error("usage: fit-check.ts <page.html> [--sizes 1280x800,1080x1350,...]");
  process.exit(2);
}

function measureSlides(): RawMeasure[] {
  return [...document.querySelectorAll("section")].map((section, index) => {
    section.classList.add("in");
    const box = section.getBoundingClientRect();
    const wrap = section.querySelector<HTMLElement>(".wrap");
    const rects = [...(wrap?.querySelectorAll("*") ?? [])].map((element) => element.getBoundingClientRect()).filter((rect) => rect.height > 0);
    const title = section.querySelector(".kicker,h1,h2")?.textContent?.trim().slice(0, 40) ?? "";
    return {
      index,
      title,
      sectionTop: box.top,
      sectionBottom: box.bottom,
      contentTop: Math.min(box.top, ...rects.map((rect) => rect.top)),
      contentBottom: Math.max(box.top, ...rects.map((rect) => rect.bottom)),
      scaleText: wrap?.style.scale ?? "",
    };
  });
}

async function problemsOn(browser: Browser, pageUrl: string, { viewport, query }: Screen): Promise<string[]> {
  const page = await browser.newPage({ viewport });
  await page.goto(pageUrl + query, { waitUntil: "load" });
  await page.evaluate(() => document.querySelectorAll("section").forEach((section) => section.classList.add("in")));
  await page.waitForTimeout(SETTLE_MS);
  const raw = await page.evaluate(measureSlides);
  await page.close();
  return raw.flatMap(({ scaleText, ...measure }) => {
    const problem = overflow({ ...measure, scale: parseScale(scaleText) }, viewport.height);
    return problem ? [describeOverflow(screenLabel(viewport, query), problem)] : [];
  });
}

const pageUrl = pathToFileURL(resolve(positionals[0])).href;
const screens: Screen[] = [
  ...parseSizes(values.sizes).map((viewport) => ({ viewport, query: "" as const })),
  { viewport: VIDEO_VIEWPORT, query: "?video" },
];
const browser = await headlessChromium();
const problems: string[] = [];
for (const screen of screens) problems.push(...(await problemsOn(browser, pageUrl, screen)));
await browser.close();
if (problems.length) {
  console.log(`DOES NOT FIT\n${problems.join("\n")}`);
  process.exit(1);
}
console.log("ALL FIT");
