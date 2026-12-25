/**
 * Origin validation for public POST Route Handlers.
 * - Requests without an Origin header (e.g. server-to-server, curl, unit tests) are allowed.
 * - Requests with an Origin header must use http/https and match either:
 *   1. `NEXT_PUBLIC_SITE_URL` host (authoritative in production when configured), OR
 *   2. `new URL(request.url).host` (canonical request URL host, not an unvalidated spoofed header).
 */
export function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    return true;
  }

  try {
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.protocol !== "https:" && parsedOrigin.protocol !== "http:") {
      return false;
    }

    const originHost = parsedOrigin.host.toLowerCase();
    const configuredSite = process.env.NEXT_PUBLIC_SITE_URL?.trim();
    if (configuredSite) {
      const configuredHost = new URL(configuredSite).host.toLowerCase();
      if (originHost === configuredHost) {
        return true;
      }
    }

    const canonicalRequestHost = new URL(request.url).host.toLowerCase();
    return originHost === canonicalRequestHost;
  } catch {
    return false;
  }
}
