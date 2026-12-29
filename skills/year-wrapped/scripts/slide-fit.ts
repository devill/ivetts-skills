export type Viewport = { width: number; height: number };

export type SlideMeasure = {
  index: number;
  title: string;
  sectionTop: number;
  sectionBottom: number;
  contentTop: number;
  contentBottom: number;
  scale: number;
};

export type Overflow = { index: number; title: string; overTop: number; overBottom: number; tooTall: boolean; scale: number };

export const MIN_SCALE = 0.85;

export const DEFAULT_SIZES = "1280x800,1366x768,1440x900,1920x1080,1080x1350,1512x982,390x844";

export function parseSizes(text: string): Viewport[] {
  return text.split(",").map((size) => {
    const [width, height] = size.trim().split("x").map(Number);
    if (!(width > 0 && height > 0)) throw new Error(`not a WIDTHxHEIGHT size: "${size}"`);
    return { width, height };
  });
}

export function overflow(slide: SlideMeasure, viewportHeight: number): Overflow | undefined {
  const overTop = Math.max(0, Math.round(slide.sectionTop - slide.contentTop));
  const overBottom = Math.max(0, Math.round(slide.contentBottom - slide.sectionBottom));
  const tooTall = slide.sectionBottom - slide.sectionTop > viewportHeight + 1;
  const shrunk = slide.scale < MIN_SCALE;
  if (overTop === 0 && overBottom === 0 && !tooTall && !shrunk) return undefined;
  return { index: slide.index, title: slide.title, overTop, overBottom, tooTall, scale: slide.scale };
}

export function screenLabel(viewport: Viewport, query: string): string {
  return `${viewport.width}x${viewport.height}${query}`;
}

export function describeOverflow(screen: string, problem: Overflow): string {
  const parts = [
    problem.overTop ? `${problem.overTop}px above` : "",
    problem.overBottom ? `${problem.overBottom}px below` : "",
    problem.tooTall ? "slide taller than the screen" : "",
    problem.scale < MIN_SCALE ? `shrunk to ${percent(problem.scale)} (minimum ${percent(MIN_SCALE)})` : "",
  ].filter(Boolean);
  return `${screen} slide ${problem.index + 1} "${problem.title}": ${parts.join(", ")}`;
}

function percent(scale: number): string {
  return `${Math.round(scale * 100)}%`;
}

export function parseScale(text: string): number {
  return text.trim() === "" ? 1 : Number(text);
}
