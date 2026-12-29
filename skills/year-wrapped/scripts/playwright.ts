import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const INSTALL_HINT = "Playwright is missing. Install it with: npm i -g playwright && npx playwright install chromium";

export type Page = {
  goto(url: string, options: { waitUntil: "load" }): Promise<unknown>;
  evaluate<Result, Arg>(read: (arg: Arg) => Result, arg?: Arg): Promise<Result>;
  waitForTimeout(ms: number): Promise<void>;
  addStyleTag(options: { content: string }): Promise<unknown>;
  locator(selector: string): { count(): Promise<number> };
  screenshot(options: { path: string }): Promise<unknown>;
  close(): Promise<void>;
};

export type Browser = {
  newPage(options: { viewport: { width: number; height: number }; deviceScaleFactor?: number }): Promise<Page>;
  close(): Promise<void>;
};

type Playwright = { chromium: { launch(options: { headless: true }): Promise<Browser> } };

export async function headlessChromium(): Promise<Browser> {
  const { chromium } = await loadPlaywright();
  return chromium.launch({ headless: true });
}

async function loadPlaywright(): Promise<Playwright> {
  try {
    return (await import("playwright")) as Playwright;
  } catch {
    return importGlobalPlaywright();
  }
}

async function importGlobalPlaywright(): Promise<Playwright> {
  try {
    const globalRoot = execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim();
    return (await import(pathToFileURL(join(globalRoot, "playwright", "index.mjs")).href)) as Playwright;
  } catch {
    console.error(INSTALL_HINT);
    process.exit(1);
  }
}
