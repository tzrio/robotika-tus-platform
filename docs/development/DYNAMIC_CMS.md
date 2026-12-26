# Dynamic RMS Settings / CMS Guide

## 1. Architecture
- **Page:** `src/app/portal/settings/page.tsx` (Server Component)
- **Server Action:** `src/app/portal/settings/actions.ts` (`updateOrganizationSettingAction`)
- **UI Controls:** `src/app/portal/settings/settings-cms-controls.tsx` (`SettingEditorForm` with `useActionState` & `isPending` double-submission guard)
- **Database Audit:** `trg_audit_organization_settings` (Migration `0017`) atomically records every configuration change in `public.audit_logs` with `auth.uid()`.

## 2. Editable Configuration Keys (Server Allowlist)
1. `organization_code` (max 64 chars)
2. `letter_number_format` (must contain `{seq}` and `{year}`)
3. `letter_approver_position_codes` (comma-separated `org_positions.code` values)
4. `document_upload_config` (JSON: `allowedFormats`, `maxSizeMb` 1–500, `pptxAllowed`)
5. `timezone` (default `Asia/Jakarta`)

## 3. Security Controls
- Only users with `settings.update` can view edit forms or invoke `updateOrganizationSettingAction`.
- Security-critical RBAC mappings and `super_admin` rules cannot be bypassed via CMS forms.
- Changes persist in Supabase and take effect immediately via `revalidatePath` without rebuilding or redeploying Vercel.
