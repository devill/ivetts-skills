import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MIN_SCALE, screenLabel, type SlideMeasure, parseScale, describeOverflow, overflow, parseSizes } from "./slide-fit.ts";

const slide = (contentTop: number, contentBottom: number, sectionBottom = 800): SlideMeasure => ({
  index: 2,
  title: "Big number",
  sectionTop: 0,
  sectionBottom,
  contentTop,
  contentBottom,
  scale: 1,
});

describe("parseSizes", () => {
  it("reads a list of sizes", () => {
    assert.deepEqual(parseSizes("1280x800, 1080x1350"), [{ width: 1280, height: 800 }, { width: 1080, height: 1350 }]);
  });

  it("refuses a size that is not WIDTHxHEIGHT", () => {
    assert.throws(() => parseSizes("1280"), /not a WIDTHxHEIGHT size: "1280"/);
  });
});

describe("overflow", () => {
  it("passes content inside the slide, edges included", () => {
    assert.equal(overflow(slide(0, 800), 800), undefined);
  });

  it("reports content that sticks out at the top or the bottom", () => {
    assert.deepEqual(overflow(slide(-12, 830), 800), { index: 2, title: "Big number", overTop: 12, overBottom: 30, tooTall: false, scale: 1 });
  });

  it("reports a slide taller than the screen", () => {
    assert.equal(overflow(slide(10, 900, 1000), 800)?.tooTall, true);
  });

  it("passes a slide shrunk to the smallest allowed scale", () => {
    assert.equal(overflow({ ...slide(0, 800), scale: MIN_SCALE }, 800), undefined);
  });

  it("reports a slide shrunk below the smallest allowed scale", () => {
    assert.equal(overflow({ ...slide(0, 800), scale: 0.3 }, 800)?.scale, 0.3);
  });

  it("ignores sub-pixel rounding", () => {
    assert.equal(overflow(slide(-0.4, 800.4), 800), undefined);
  });
});

describe("screenLabel", () => {
  it("names the size and the page mode", () => assert.equal(screenLabel({ width: 540, height: 675 }, "?video"), "540x675?video"));
});

describe("describeOverflow", () => {
  it("names the viewport, the slide and each problem", () => {
    const problem = { index: 2, title: "Big number", overTop: 0, overBottom: 30, tooTall: true, scale: 0.3 };
    assert.equal(describeOverflow("390x844", problem), '390x844 slide 3 "Big number": 30px below, slide taller than the screen, shrunk to 30% (minimum 85%)');
  });
});

describe("parseScale", () => {
  it("reads the scale fitSlides set", () => assert.equal(parseScale("0.42"), 0.42));
  it("treats no scale as full size", () => assert.equal(parseScale(""), 1));
});
