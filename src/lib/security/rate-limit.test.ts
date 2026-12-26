import { afterEach, describe, expect, it, vi } from "vitest";
import {
  checkDistributedRateLimit,
  checkRateLimit,
  getClientIp,
  getRateLimitBucketCount,
  resetRateLimitStore,
  setMaxRateLimitBucketsForTest,
} from "./rate-limit";

describe("rate-limit utility", () => {
  const origNodeEnv = process.env.NODE_ENV;
  const origVercelEnv = process.env.VERCEL_ENV;

  afterEach(() => {
    resetRateLimitStore();
    vi.restoreAllMocks();
    delete process.env.TRUST_PROXY_HEADERS;
    delete process.env.VERCEL;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    if (origVercelEnv === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = origVercelEnv;
    vi.stubEnv("NODE_ENV", origNodeEnv ?? "test");
  });

  it("allows requests up to the limit and blocks subsequent requests in the same window", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(false);
  });

  it("validates invalid key, key > 256 chars, limit, and windowMs explicitly", () => {
    expect(() => checkRateLimit("", 5, 60_000)).toThrow(RangeError);
    expect(() => checkRateLimit("a".repeat(257), 5, 60_000)).toThrow(RangeError);
    expect(() => checkRateLimit("k", 0, 60_000)).toThrow(RangeError);
    expect(() => checkRateLimit("k", 1.5, 60_000)).toThrow(RangeError);
    expect(() => checkRateLimit("k", 5, 0)).toThrow(RangeError);
    expect(() => checkRateLimit("k", 5, Number.NaN)).toThrow(RangeError);
  });

  it("never evicts active buckets at capacity, fails closed for new keys, and cleans up expired buckets", () => {
    vi.useFakeTimers();
    try {
      setMaxRateLimitBucketsForTest(2);
      const r1 = checkRateLimit("k1", 2, 10_000);
      checkRateLimit("k2", 2, 10_000);
      expect(getRateLimitBucketCount()).toBe(2);

      // New key at capacity fails closed without evicting k1 or k2
      const blockedNew = checkRateLimit("k3", 2, 10_000);
      expect(blockedNew.allowed).toBe(false);
      expect(blockedNew.remaining).toBe(0);
      expect(blockedNew.backend).toBe("memory");
      expect(getRateLimitBucketCount()).toBe(2);

      // Existing key k1 still retains its counter and resetAt
      const r1Second = checkRateLimit("k1", 2, 10_000);
      expect(r1Second.allowed).toBe(true);
      expect(r1Second.remaining).toBe(0);
      expect(r1Second.resetAt).toBe(r1.resetAt);

      // After expiry, expired buckets are pruned and new key is admitted
      vi.advanceTimersByTime(11_000);
      const admittedAfterExpiry = checkRateLimit("k3", 2, 10_000);
      expect(admittedAfterExpiry.allowed).toBe(true);
      expect(getRateLimitBucketCount()).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("uses memory in dev/test without Redis, fails closed in Production without Redis, and validates 3-command Upstash pipeline", async () => {
    // Dev/test without Redis -> memory
    vi.stubEnv("NODE_ENV", "development");
    const devRes = await checkDistributedRateLimit("dev-key", 5, 60_000);
    expect(devRes.allowed).toBe(true);
    expect(devRes.backend).toBe("memory");

    // Production without Redis -> fail-closed redis_unavailable (no silent memory fallback)
    process.env.VERCEL_ENV = "production";
    const prodNoRedis = await checkDistributedRateLimit("prod-key", 5, 60_000);
    expect(prodNoRedis.allowed).toBe(false);
    expect(prodNoRedis.backend).toBe("redis_unavailable");

    // Production with Redis -> validates exact 3-command pipeline
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "token_test";
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    // Valid 3-command response
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      json: async () => [{ result: 1 }, { result: 1 }, { result: 55_000 }],
    } as Response);
    const okRes = await checkDistributedRateLimit("prod-key", 5, 60_000);
    expect(okRes.allowed).toBe(true);
    expect(okRes.backend).toBe("upstash_redis");

    // PTTL -1 (no TTL) rejected
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      json: async () => [{ result: 1 }, { result: 0 }, { result: -1 }],
    } as Response);
    expect((await checkDistributedRateLimit("prod-key", 5, 60_000)).backend).toBe("redis_unavailable");

    // PTTL -2 (missing key) rejected
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      json: async () => [{ result: 1 }, { result: 1 }, { result: -2 }],
    } as Response);
    expect((await checkDistributedRateLimit("prod-key", 5, 60_000)).backend).toBe("redis_unavailable");

    // Wrong pipeline length (2 instead of 3) rejected
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      json: async () => [{ result: 1 }, { result: 1 }],
    } as Response);
    expect((await checkDistributedRateLimit("prod-key", 5, 60_000)).backend).toBe("redis_unavailable");

    // Invalid EXPIRE result rejected
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      json: async () => [{ result: 1 }, { result: "OK" }, { result: 50_000 }],
    } as Response);
    expect((await checkDistributedRateLimit("prod-key", 5, 60_000)).backend).toBe("redis_unavailable");

    // Timeout (AbortError / TimeoutError) fails closed without memory fallback
    const timeoutErr = new DOMException("The operation was aborted due to timeout", "TimeoutError");
    fetchSpy.mockRejectedValueOnce(timeoutErr);
    const timeoutRes = await checkDistributedRateLimit("prod-key", 5, 60_000);
    expect(timeoutRes.allowed).toBe(false);
    expect(timeoutRes.backend).toBe("redis_unavailable");
    expect(fetchSpy.mock.calls.at(-1)?.[1]?.signal).toBeInstanceOf(AbortSignal);

    // Concurrent requests: 1st within limit (count=1), 2nd exceeds limit (count=2, limit=1)
    fetchSpy
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [{ result: 1 }, { result: 1 }, { result: 60_000 }],
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [{ result: 2 }, { result: 0 }, { result: 59_500 }],
      } as Response);
    const [c1, c2] = await Promise.all([
      checkDistributedRateLimit("conc-key", 1, 60_000),
      checkDistributedRateLimit("conc-key", 1, 60_000),
    ]);
    expect(c1.allowed).toBe(true);
    expect(c2.allowed).toBe(false);
    expect(c2.backend).toBe("upstash_redis");
  });

  it("trusts x-vercel-forwarded-for only when VERCEL=1, and x-forwarded-for/x-real-ip only when TRUST_PROXY_HEADERS=true", () => {
    const reqVercel = new Request("https://example.com", {
      headers: { "x-vercel-forwarded-for": "203.0.113.10, 10.0.0.1" },
    });
    // Outside Vercel, x-vercel-forwarded-for is NOT trusted
    expect(getClientIp(reqVercel)).toBe("unknown");

    // On Vercel (VERCEL=1), x-vercel-forwarded-for IS trusted
    process.env.VERCEL = "1";
    expect(getClientIp(reqVercel)).toBe("203.0.113.10");
    delete process.env.VERCEL;

    const reqXffUntrusted = new Request("https://example.com", {
      headers: { "x-forwarded-for": "203.0.113.10, 10.0.0.1" },
    });
    expect(getClientIp(reqXffUntrusted)).toBe("unknown");

    process.env.TRUST_PROXY_HEADERS = "true";
    expect(getClientIp(reqXffUntrusted)).toBe("203.0.113.10");

    const reqRealIp = new Request("https://example.com", {
      headers: { "x-real-ip": "198.51.100.5" },
    });
    expect(getClientIp(reqRealIp)).toBe("198.51.100.5");
  });
});
