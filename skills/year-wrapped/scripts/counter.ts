export type Counter = Record<string, number>;

export function bump(counter: Counter, key: string, amount = 1): void {
  counter[key] = (counter[key] ?? 0) + amount;
}

export function addAll(into: Counter, from: Counter): void {
  for (const [key, amount] of Object.entries(from)) bump(into, key, amount);
}

export function mostCommon(counter: Counter, limit: number): [string, number][] {
  return Object.entries(counter)
    .sort(([keyA, a], [keyB, b]) => b - a || keyA.localeCompare(keyB))
    .slice(0, limit);
}

export function total(counter: Counter): number {
  return Object.values(counter).reduce((sum, amount) => sum + amount, 0);
}

export function localDay(at: Date): string {
  return `${at.getFullYear()}-${twoDigits(at.getMonth() + 1)}-${twoDigits(at.getDate())}`;
}

export function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

export function monthlyCounts(perDay: Counter): number[] {
  const months = Array<number>(12).fill(0);
  for (const [day, amount] of Object.entries(perDay)) months[Number(day.slice(5, 7)) - 1] += amount;
  return months;
}
