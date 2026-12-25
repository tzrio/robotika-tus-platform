import type { Metadata } from "next";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { PublicPageHero } from "@/features/public/components/page-stub";
import { RecruitmentRegistrationForm } from "@/features/public/components/recruitment-registration-form";
import { Section } from "@/features/public/components/section";
import {
  fetchPublicDivisions,
  fetchPublicRecruitmentBatches,
} from "@/lib/supabase/repositories/public-cms";

export const metadata: Metadata = { title: "Recruitment" };
export const dynamic = "force-dynamic";

export default async function RecruitmentPage() {
  const [batchesRes, divisionsRes] = await Promise.all([
    fetchPublicRecruitmentBatches(),
    fetchPublicDivisions(),
  ]);

  const batches = batchesRes.status === "ok" ? batchesRes.data : [];
  const divisions = divisionsRes.status === "ok" ? divisionsRes.data : [];
  const openBatch = batches.find((b) => b.status === "open" && b.opens_at && b.closes_at) ?? null;

  return (
    <>
      <PublicPageHero
        eyebrow="Open Recruitment"
        title="Join Robotika TUS"
        description="Registration availability is governed by the official PostgreSQL recruitment schedule."
      />

      <Section
        eyebrow="Schedule"
        title="Recruitment Batches"
        description="Final registration eligibility is validated server-side against PostgreSQL now()."
      >
        {batchesRes.status === "error" ? (
          <Alert tone="error" title="Unable to load recruitment schedule">
            {batchesRes.message}
          </Alert>
        ) : batches.length === 0 ? (
          <Alert tone="info" title="No active recruitment batch">
            Recruitment is currently closed. Official schedules will be announced here.
          </Alert>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {batches.map((b) => (
              <div key={b.id} className="rounded-lg border border-line bg-surface p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-base font-extrabold text-ink">{b.name}</p>
                  <Badge tone={b.status === "open" && b.opens_at && b.closes_at ? "ok" : "neutral"}>{b.status}</Badge>
                </div>
                <p className="mt-2 font-mono text-xs text-muted">
                  {b.opens_at && b.closes_at
                    ? `${new Date(b.opens_at).toLocaleString("id-ID")} → ${new Date(b.closes_at).toLocaleString("id-ID")}`
                    : "Schedule not yet configured (registration closed)"}
                </p>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section
        eyebrow="Application"
        title="Registration Form"
        description="Submit your application to the active recruitment batch."
      >
        {openBatch ? (
          <RecruitmentRegistrationForm
            batchName={openBatch.name}
            divisions={divisions.map((d) => ({
              id: d.id,
              slug: d.slug,
              code: d.code,
              name: d.name,
              tagline: d.tagline,
              description: d.description,
              responsibilities: d.responsibilities ?? [],
              expertise: d.expertise ?? [],
              memberCount: 0,
              activeProjects: 0,
              coordinator: "",
              sortOrder: d.sort_order,
              status: "active",
            }))}
          />
        ) : (
          <Alert tone="info" title="Registration currently closed">
            There is no scheduled open recruitment batch at this time.
          </Alert>
        )}
      </Section>
    </>
  );
}
