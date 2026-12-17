const WINDOW_MS = 15 * 60 * 1000;
const MAX_ENTRIES = 5_000;

/** In-memory fixed window; sufficient for a single instance. */
export const createThrottle = (limit: number) => {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return {
    allow(key: string, now = Date.now()): boolean {
      if (hits.size >= MAX_ENTRIES) hits.clear();
      const entry = hits.get(key);
      if (!entry || entry.resetAt <= now) {
        hits.set(key, { count: 1, resetAt: now + WINDOW_MS });
        return true;
      }
      return ++entry.count <= limit;
    },
    reset: (key: string) => void hits.delete(key),
  };
};
