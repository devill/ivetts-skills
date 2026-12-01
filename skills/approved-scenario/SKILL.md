---
name: approved-scenario
description: Designs and builds one data-driven approval test fed by many scenario files, so the user can check each case at a glance. Use when asked for approval, golden, snapshot or "approved scenario" tests — and propose it, unasked, when the user corrects the same behaviour repeatedly, explains a bug through long descriptions or screenshots, sees fixes break earlier work, or can't tell what a test checks.
---

STARTER_CHARACTER = 🎭

## Purpose

The user is the bottleneck: you wait on them to validate. Make each case easy to set up and easy to check. Design first, then build.

If you triggered this yourself, propose it in one sentence and wait for a yes.

## Triggers

- Checking the tests is tedious → optimise the **result view**
- Explaining is harder than showing → optimise the **setup**
- Changes break things unnoticed → optimise the **diff**

## Process

The steps below are a guideline. Adapt to the specific situation as needed, and iterate together with the user.

### 1. Act — what is the system under test?
- Find a subsystem with non-trivial work behind a clear API.
- Ideal candidate is either a pure function, or can be wrapped in one.
- Show 2–3 candidates as `input → call → output`, with real values.
- No clean boundary? Propose the refactor first.

### 2. Arrange — how does the user show the setup?
- Goal: the user sets up or corrects a case in seconds, fast enough to keep up with you.
- The user must see the setup, not just the result.
- Default: a "log state" key in the real UI saves the current state as a candidate scenario.
    - Don't break the user's flow.
    - Ask the user what triggers a capture: a key, or automatically whenever they correct the system by hand.
    - Ask the user: edit the outcome right away, or save candidates for later review in the editor?
- No UI: a small setup page.
    - Direct manipulation: click the thing, change it in place. Every edit shows its effect instantly.
    - Keyboard shortcuts for the frequent edits.
    - The user should never need to know the file format. Domain controls in, the user only checks the encoding came out right.
    - Create a prototype and show the user
- Not logged from the UI? Agree the default starting state.

### 3. Assert — how does the user see the result?
- Obvious representation (text, the system's own render)? Use it.
- Otherwise prototype 2–3 options from one real case. Let the user pick or iterate.
- Show setup and result together.
- Show change from the approved version: text → diff tool; visual → side by side, differences highlighted.
- Large results: on failure, show only what changed.
- Prototype the diff with a real or injected change.
- Cheapest first: text → reuse the system's UI → custom viewer/editor → video.
- A text result view is also the approved file. Settle Format (step 4) together with it.
- The user corrects the expected outcome with the same tools, on the same page, then approves it.

### 4. Format
- One file per scenario. A folder only if one file can't hold it.
- Show a complete example file from a real case.
- Prefer input parsed back out of the approved file. Separate input only when its format demands it.
- Prefer a text approved file, even when the review is visual. CI and agents diff the text; the human reviews a view rendered from it.
- The approved file holds the exact, unprocessed result. Never summarise it: summarising is logic that can be buggy.
- Normalise anything that depends on the host or the clock. The resulting tests must be portable.

### 5. Build

Only after Act, Arrange, Assert and Format are agreed. Already approval-tested? Skip Build; improve the view and the diff.

Four parts, on an ApprovalTests library:
1. One parametrized test, scenario name as test id.
2. A provider loading every scenario file.
3. A namer mapping scenario → approved/received files.
4. Diff reporter: text based in CI, diff tool locally.

- Prefer using existing approval testing libraries over rolling your own
- The test, the setup page and the result view all read the same scenario files.
- One scenario green end to end before adding more.
- Templates: `templates/python/`, `templates/typescript/`.
- Add a short section to the project's `AGENTS.md`/`CLAUDE.md`:
    - where the scenarios live, and how to run the test
    - how to capture a bug: log the state, or open the setup page
    - agents may add or change scenarios; only the user approves them

### 6. Grow
- New case = new file.
- Every bug becomes a scenario before the fix.
- The user reviews every new approval. Never approve blindly.

## Anti-patterns

- Building before Act, Arrange and Assert are agreed
- Describing a representation instead of rendering it
- A test method per case
- Shallow asserts instead of verifying the whole output
- A result view reading different data than the test
- Asking several questions at once
- Committing `*.received.*` files

## Examples

Read the one closest to the user's case:

- `examples/maze-editor.md` — showing beats explaining; custom setup page
- `examples/invoice-pdf-diff.md` — what are we breaking; visual diff
- `examples/pipeline-markdown.md` — tests are tedious; text is enough
- `examples/tabletop-rules.md` — reuse the real UI
