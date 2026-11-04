// shortcut: penghitung di memori proses, hilang saat restart dan tidak berbagi antar-instance;
// pindah ke Redis/DB bila server dijalankan lebih dari satu instance.
export function createFailLimiter(maxFails: number, windowMs: number) {
  const fails = new Map<string, { count: number; resetAt: number }>();
  const get = (key: string) => {
    const e = fails.get(key);
    if (e && e.resetAt <= Date.now()) fails.delete(key);
    return fails.get(key);
  };
  return {
    isBlocked: (key: string) => (get(key)?.count ?? 0) >= maxFails,
    fail(key: string) {
      const e = get(key) ?? { count: 0, resetAt: Date.now() + windowMs };
      e.count++;
      fails.set(key, e);
    },
    reset: (key: string) => void fails.delete(key),
  };
}
