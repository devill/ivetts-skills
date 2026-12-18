import type { CommandOutcome } from "./run-command.ts";

export const DIALOG_GIVE_UP_SECONDS = 120;
export const DIALOG_TIMEOUT_MS = (DIALOG_GIVE_UP_SECONDS + 10) * 1000;
const ALLOW = "Allow for 1 hour";
const DIALOG =
  'button returned of (display dialog ("An agent in " & item 1 of argv & " wants to use the camera for 1 hour.") ' +
  `with title "Agent Camera" buttons {"Deny", "${ALLOW}"} default button "Deny" giving up after ${DIALOG_GIVE_UP_SECONDS})`;

export type DialogAnswer = { ok: true; allowed: boolean } | { ok: false; error: string };

export function dialogArgv(folder: string): string[] {
  return ["osascript", "-e", "on run argv", "-e", DIALOG, "-e", "end run", folder];
}

export function dialogAnswer(outcome: CommandOutcome): DialogAnswer {
  return outcome.ok ? { ok: true, allowed: outcome.stdout.trim() === ALLOW } : outcome;
}
