import { randomUUID } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";

export function readJsonOr<T>(file: string, fallback: T): Promise<T> {
  return readFile(file, "utf8")
    .then((text) => JSON.parse(text) as T)
    .catch(() => fallback);
}

export async function saveJsonAtomically(file: string, value: unknown): Promise<void> {
  const temp = `${file}.${randomUUID()}.tmp`;
  await writeFile(temp, JSON.stringify(value), { mode: 0o600 });
  await rename(temp, file);
}
