import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assignTracks,
  crossfadeFilter,
  countWords,
  even,
  musicCuts,
  musicFilter,
  objectPositionFractions,
  overlayFilter,
  readingWords,
  roundedMaskExpression,
  slideDurations,
  slideSeconds,
  trackRuns,
  videoKbpsUnder,
  videoSeconds,
} from "./video-plan.ts";

const clip = { src: "a.mp4", x: 10.4, y: 20.6, width: 301, height: 200, objectPosition: "50% 15%", radius: 36 };

describe("reading time", () => {
  it("counts words that hold a letter or a digit", () => assert.equal(countWords("8,601 commits — in 83 repos 🎄"), 5));
  it("counts caption words half", () => assert.equal(readingWords("a b c d caption words", ["caption words"]), 5));

  it("holds a slide between 4 and 9.5 seconds", () => {
    assert.equal(slideSeconds({ words: 0, media: 0 }), 4);
    assert.equal(slideSeconds({ words: 18, media: 0 }), 5.5);
    assert.equal(slideSeconds({ words: 500, media: 0 }), 9.5);
  });

  it("gives media at most 6 × 0.2 seconds", () => {
    assert.equal(slideSeconds({ words: 18, media: 6 }), slideSeconds({ words: 18, media: 20 }));
  });

  it("holds the last slide 1.5 seconds longer", () => {
    assert.deepEqual(slideDurations([{ words: 0, media: 0 }, { words: 0, media: 0 }]), [4, 5.5]);
  });

  it("plans nothing for no slides", () => assert.deepEqual(slideDurations([]), []));

  it("adds the final crossfade to the length", () => assert.equal(videoSeconds([4, 5.5]), 9.9));
});

describe("music", () => {
  it("joins neighbouring slides with the same track into one run", () => {
    assert.deepEqual(trackRuns(["joy", "joy", "snow", "joy"], [4, 4, 4, 4]), [
      { track: "joy", start: 0, end: 8 },
      { track: "snow", start: 8, end: 12 },
      { track: "joy", start: 12, end: 16.4 },
    ]);
  });

  it("resumes a track where it left off, wrapping at its end, and fades out longer at the end", () => {
    const runs = [
      { track: "joy", start: 0, end: 8 },
      { track: "snow", start: 8, end: 12 },
      { track: "joy", start: 12, end: 16 },
    ];
    assert.deepEqual(musicCuts(runs, { joy: 10, snow: 60 }), [
      { track: "joy", offset: 0, seconds: 8, fadeOut: 0.3 },
      { track: "snow", offset: 0, seconds: 4, fadeOut: 0.3 },
      { track: "joy", offset: 8, seconds: 4, fadeOut: 2 },
    ]);
    assert.equal(musicCuts([...runs, { track: "joy", start: 16, end: 20 }], { joy: 10, snow: 60 })[3].offset, 2);
  });

  it("fades and joins every cut", () => {
    assert.equal(
      musicFilter([{ track: "joy", offset: 0, seconds: 8, fadeOut: 2 }]),
      "[0:a]aresample=44100,afade=t=in:d=0.3,afade=t=out:st=6.000:d=2[a0];[a0]concat=n=1:v=0:a=1[aout]",
    );
  });
});

describe("assignTracks", () => {
  it("has no tracks when the page has no music", () => assert.deepEqual(assignTracks([undefined, undefined], []), []));

  it("plays the first track until a slide names another", () => {
    assert.deepEqual(assignTracks([undefined, "snow", "snow"], ["joy", "snow"]), ["joy", "snow", "snow"]);
  });

  it("refuses a slide track with no audio element", () => {
    assert.throws(() => assignTracks([undefined, "x"], ["joy"]), /slide 2 uses track x, no <audio id=t-x>/);
  });

  it("refuses a slide track when the page has no music at all", () => {
    assert.throws(() => assignTracks(["x"], []), /slide 1 uses track x, no <audio id=t-x>/);
  });
});

describe("clip overlays", () => {
  it("rounds sizes to even pixels", () => assert.deepEqual([even(301), even(299.4), even(0)], [302, 300, 0]));

  it("reads percent object positions and centres anything else", () => {
    assert.deepEqual(objectPositionFractions("0% 15%"), [0, 0.15]);
    assert.deepEqual(objectPositionFractions("12px 3px"), [0.5, 0.5]);
    assert.deepEqual(objectPositionFractions(""), [0.5, 0.5]);
  });

  it("draws a rounded mask with the given radius", () => {
    assert.equal(roundedMaskExpression(12.4), "255*lte(hypot(max(0,max(12-X,X-(W-1-12))),max(0,max(12-Y,Y-(H-1-12)))),12)");
  });

  it("passes the still through when the slide has no clips", () => {
    assert.equal(overlayFilter([]), "[0:v]fps=30,format=yuv420p,setsar=1[v]");
  });

  it("crops each clip like object-fit cover and chains the overlays", () => {
    const filter = overlayFilter([clip, { ...clip, objectPosition: "0% 0%" }]);
    assert.match(filter, /\[1:v\]scale=302:200:force_original_aspect_ratio=increase,crop=302:200:\(in_w-302\)\*0\.5:\(in_h-200\)\*0\.15/);
    assert.match(filter, /\[0:v\]\[r0\]overlay=10:21:shortest=1\[o0\]/);
    assert.match(filter, /\[3:v\]scale=302:200.*crop=302:200:\(in_w-302\)\*0:\(in_h-200\)\*0,/);
    assert.match(filter, /\[o0\]\[r1\]overlay=10:21:shortest=1\[o1\];\[o1\]fps=30/);
  });
});

describe("crossfadeFilter", () => {
  it("needs no filter for one slide", () => assert.deepEqual(crossfadeFilter([5]), { filter: "", output: "[0:v]" }));

  it("starts each crossfade where the previous slide ends", () => {
    assert.deepEqual(crossfadeFilter([4, 5, 6]), {
      filter: "[0:v][1:v]xfade=transition=smoothup:duration=0.4:offset=4.000[x1];[x1][2:v]xfade=transition=smoothup:duration=0.4:offset=9.000[x2]",
      output: "[x2]",
    });
  });
});

describe("videoKbpsUnder", () => {
  it("leaves room for the audio and a 5% margin", () => assert.equal(videoKbpsUnder(10, 80, 128), 844));
  it("never goes below 200 kbps", () => assert.equal(videoKbpsUnder(1, 600, 128), 200));
});
