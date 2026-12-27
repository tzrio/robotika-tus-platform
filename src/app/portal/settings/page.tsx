import type { Metadata } from "next";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { checkServerPermission } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fetchOrganizationPeriods } from "@/lib/supabase/repositories/core-rms";
import { SettingEditorForm } from "./settings-cms-controls";
import { PeriodSetupControls } from "./period-setup-controls";

export const metadata: Metadata = { title: "Settings & Organization CMS" };

export default async function PortalSettingsPage() {
  const [canReadSettings, canUpdateSettings] = await Promise.all([
    checkServerPermission("settings.read"),
    checkServerPermission("settings.update"),
  ]);

  if (!canReadSettings) {
    return (
      <Alert tone="error" title="Access Restricted">
        {canUpdateSettings ? (
          <>
            Both <code>settings.read</code> and <code>settings.update</code> are required to safely view and edit
            organization settings without fallback values.
          </>
        ) : (
          <>
            You do not have permission (<code>settings.read</code>) to view organization settings.
          </>
        )}
      </Alert>
    );
  }

  const [periodsRes, settingsQuery] = await Promise.all([
    fetchOrganizationPeriods(),
    (async () => {
      const supabase = await createSupabaseServerClient();
      return supabase.from("organization_settings").select("key, value");
    })(),
  ]);

  if (settingsQuery.error) {
    return (
      <Alert tone="error" title="Failed to load settings">
        Unable to load organization configuration.
      </Alert>
    );
  }

  const settingsMap = new Map<string, unknown>();
  for (const row of settingsQuery.data ?? []) {
    settingsMap.set(row.key, row.value);
  }

  const periods = periodsRes.status === "ok" ? periodsRes.data : [];

  const strSetting = (key: string, fallback = "") => {
    const v = settingsMap.get(key);
    if (typeof v === "string") return v;
    if (Array.isArray(v)) return v.join(", ");
    if (v && typeof v === "object") return JSON.stringify(v);
    return fallback;
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="label-mono text-signal-600">RMS / Organization CMS</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold">Settings &amp; Configuration</h1>
        <p className="mt-1 text-sm text-muted">
          Dynamic organizational settings persisted in Supabase. Changes are validated server-side and recorded in <code>audit_logs</code>.
        </p>
      </div>

      {/* Section 1: Management Periods */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">Management Periods ({periods.length})</h2>
        {periods.length === 0 ? (
          <Alert tone="info" title="No management periods">
            No organization periods are currently configured.
          </Alert>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-line bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-canvas text-xs uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">Period</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Current</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {periods.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-semibold text-ink">{p.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-muted">
                      {p.starts_on} → {p.ends_on}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={p.status === "active" ? "ok" : "neutral"}>{p.status}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      {p.is_current ? <Badge tone="signal">Current</Badge> : <span className="text-xs text-muted">-</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {canUpdateSettings && <PeriodSetupControls periods={periods} />}
      </section>

      {/* Section 2: Editable Organization CMS Settings (settings.update only) */}
      {canUpdateSettings ? (
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold">Dynamic Organization, Letter &amp; Document Settings</h2>
          <div className="grid gap-4">
            <SettingEditorForm
              settingKey="organization_code"
              label="Organization Code"
              defaultValue={strSetting("organization_code", "RBK-TUS")}
              helperText="Official organization code used in letter numbering (e.g., RBK-TUS)."
            />
            <SettingEditorForm
              settingKey="letter_number_format"
              label="Letter Numbering Format"
              defaultValue={strSetting("letter_number_format", "{code}.{seq}/RBK-TUS/{month}/{year}")}
              helperText="Supported placeholders: {code}, {seq}, {month} (Roman I–XII), {year} (4-digit), {org}, {suffix}. Must include {seq} and {year}."
            />
            <SettingEditorForm
              settingKey="letter_approver_position_codes"
              label="Letter Approver Position Codes"
              defaultValue={strSetting("letter_approver_position_codes", "CHAIR, VICE_CHAIR")}
              helperText="Comma-separated org_positions.code values authorized to approve letters (Chairperson & Vice Chairperson)."
            />
            <SettingEditorForm
              settingKey="document_upload_config"
              label="Document Upload Policy (JSON)"
              defaultValue={strSetting(
                "document_upload_config",
                '{"allowedFormats":["jpg","jpeg","png","pdf","ppt"],"maxSizeMb":100,"pptxAllowed":false}'
              )}
              helperText="Controls allowed formats and maximum upload size (MB). Verify with leadership before enabling .pptx."
            />
            <SettingEditorForm
              settingKey="timezone"
              label="System Timezone"
              defaultValue={strSetting("timezone", "Asia/Jakarta")}
              helperText="Default organizational timezone for schedules and letter numbering."
            />
          </div>
        </section>
      ) : (
        <Alert tone="info" title="Read-Only Settings">
          Editing organization configuration requires the <code>settings.update</code> permission.
        </Alert>
      )}
    </div>
  );
}
