# Post-Deployment Smoke Test — Staging

Execute immediately after staging deployment and migration/seed application.

## 1. Public Website & Security Boundaries (Unauthenticated)
- [ ] `GET /`, `/about`, `/divisions`, `/activities`, `/news`, `/achievements`, `/recruitment`, `/contact` all return HTTP `200` (no `500`s, no stack traces).
- [ ] `GET /portal` redirects to `/login`.
- [ ] `POST /api/public/recruitment` rejects submission when no scheduled open batch exists (`opens_at <= now() < closes_at`).
- [ ] `POST /api/public/contact` rejects cross-origin spoofed `Origin` header (`403`) and honeypot-filled payloads.

## 2. Authentication & Session Lifecycle
- [ ] Invalid credentials on `/login` display sanitized error and do **not** leak credentials in URL query string.
- [ ] Valid `super_admin` login redirects to `/portal` and persists across browser reload.
- [ ] `POST /api/auth/logout` clears session cookies (`Cache-Control: no-store`) and subsequent `GET /portal` redirects to `/login`.

## 3. RMS Modules & Fail-Closed Guards
- [ ] All 16 RMS routes (`/portal` through `/portal/analytics`) render cleanly with `200` for `super_admin`.
- [ ] `/portal/documents?visibility=restricted` remains fail-closed without `documents.read_restricted` and never exposes `storage_path`.
- [ ] `/portal/letters` displays the configuration-pending warning banner and keeps approval/issuance disabled.
- [ ] `/portal/finance` and `/portal/recruitment` keep unapproved approval/decision actions disabled.
- [ ] `/portal/inventory` displays live items and loans; authorized borrow/return updates stock atomically and writes `audit_logs`.
