# Vercel Setup Guide — Robotika TUS Platform

**Framework:** Next.js 16 (`16.5.3`, App Router + Turbopack)  
**Node.js Version:** `20.x` (verified on `v20.20.2`)  
**Backend:** Supabase (`rohiseexfybcweltctks` for staging)

## 1. Compatibility Summary
- **No `vercel.json` required:** Standard Next.js 16 build (`npm run build`) and serverless Node.js runtime work natively on Vercel.
- **Zero local filesystem dependencies:** Audited `src/` (excluding `*.test.ts`) — zero `node:fs` reads/writes at runtime.
- **Dynamic SSR & Server Actions:** All RMS routes (`/portal/*`), Public CMS pages, Server Actions, and `/api/*` route handlers run on Vercel's Node.js Serverless Runtime.

## 2. Connecting Repository to Vercel (Manual Steps)
1. Create a private GitHub repository for `robotika-tus-platform` and push the approved branch (`master` or `main`).
2. In **Vercel Dashboard → Add New → Project**, import the GitHub repository.
3. Confirm Framework Preset is **Next.js**, Build Command is `npm run build`, and Node.js version is **20.x**.
4. Configure environment variables per `docs/deployment/VERCEL_ENVIRONMENT_VARIABLES.md` **before** triggering the first deployment.

## 3. Supabase Dashboard Configuration (Auth & URLs)
In **Supabase Dashboard → Authentication → URL Configuration** for `robotika-tus-staging`:
1. Set **Site URL** to the assigned Vercel staging HTTPS URL (e.g., `https://<your-vercel-staging-domain>`).
2. Add **Redirect URLs**:
   - `https://<your-vercel-staging-domain>/**`
   - `http://127.0.0.1:3000/**` (for local development)
3. Verify **Cookie / Session**: `@supabase/ssr` sets `HttpOnly`/secure cookies automatically on HTTPS Vercel domains.
4. **Storage:** Keep document upload disabled until Supabase Storage buckets and RLS storage policies are explicitly configured.
