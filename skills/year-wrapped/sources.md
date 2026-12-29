# Sources

For each source: what it gives, how the user gets it, and what reads it.
Platforms rename their menus often. If a step below does not match, search the platform's
help for "export" or "download your data".

## Claude Code transcripts

- **Gives:** sessions, typed prompts and their words, sub-agent runs, tool calls, models,
  busiest days and hours, projects, how often a word comes up ("please", "why").
- **Get it:** nothing to do. Transcripts are in `~/.claude/projects/**/*.jsonl`.
  - Claude Code deletes them after `cleanupPeriodDays` (default 30) days. Tell the user that
    older months are missing unless they raised that setting in `~/.claude/settings.json`
    or kept copies.
  - An archive is any folder with the same layout and `.jsonl.gz` files. Pass it with `--archives`.
    A live file wins over its archived copy.
- **Read:** `scripts/claude-stats.ts --year Y [--projects DIR] [--archives DIR] [--words a,b,c]`.
  - A prompt counts if a human typed it: not a sub-agent, not a meta message, not a tag
    (`<…>`), not an interruption, not a compaction summary ("This session is being continued…"),
    and, when the message has an `origin.kind`, only if it is `human`.
  - Headless runs (`entrypoint: "sdk-cli"`: scripts, bots, apps built on the Agent SDK) are not
    in `sessions` or `prompts`. They are counted in `headlessSessions` and `headlessPrompts`.
    Ask the user: if they type into an SDK-based app by hand, those prompts are theirs too.
  - Times are in the computer's time zone. Set `TZ=…` to change it.
  - `firstDay` is the first day with data. If it is after 1 January, say so on the slide.

## Other agents' session logs

- **Gives:** the same kind of counts for other coding agents.
- **Get it:** ask the user where the tool keeps its sessions. Most keep JSON or JSONL per
  session under a dot folder in the home directory (search the tool's docs for "sessions"
  or "history").
- **Read:** open one file first and find the fields for time, role and tool calls. Then
  write a short one-off script. Count only the user's typed messages as prompts.

## Git history

- **Gives:** commits, commits per month and per day, days with a commit, busiest days,
  commits per repo, repos started in the year.
- **Get it:** a folder that holds the user's clones, and every name and email they commit as.
  To list identities: `git -C <repo> log --format='%an <%ae>' | sort | uniq -c | sort -rn`.
  Include the identity that coding agents commit under, if the user counts those commits as theirs.
- **Read:** `scripts/git-stats.ts --year Y --root DIR --author "Full Name,email@x.org"`.
  - `--author` matches a whole name or a whole email, ignoring case. "Ann" does not match "Joanna".
  - It reads branches, tags and remote branches of every repo up to 4 folders deep.
  - A commit counts once, by hash, even when forks or renamed copies share it.
  - `perRepo` counts each commit under the first repo (alphabetical) that has it.
  - Days are the author's own calendar day.
  - Only local clones count. Ask the user to fetch first if clones may be stale.

## YouTube

- **Gives:** views, watch time, subscribers, top videos, best day, countries, the list of uploads.
- **Get it (no setup):** YouTube Studio → Analytics → **Advanced mode** → pick the year →
  export (download icon) → CSV. Export one view per table you want: by video, by date,
  by geography.
- **Public numbers:** the list of uploads with dates and view counts.
  - `yt-dlp --flat-playlist --print "%(id)s %(upload_date)s %(view_count)s %(title)s" <channel URL>/videos`
    (also `/shorts`). With `--flat-playlist`, dates and counts can come back empty; drop that flag
    for full data (slower). YouTube changes often, so update yt-dlp first.
  - Or the channel RSS feed `https://www.youtube.com/feeds/videos.xml?channel_id=<id>`.
    It holds only the most recent uploads (about 15 at the time of writing).
  - Thumbnails: `https://i.ytimg.com/vi/<id>/hqdefault.jpg`. Download them; never hot-link.
- **Optional:** the YouTube Analytics API (`reports.query`, `ids=channel==MINE`) needs a Google
  Cloud project and OAuth. Offer it only if the user already has it.

## LinkedIn

- **Gives:** posts, dates, text (for verbatim quotes), impressions, reactions, comments.
- **Get it:**
  - Post texts: Settings → Data privacy → **Get a copy of your data** → pick "Posts"
    (or the full archive). The link arrives by email, sometimes after a day.
  - Numbers: profile → **Analytics** (or Creator analytics) → Content → pick the year →
    **Export**. This gives an XLSX with impressions and engagement per post and per day.
- **Read:** the CSV/XLSX directly. Match posts to numbers by date and URL.

## Facebook and Instagram

- **Gives:** posts, views, reactions, top posts, photos and videos the user posted.
- **Get it:**
  - Numbers: Meta Business Suite or the Professional dashboard → Insights → Content →
    pick the year → **Export** (CSV).
  - Posts and media: Accounts Center → Your information and permissions →
    **Download your information** → pick the year, JSON format.
- **Read:** the CSV for numbers; the JSON for post text and dates; media files from the zip.

## Photos and videos

- **Gives:** the user's own moments: places, events, things they made.
- **Get it:** the user names folders or picks files. For phone libraries, ask them to export
  a folder of favourites from the year.
- **Read:** list files and dates (`ffprobe` / EXIF). Show the user a contact sheet and let
  them pick. Cut clips of 3–8 s with ffmpeg; drop the sound; keep them under ~5 MB.

## Music

- **Gives:** the soundtrack. Each slide can change track.
- **Get it:** only tracks the user made or has rights to: their own recordings, tracks from a
  generator plan that grants commercial use, or royalty-free music with a licence that
  allows social posts. Ask which.
- **Read:** MP3 files into `music/`. One `<audio id="t-KEY">` per track in the page.

## Journal, log or to-do file

- **Gives:** what happened when, in the user's own words: milestones, firsts, wins.
- **Get it:** the user names the file (Markdown, plain text, a notes export).
- **Read:** read it fully. Use dated entries for a timeline slide. Quote verbatim.

## AI images

- **Gives:** art for the cover and for slides that have no photo.
- **Get it:** the user names the image model and says whether it may spend money.
- **Use:** describe a scene, never a real person. Keep the style the same across images.
  Save to `assets/`. The page works without them.
