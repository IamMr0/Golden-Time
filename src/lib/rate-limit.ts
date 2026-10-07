// Login rate limit: 5 failed attempts per email per 15 minutes.
// Kept in memory, which is enough for a single dev/server process.
const WINDOW_MS = 15 * 60_000;
const MAX_FAILURES = 5;

const holder = globalThis as unknown as { loginFailures?: Map<string, number[]> };
const store: Map<string, number[]> = (holder.loginFailures ??= new Map());

function recent(email: string, now: number): number[] {
  const list = (store.get(email) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length) store.set(email, list);
  else store.delete(email);
  return list;
}

export function isRateLimited(email: string, now = Date.now()): boolean {
  return recent(email, now).length >= MAX_FAILURES;
}

export function recordFailure(email: string, now = Date.now()): void {
  store.set(email, [...recent(email, now), now]);
}

export function clearFailures(email: string): void {
  store.delete(email);
}
