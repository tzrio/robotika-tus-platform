"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, History, Plus, Save, Server } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/dashboard/panels";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionRestricted } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { letterCategories } from "@/data/mock/admin-seed";
import { recruitmentConfigStore } from "@/data/mock/admin-stores";
import { configHistoryStore, orgSettingsStore, periodsStore } from "@/data/mock/phase3-stores";
import { divisionsStore } from "@/data/mock/rms-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { formatDateTime, makeId } from "@/lib/utils";
import type { ManagementPeriod } from "@/types";

export function SettingsView() {
  const { role, persona } = useMockSession();
  const [settings, setSettings] = orgSettingsStore.useStore();
  const [periods, setPeriods] = periodsStore.useStore();
  const [divisions] = divisionsStore.useStore();
  const [recConfig, setRecConfig] = recruitmentConfigStore.useStore();
  const [history, setHistory] = configHistoryStore.useStore();

  const [newPeriodName, setNewPeriodName] = React.useState("");
  const [newPeriodStart, setNewPeriodStart] = React.useState("2028-01-01");
  const [newPeriodEnd, setNewPeriodEnd] = React.useState("2028-12-31");

  if (!can(role, "settings.read")) {
    return (
      <>
        <PageHeader title="Settings" />
        <PermissionRestricted description="Settings are restricted to Super Admin. Switch to Super Admin in the simulated role menu to preview." />
      </>
    );
  }

  function logChange(section: string, summary: string, before: string, after: string) {
    setHistory((prev) => [
      { id: makeId("cfg"), section, actor: persona.name, changedAt: new Date().toISOString(), summary, before, after },
      ...prev,
    ]);
  }

  function saveOrgSettings(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const nextName = String(fd.get("organizationName") ?? settings.organizationName).trim();
    const nextEmail = String(fd.get("contactEmail") ?? settings.contactEmail).trim();
    const nextDesc = String(fd.get("description") ?? settings.description).trim();
    logChange("Organization", "Updated organization profile", settings.organizationName, nextName);
    setSettings((prev) => ({ ...prev, organizationName: nextName, contactEmail: nextEmail, description: nextDesc }));
    toast.success("Organization settings saved");
  }

  function addPeriod(e: React.FormEvent) {
    e.preventDefault();
    if (newPeriodName.trim().length < 4) {
      toast.error("Enter a period name (e.g. 2028)");
      return;
    }
    const created: ManagementPeriod = {
      id: `p-${newPeriodName.trim()}`,
      name: newPeriodName.trim(),
      status: "planned",
      startsOn: newPeriodStart,
      endsOn: newPeriodEnd,
    };
    setPeriods((prev) => [created, ...prev]);
    logChange("Periods", `Added period ${created.name}`, "—", created.name);
    setNewPeriodName("");
    toast.success(`Period ${created.name} added`);
  }

  function activatePeriod(targetId: string) {
    // Enforce single active period at a time; archive previous active period without deleting data.
    const prevActive = periods.find((p) => p.status === "active")?.name ?? "none";
    const nextActive = periods.find((p) => p.id === targetId)?.name ?? targetId;
    setPeriods((prev) =>
      prev.map((p) => {
        if (p.id === targetId) return { ...p, status: "active" };
        if (p.status === "active") return { ...p, status: "archived" };
        return p;
      }),
    );
    logChange("Periods", "Changed active management period", prevActive, nextActive);
    toast.success(`Period ${nextActive} is now active (previous period archived)`);
  }

  function saveLetterSettings(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const nextFmt = String(fd.get("letterNumberFormat") ?? settings.letterNumberFormat).trim();
    const nextSigner = String(fd.get("letterSignerTitle") ?? settings.letterSignerTitle).trim();
    logChange("Letters", "Updated letter numbering format", settings.letterNumberFormat, nextFmt);
    setSettings((prev) => ({ ...prev, letterNumberFormat: nextFmt, letterSignerTitle: nextSigner }));
    toast.success("Letter settings saved");
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="System · Configuration"
        title="Settings"
        description="Organization profile, management periods, divisions, recruitment rules, letter numbering and system info."
      />

      <Tabs defaultValue="org">
        <TabsList>
          <TabsTrigger value="org">Organization</TabsTrigger>
          <TabsTrigger value="periods">Periods ({periods.length})</TabsTrigger>
          <TabsTrigger value="modules">Divisions & Recruitment</TabsTrigger>
          <TabsTrigger value="letters">Letters & Finance</TabsTrigger>
          <TabsTrigger value="system">System & History</TabsTrigger>
        </TabsList>

        <TabsContent value="org">
          <Panel title="Organization settings">
            <form onSubmit={saveOrgSettings} className="max-w-xl space-y-4">
              <Field label="Organization name" htmlFor="set-org">
                <Input id="set-org" name="organizationName" defaultValue={settings.organizationName} />
              </Field>
              <Field label="Institution" htmlFor="set-inst">
                <Input id="set-inst" defaultValue={settings.institution} disabled />
              </Field>
              <Field label="Official contact email (placeholder)" htmlFor="set-email">
                <Input id="set-email" name="contactEmail" defaultValue={settings.contactEmail} />
              </Field>
              <Field label="Description" htmlFor="set-desc">
                <Textarea id="set-desc" name="description" defaultValue={settings.description} />
              </Field>
              <Button type="submit" size="sm">
                <Save /> Save organization settings
              </Button>
            </form>
          </Panel>
        </TabsContent>

        <TabsContent value="periods" className="space-y-4">
          <Panel title="Add management period" description="Only one period can be active at a time. Historical periods are archived, never deleted.">
            <form onSubmit={addPeriod} className="grid gap-3 sm:grid-cols-[1fr_150px_150px_auto]">
              <Input placeholder="Period name (e.g. 2028)" value={newPeriodName} onChange={(e) => setNewPeriodName(e.target.value)} />
              <Input type="date" value={newPeriodStart} onChange={(e) => setNewPeriodStart(e.target.value)} />
              <Input type="date" value={newPeriodEnd} onChange={(e) => setNewPeriodEnd(e.target.value)} />
              <Button type="submit" size="sm">
                <Plus /> Add period
              </Button>
            </form>
          </Panel>

          <Panel title="Management periods" flush>
            <ul className="divide-y divide-line">
              {periods.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13px]">
                  <div>
                    <p className="font-bold">Period {p.name}</p>
                    <p className="tabular text-xs text-muted">
                      {p.startsOn} → {p.endsOn}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={p.status} />
                    {p.status !== "active" && (
                      <Button size="sm" variant="outline" onClick={() => activatePeriod(p.id)}>
                        <CheckCircle2 /> Set active
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        </TabsContent>

        <TabsContent value="modules" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Division settings" description="Managed from Division Management (single source of truth)." flush>
              <ul className="divide-y divide-line">
                {divisions.map((d) => (
                  <li key={d.id} className="flex items-center justify-between px-4 py-2.5 text-[13px]">
                    <span>
                      <span className="font-mono text-xs text-signal-600">{d.code}</span> · <strong>{d.name}</strong>
                    </span>
                    <Badge tone="ok">Active</Badge>
                  </li>
                ))}
              </ul>
              <div className="border-t border-line p-4">
                <Button asChild variant="outline" size="sm">
                  <Link href="/portal/divisions">Open Division Management</Link>
                </Button>
              </div>
            </Panel>

            <Panel title="Recruitment settings" description="Interview is fixed at 20% (4 questions × 1–5). Bonus: 15 pts/activity.">
              <div className="space-y-3 text-[13px]">
                <Field label="Public registration status" htmlFor="rec-st">
                  <Select
                    id="rec-st"
                    value={settings.recruitmentStatus}
                    onChange={(e) => {
                      const val = e.target.value as typeof settings.recruitmentStatus;
                      logChange("Recruitment", "Updated registration status", settings.recruitmentStatus, val);
                      setSettings((prev) => ({ ...prev, recruitmentStatus: val }));
                      toast.success("Recruitment status updated");
                    }}
                  >
                    <option value="announced_not_open">Announced (Not Yet Open)</option>
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                  </Select>
                </Field>
                <p className="text-xs text-muted">
                  Interview weight: <strong>{recConfig.interviewWeight}%</strong> · Bonus per qualifying activity:{" "}
                  <strong>+{recConfig.bonusPointsPerActivity} pts</strong>
                </p>
                <Button asChild variant="outline" size="sm">
                  <Link href="/portal/recruitment">Configure weights & division passing grades</Link>
                </Button>
                <button
                  type="button"
                  className="hidden"
                  onClick={() => setRecConfig((prev) => prev)}
                />
              </div>
            </Panel>
          </div>
        </TabsContent>

        <TabsContent value="letters" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Letter numbering settings" description="Sequences reset annually per category; issued numbers are never reused.">
              <form onSubmit={saveLetterSettings} className="space-y-4">
                <Field label="Numbering format pattern" htmlFor="lt-fmt" hint="Tokens: {seq}, {code}, {num}, {year}">
                  <Input id="lt-fmt" name="letterNumberFormat" defaultValue={settings.letterNumberFormat} className="font-mono text-xs" />
                </Field>
                <Field label="Default signer title" htmlFor="lt-sig">
                  <Input id="lt-sig" name="letterSignerTitle" defaultValue={settings.letterSignerTitle} />
                </Field>
                <div className="flex flex-wrap gap-1.5">
                  {letterCategories.map((c) => (
                    <Badge key={c.code} tone="neutral">
                      {c.code}/{c.numericCode}
                    </Badge>
                  ))}
                </div>
                <Alert tone="warn" title="Multi-user concurrency note">
                  Atomic sequence locking requires a PostgreSQL transaction (Phase 4).
                </Alert>
                <Button type="submit" size="sm">
                  <Save /> Save letter settings
                </Button>
              </form>
            </Panel>

            <Panel title="Finance settings">
              <dl className="space-y-3 text-[13px]">
                <div className="flex justify-between">
                  <dt className="text-muted">Currency</dt>
                  <dd className="font-mono font-bold">{settings.currency} (Indonesian Rupiah)</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Balance calculation rule</dt>
                  <dd className="font-semibold">Approved transactions only</dd>
                </div>
              </dl>
              <Button asChild variant="outline" size="sm" className="mt-4">
                <Link href="/portal/finance">Open Financial Management</Link>
              </Button>
            </Panel>
          </div>
        </TabsContent>

        <TabsContent value="system" className="space-y-4">
          <Panel title="System information">
            <dl className="grid gap-3 text-[13px] sm:grid-cols-2">
              <div className="flex items-center gap-2 rounded-md border border-line bg-canvas p-3">
                <Server className="size-4 text-signal-600" />
                <div>
                  <dt className="label-mono text-muted">Storage mode</dt>
                  <dd className="font-bold">Mock / Browser localStorage (Phase 3)</dd>
                </div>
              </div>
              <div className="rounded-md border border-line bg-canvas p-3">
                <dt className="label-mono text-muted">Backend & Auth</dt>
                <dd className="font-bold">Not connected (Scheduled for Phase 4)</dd>
              </div>
            </dl>
          </Panel>

          <Panel title="Local configuration history" description="Client-side change log (not a server-verified audit trail)." flush>
            {history.length === 0 ? (
              <p className="p-4 text-xs text-muted">No configuration changes recorded in this session yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {history.map((h) => (
                  <li key={h.id} className="px-4 py-3 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-ink">
                      <History className="size-3.5 text-signal-600" />
                      [{h.section}] {h.summary}
                    </div>
                    <p className="mt-0.5 text-muted">
                      {h.actor} · {formatDateTime(h.changedAt)} · <span className="font-mono">{h.before}</span> →{" "}
                      <span className="font-mono">{h.after}</span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </TabsContent>
      </Tabs>
    </div>
  );
}
