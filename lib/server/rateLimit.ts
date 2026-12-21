import { createHash } from "node:crypto";

/**
 * In-memory sliding-window limiter. Each server instance keeps its own
 * counters, so this is a per-instance cap: good enough to stop a single
 * client from draining the model budget, not a global quota. IPs are hashed
 * and kept only in memory.
 */
interface Window {
  hits: number[];
}

const buckets = new Map<string, Window>();
const globalHits: number[] = [];

export const LIMITS = {
  perIp: { max: 8, windowMs: 10 * 60_000 },
  perIpDay: { max: 40, windowMs: 24 * 60 * 60_000 },
  global: { max: 400, windowMs: 60 * 60_000 },
};

function prune(hits: number[], now: number, windowMs: number) {
  while (hits.length && hits[0] <= now - windowMs) hits.shift();
}

export function clientKey(headers: Headers): string {
  const ip =
    headers.get("x-real-ip") ||
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  return createHash("sha256").update(`billcheck:${ip}`).digest("hex").slice(0, 24);
}

export function checkRateLimit(key: string, now = Date.now()): { ok: true } | { ok: false; retryAfter: number } {
  prune(globalHits, now, LIMITS.global.windowMs);
  if (globalHits.length >= LIMITS.global.max) {
    return { ok: false, retryAfter: Math.ceil((globalHits[0] + LIMITS.global.windowMs - now) / 1000) };
  }
  const w = buckets.get(key) ?? { hits: [] };
  prune(w.hits, now, LIMITS.perIpDay.windowMs);
  const recent = w.hits.filter((t) => t > now - LIMITS.perIp.windowMs);
  if (recent.length >= LIMITS.perIp.max) {
    return { ok: false, retryAfter: Math.ceil((recent[0] + LIMITS.perIp.windowMs - now) / 1000) };
  }
  if (w.hits.length >= LIMITS.perIpDay.max) {
    return { ok: false, retryAfter: Math.ceil((w.hits[0] + LIMITS.perIpDay.windowMs - now) / 1000) };
  }
  w.hits.push(now);
  globalHits.push(now);
  buckets.set(key, w);
  if (buckets.size > 20_000) {
    // Drop the oldest entries so memory stays bounded.
    for (const k of [...buckets.keys()].slice(0, 5_000)) buckets.delete(k);
  }
  return { ok: true };
}
