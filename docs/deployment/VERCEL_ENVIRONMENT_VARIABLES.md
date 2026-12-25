# Vercel Environment Variables Matrix

> **Never commit real secrets to Git.** Configure these variables in **Vercel Dashboard → Project → Settings → Environment Variables**.

| Variable | Visibility | Development (Local) | Preview (Vercel Staging) | Production (Vercel Prod) | Notes |
|---|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public (Browser + Server) | `http://127.0.0.1:54321` | Staging Supabase URL (`rohiseexfybcweltctks`) | Production Supabase URL | Required at build & runtime |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public (Browser + Server) | Local publishable key | Staging publishable key | Production publishable key | RLS enforced on all queries |
| `SUPABASE_SECRET_KEY` | **Server-Only (Sensitive)** | Local secret key | Staging secret key | Production secret key | Used ONLY by `src/lib/supabase/admin.ts` for `/api/public/contact` & `/api/public/recruitment` |
| `NEXT_PUBLIC_SITE_URL` | Public (Server Origin Check) | `http://127.0.0.1:3000` | Vercel Staging HTTPS URL | Production HTTPS URL | Recommended for strict `Origin` header validation |
| `UPSTASH_REDIS_REST_URL` | **Server-Only (Future Prod)** | Not required | Optional | **Required before Prod** | Distributed rate limiter (replaces in-memory limiter) |
| `UPSTASH_REDIS_REST_TOKEN` | **Server-Only (Future Prod)** | Not required | Optional | **Required before Prod** | Distributed rate limiter token |

## Verification Rules
- Mark `SUPABASE_SECRET_KEY` as **Sensitive** in Vercel so its value cannot be read back after saving.
- Never prefix `SUPABASE_SECRET_KEY` with `NEXT_PUBLIC_`.
- Ensure Preview/Staging and Production use **separate** Supabase projects.
