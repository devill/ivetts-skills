import assert from "node:assert/strict";
import { it } from "node:test";
import { dialogAnswer, dialogArgv, DIALOG_GIVE_UP_SECONDS, DIALOG_TIMEOUT_MS } from "./permission-dialog.ts";

it("asks for the camera for one hour, naming the agent's folder, with Deny as the default", () => {
  assert.deepEqual(dialogArgv("/Users/me/game"), [
    "osascript",
    "-e", "on run argv",
    "-e",
    'button returned of (display dialog ("An agent in " & item 1 of argv & " wants to use the camera for 1 hour.") ' +
      'with title "Agent Camera" buttons {"Deny", "Allow for 1 hour"} default button "Deny" giving up after 120)',
    "-e", "end run",
    "/Users/me/game",
  ]);
});

it("passes the folder as an argument, untouched, so quotes in it cannot break the script", () => {
  assert.equal(dialogArgv('/tmp/a "b" \\c').at(-1), '/tmp/a "b" \\c');
});

it("waits for osascript longer than the dialog waits for the user", () => {
  assert.ok(DIALOG_TIMEOUT_MS > DIALOG_GIVE_UP_SECONDS * 1000);
});

it("counts only the Allow button as allowed", () => {
  assert.deepEqual(dialogAnswer({ ok: true, stdout: "Allow for 1 hour\n" }), { ok: true, allowed: true });
});

for (const [name, stdout] of [["Deny", "Deny\n"], ["a dialog that gave up", "\n"]]) {
  it(`does not count ${name} as allowed`, () => {
    assert.deepEqual(dialogAnswer({ ok: true, stdout }), { ok: true, allowed: false });
  });
}

it("reports a dialog that failed with its error", () => {
  assert.deepEqual(dialogAnswer({ ok: false, error: "timed out" }), { ok: false, error: "timed out" });
});
