export function parseYear(text: string): number {
  if (!/^\d{4}$/.test(text.trim())) throw new Error(`--year must be a year like 2026, got "${text}"`);
  return Number(text);
}

export function parsePositive(name: string, text: string): number {
  const value = Number(text);
  if (text.trim() === "" || !(value > 0)) throw new Error(`${name} must be a number above 0, got "${text}"`);
  return value;
}

export function orUsageError<T>(read: () => T): T {
  try {
    return read();
  } catch (error) {
    console.error((error as Error).message);
    process.exit(2);
  }
}
