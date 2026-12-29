---
name: year-wrapped
description: Builds a "Spotify Wrapped"-style year in review from the user's own data — a scrolling page of full-screen slides (big numbers, charts, galleries, quotes, photos, clips, music per slide) and a 1080×1350 MP4 for LinkedIn or Facebook. Asks first which sources it may read. Use when asked for a "year in review", "wrapped", "my year in numbers" or a "recap video". Needs Node 22.18+, ffmpeg and Playwright.
---

# Year Wrapped

Scripts are in `<this-skill-dir>/scripts`. Run them with `node <script>.ts`.
`sources.md` says how to get each source. `template/index.html` is the page to start from.
Two folders: `<out>/` is the page you share; `<out>-data/` holds the raw data and never leaves the computer.

## 0. Check the tools

Run `node --version` (must be 22.18 or later), `ffmpeg -version`, and
`node -e "import('playwright').catch(()=>process.exit(1))"` (or look for `playwright` under `npm root -g`).
For anything missing, give the user the install line and stop until it works:

- Node: macOS `brew install node`; Linux your package manager or nodejs.org.
- ffmpeg: macOS `brew install ffmpeg`; Linux `sudo apt install ffmpeg` (or your package manager).
- Playwright: `npm i -g playwright && npx playwright install chromium`.
- Windows is untested.

## 1. Ask once

Send ONE message. Wait for the answer. Read nothing that the user did not approve.

- The year, the name to show on the cover, and the output folder (default `./wrapped-<year>`).
- A numbered menu of sources. Each has lettered answers: **a** yes, **b** no, **c** tell me how to get it.
  1. Claude Code transcripts (and archives, if you keep any)
  2. Other coding agents' session logs (name the tool)
  3. Git history (a folder of repos, plus every name and email you commit as)
  4. YouTube channel(s)
  5. LinkedIn
  6. Facebook / Instagram
  7. Photo and video folders (name them)
  8. Music you own or have the rights to (for the soundtrack)
  9. A journal, log or to-do file (name it)
  10. AI images for art slides (which image model, and may it spend money?)
- Say: "I only use numbers from your data. You see every slide before anything is shared."

## 2. Guide

For every **c**, give the steps from `sources.md` for that source, then wait for the files.
For Claude Code, say that it deletes transcripts after `cleanupPeriodDays` (default 30 days),
so older months may be missing unless the user keeps archives.

## 3. Gather

Write all data to `<out>-data/`, next to the page folder, never inside it. Run only the approved sources:

```
node <this-skill-dir>/scripts/claude-stats.ts --year Y [--archives DIR] [--words please,thanks,why] > <out>-data/claude.json
node <this-skill-dir>/scripts/git-stats.ts --year Y --root DIR --author "Full Name,email@x.org" > <out>-data/git.json
```

- `--author` matches whole names and whole emails only. List every identity.
- Git counts each commit once, by hash, across all repos. Forks and renamed repos share history.
- For other sources, read the files the user gave you. Keep raw exports in `<out>-data/`.

## 4. Verify

- Write `<out>-data/facts.md`: one line per fact you want to show, with its source file and how you got it.
- Check each number again against the raw data. Recount anything you computed by hand.
- Quotes are verbatim, copied from the source. Never shorten or fix them.
- A gap in the data goes on the slide, e.g. "agent stats since April".
- Never invent a fact, a feeling, or a story to fill a slide. Cut the slide instead.

## 5. Build the page

Copy `template/index.html` to `<out>/index.html`. Keep its CSS and script.

- One idea per slide, 10–20 slides. Open with the cover; end with a one-line finale.
- The template has one slide of each kind: cover with art, big number, monthly bar chart,
  list with image, screenshot gallery, stat tiles, quotes, video reel, photo grid, finale.
  Copy the kinds you need. Delete the rest.
- Bar heights: value ÷ largest value × 100%.
- Put assets in `<out>/` (`assets/`, `photos/`, `clips/`, `music/`). Reference each one
  statically in HTML (`src="…"`). Never build an asset path in JavaScript. No `vh` sizes inside a slide.
- Music: one `<audio id="t-KEY" data-title="…" src="music/…">` per track. Put `data-track="KEY"`
  on the section where the track starts. Use only music the user owns or has the rights to.
  Platforms mute copyrighted music.
- Video clips: 3–8 seconds, muted, `autoplay muted loop playsinline`. Use `object-position`
  to choose the visible part.
- AI art only if approved. Never make a picture of a real person.
- Write to the user in second person ("You shipped…"). Short sentences.

## 6. Fit gate

```
node <this-skill-dir>/scripts/fit-check.ts <out>/index.html
```

It must print `ALL FIT`. It checks many screen sizes and the 540×675 `?video` mode. It exits 1
for each slide that overflows or that `fitSlides()` shrank below 85%.
Fix by cutting content, not by making text tiny.

## 7. Render the video

```
node <this-skill-dir>/scripts/render-video.ts <out>/index.html <out>/<name>-<year>-wrapped.mp4 [--max-mb 100]
```

- It screenshots each slide in `?video` mode at 1080×1350 and lays the clips over the stills.
- Slide time follows the word count. Each track resumes where it stopped.
- `--max-mb` also writes a smaller copy for platforms with a size limit.
- Extract 3–4 frames with ffmpeg and look at them. If the page has music, check with `ffprobe` that the MP4 has an audio stream.

## 8. Privacy check

Before you hand over, list for the user everything on the page and in the video that shows:

- other people's faces and names; client and employer names;
- private or client repo and project names (check `perRepo`, `newRepos`, `projects`);
- emails, file paths, internal URLs;
- API keys or tokens in quoted prompts or in screenshots;
- private numbers (income, health, home address, licence plates).

Never quote a prompt that holds a key, a token, a URL with a token, or a file path.
The user decides what stays. Say: "Share only the page folder `<out>/` and the MP4, never `<out>-data/`."

## 9. Hand over

Give the user the page path, the MP4 path(s), `facts.md`, and the list from step 8.
Show 3 frames. Ask which slides to change.
