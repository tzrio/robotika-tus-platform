# Environment Matrix — Robotika TUS Platform

> **Security Rule:** Never store real secrets in `.env.example`, Git commits, or documentation. `.env.local` is strictly git-ignored.

| Variable | Scope | Required | Local Dev (`127.0.0.1:54321`) | Staging (`rohiseexfybcweltctks`) | Production |
|---|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Browser + Server | Yes | `http://127.0.0.1:54321` | Staging Supabase URL | Production Supabase URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser + Server | Yes | Local publishable key (`supabase status`) | Staging publishable key | Production publishable key |
| `SUPABASE_SECRET_KEY` | **Server-Only** (`admin.ts`) | Yes (Public Form RPCs) | Local secret key | Staging secret key (Host secret store) | Production secret key (Host secret store) |
| `NEXT_PUBLIC_SITE_URL` | Server (Origin Check) | Recommended | `http://127.0.0.1:3000` | Staging HTTPS origin | Production HTTPS origin |

## Security Boundaries
1. `SUPABASE_SECRET_KEY` is isolated to `src/lib/supabase/admin.ts` (`import "server-only"`) and used **exclusively** by `/api/public/contact` and `/api/public/recruitment` to invoke `service_role`-only RPCs after rate-limit, origin validation, honeypot, and Zod checks.
2. Zero RMS repositories, Server Actions, or Public CMS reads import `admin.ts` or `SUPABASE_SECRET_KEY`.
3. Rate limiting currently uses in-memory sliding window (`src/lib/security/rate-limit.ts`); for multi-instance production deployments, migrate to Upstash Redis / edge rate limiting and enable Turnstile/CAPTCHA if public form abuse is observed.
