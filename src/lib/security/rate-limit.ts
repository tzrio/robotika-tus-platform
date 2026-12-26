import { isIP } from "node:net";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  backend?: "memory" | "upstash_redis" | "redis_unavailable";
}

interface Bucket {
  count: number;
  resetAt: number;
}

const DEFAULT_MAX_BUCKETS = 10_000;
const MAX_KEY_LENGTH = 256;
const UPSTASH_FETCH_TIMEOUT_MS = 4_000;
let maxBuckets = DEFAULT_MAX_BUCKETS;
const buckets = new Map<string, Bucket>();

function assertValidRateLimitArgs(key: string, limit: number, windowMs: number): void {
  if (typeof key !== "string" || key.trim().length === 0 || key.length > MAX_KEY_LENGTH) {
    throw new RangeError(`Rate limit key must be a non-empty string of at most ${MAX_KEY_LENGTH} characters.`);
  }
  if (!Number.isInteger(limit) || limit < 1) {
    throw new RangeError("Rate limit must be a positive integer.");
  }
  if (!Number.isFinite(windowMs) || windowMs <= 0) {
    throw new RangeError("Rate limit windowMs must be a finite positive number.");
  }
}

function isProductionEnvironment(): boolean {
  if (process.env.VERCEL_ENV) {
    return process.env.VERCEL_ENV === "production";
  }
  return process.env.NODE_ENV === "production";
}

function pruneExpiredBuckets(now: number): void {
  for (const [k, b] of buckets) {
    if (b.resetAt <= now) {
      buckets.delete(k);
    }
  }
}

/**
 * In-memory fixed-window rate limiter (development/test/preview only;
 * NEVER used as a Production fallback).
 * Includes expired-bucket cleanup and bounded maximum capacity.
 */
export function checkRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  assertValidRateLimitArgs(key, limit, windowMs);
  const now = Date.now();
  const existing = buckets.get(key);

  if (existing && existing.resetAt <= now) {
    buckets.delete(key);
  }

  const current = buckets.get(key);
  if (!current) {
    if (buckets.size >= maxBuckets) {
      pruneExpiredBuckets(now);
      if (buckets.size >= maxBuckets) {
        // Fail-closed for new keys when at capacity; NEVER evict active buckets.
        return { allowed: false, remaining: 0, resetAt: now + windowMs, backend: "memory" };
      }
    }
    const next: Bucket = { count: 1, resetAt: now + windowMs };
    buckets.set(key, next);
    return { allowed: true, remaining: Math.max(0, limit - 1), resetAt: next.resetAt, backend: "memory" };
  }

  if (current.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: current.resetAt, backend: "memory" };
  }

  current.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - current.count),
    resetAt: current.resetAt,
    backend: "memory",
  };
}

interface UpstashCommandResult {
  result?: unknown;
  error?: string;
}

/**
 * Environment-aware distributed fixed-window Upstash Redis REST rate limiter (server-only).
 * - Uses Upstash Redis when UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set.
 * - When unconfigured: fails closed (`redis_unavailable`) in Production; uses bounded
 *   in-memory fixed-window limiter in Development/Test/Preview.
 * - Sends INCR, EXPIRE NX, and PTTL in a single REST pipeline (sequential commands, not
 *   a MULTI/EXEC transaction) with an explicit 4000ms AbortSignal timeout, strictly validating
 *   all 3 results so partial failures (e.g., missing TTL / PTTL <= 0) fail closed.
 */
export async function checkDistributedRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  assertValidRateLimitArgs(key, limit, windowMs);

  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  const unavailable = (): RateLimitResult => ({
    allowed: false,
    remaining: 0,
    resetAt: Date.now() + windowMs,
    backend: "redis_unavailable",
  });

  if (!url || !token) {
    if (isProductionEnvironment()) {
      return unavailable();
    }
    return checkRateLimit(key, limit, windowMs);
  }

  const windowSec = Math.max(1, Math.ceil(windowMs / 1000));
  const redisKey = `rl:${key}`;

  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, windowSec, "NX"],
        ["PTTL", redisKey],
      ]),
      signal: AbortSignal.timeout(UPSTASH_FETCH_TIMEOUT_MS),
      cache: "no-store",
    });

    if (!res.ok) {
      return unavailable();
    }

    const payload: unknown = await res.json();
    if (!Array.isArray(payload) || payload.length !== 3) {
      return unavailable();
    }

    const items = payload as UpstashCommandResult[];
    if (items.some((item) => !item || typeof item !== "object" || Boolean(item.error))) {
      return unavailable();
    }

    const count = items[0]?.result;
    const expireRes = items[1]?.result;
    const pttlMs = items[2]?.result;

    const validCount = typeof count === "number" && Number.isInteger(count) && count >= 1;
    const validExpire = expireRes === 0 || expireRes === 1;
    const validPttl = typeof pttlMs === "number" && Number.isInteger(pttlMs) && pttlMs > 0;

    if (!validCount || !validExpire || !validPttl) {
      return unavailable();
    }

    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      resetAt: Date.now() + pttlMs,
      backend: "upstash_redis",
    };
  } catch {
    return unavailable();
  }
}

/**
 * Extracts and strictly validates client IP using Node's RFC-compliant `net.isIP()`.
 * - On Vercel ingress: trusts `x-vercel-forwarded-for` (injected by Vercel Edge).
 * - `x-real-ip` and `x-forwarded-for` are ONLY trusted when `TRUST_PROXY_HEADERS="true"`.
 * - Unknown/invalid IPs map to a shared `"unknown"` bucket so they cannot bypass rate limits.
 */
export function getClientIp(request: Request): string {
  if (process.env.VERCEL === "1") {
    const vercelIp = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
    if (vercelIp && isIP(vercelIp) !== 0) {
      return vercelIp;
    }
  }

  if (process.env.TRUST_PROXY_HEADERS === "true") {
    const realIp = request.headers.get("x-real-ip")?.trim();
    if (realIp && isIP(realIp) !== 0) {
      return realIp;
    }
    const forwardedIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    if (forwardedIp && isIP(forwardedIp) !== 0) {
      return forwardedIp;
    }
  }

  return "unknown";
}

export function resetRateLimitStore(): void {
  buckets.clear();
  maxBuckets = DEFAULT_MAX_BUCKETS;
}

export function getRateLimitBucketCount(): number {
  return buckets.size;
}

export function setMaxRateLimitBucketsForTest(max: number): void {
  maxBuckets = Math.max(1, Math.floor(max));
}
