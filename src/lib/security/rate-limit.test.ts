import { describe, expect, it } from "vitest";
import { checkRateLimit, getClientIp } from "./rate-limit";

describe("rate-limit utility", () => {
  it("allows requests up to the limit and blocks subsequent requests in the same window", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(false);
  });

  it("extracts client IP from x-forwarded-for or x-real-ip", () => {
    const req1 = new Request("https://example.com", {
      headers: { "x-forwarded-for": "203.0.113.10, 10.0.0.1" },
    });
    expect(getClientIp(req1)).toBe("203.0.113.10");

    const req2 = new Request("https://example.com", {
      headers: { "x-real-ip": "198.51.100.5" },
    });
    expect(getClientIp(req2)).toBe("198.51.100.5");
  });
});
