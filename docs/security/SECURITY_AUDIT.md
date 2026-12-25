# Security & Operational Audit — Phase 4A

**Status:** Pre-Backend Audit (Actual frontend state vs. Phase 4 production requirements)

---

## 1. Risk Register

| # | Area | Severity | Current Finding (Phase 3) | Required Mitigation (Phase 4) |
|---|---|---|---|---|
| 1 | **Authentication** | **Critical** | `/login` validates format only; `MockSessionProvider` stores role in `localStorage`. Zero real security. | Replace with Supabase Auth (`@supabase/ssr`) HTTP-only cookies; remove mock role switcher from production builds. |
| 2 | **Authorization & RLS** | **Critical** | `can(role, perm)` is frontend-only UI gating. | Enable PostgreSQL RLS on all 34 tables + server-side `requirePermission()` in every Server Action/Route Handler. |
| 3 | **Concurrent Letter Numbering & Inventory** | **High** | Client-side sequence increment and stock deduction are vulnerable to race conditions. | Move both into atomic PostgreSQL RPCs with `SELECT ... FOR UPDATE` locks and `CHECK` constraints. |
| 4 | **Public Form Abuse (`/recruitment`, `/contact`, `/login`)** | **High** | No rate limiting or spam protection on public endpoints. | Add rate limiting (IP/sliding window) on auth, contact, and public recruitment submission routes. |
| 5 | **File Upload Security** | **High** | Mock file picker reads metadata only; no server validation or private storage. | Use private Supabase Storage buckets, server-side MIME & size allowlists, randomized object keys, and short-lived signed URLs. |
| 6 | **Secrets Management** | **High** | No secrets in repo today; risk of misconfiguring `SUPABASE_SERVICE_ROLE_KEY` in Phase 4. | Never prefix service-role key with `NEXT_PUBLIC_`; restrict to server-only modules; document in `.env.example`. |
| 7 | **Audit Trail Integrity** | **Medium** | `configHistoryStore` is client-side `localStorage` and can be cleared by users. | Move to append-only PostgreSQL `audit_logs` table with `REVOKE UPDATE, DELETE` for all non-superuser roles. |
| 8 | **XSS & Input Validation** | **Medium** | Zod schemas exist on forms, but server-side validation is not yet active; Knowledge Base renders plain text (`whitespace-pre-line`, safe from raw HTML XSS). | Re-validate all inputs with the same Zod schemas inside Server Actions; never use `dangerouslySetInnerHTML` without strict sanitization. |
| 9 | **CSRF & Security Headers** | **Medium** | Next.js Server Actions have built-in Origin checks; CSP headers not yet configured. | Add `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `X-Frame-Options: DENY` in `next.config.ts`. |
| 10 | **Backup & Recovery** | **Low** | No database exists yet. | Enable automated daily Supabase backups + document point-in-time recovery test procedure in Phase 6. |

---

## 2. Production Readiness Checklist (Pre-Launch Gate)

- [ ] All 34 tables have RLS enabled and tested with per-role JWTs.
- [ ] Zero `localStorage` mock stores or simulated role switchers in production code.
- [ ] Zero `.example` emails or `"Sample:"` records in production database.
- [ ] Rate limiting active on `/login`, `/recruitment`, and `/contact`.
- [ ] Security headers and private storage signed URLs verified.
