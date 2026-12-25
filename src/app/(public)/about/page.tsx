import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/feedback";
import { PublicPageHero } from "@/features/public/components/page-stub";
import { Section } from "@/features/public/components/section";
import {
  fetchPublicDivisions,
  fetchPublicOrgPositions,
  fetchPublicOrganizationPeriods,
} from "@/lib/supabase/repositories/public-cms";

export const metadata: Metadata = { title: "About" };
export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const [divisionsRes, periodsRes, positionsRes] = await Promise.all([
    fetchPublicDivisions(),
    fetchPublicOrganizationPeriods(),
    fetchPublicOrgPositions(),
  ]);

  const currentPeriod = periodsRes.status === "ok" ? periodsRes.data[0] : null;
  const divisions = divisionsRes.status === "ok" ? divisionsRes.data : [];
  const positions = positionsRes.status === "ok" ? positionsRes.data : [];

  return (
    <>
      <PublicPageHero
        eyebrow="About Robotika TUS"
        title="UKM Robotika Telkom University Surabaya"
        description="Student robotics engineering organization focused on autonomous systems, embedded electronics, mechanical design, and technical collaboration."
      />

      <Section
        eyebrow="Active Period"
        title={currentPeriod ? currentPeriod.name : "Management Period"}
        description="Published organizational structure from the Robotika Management System."
      >
        {positionsRes.status === "error" ? (
          <Alert tone="error" title="Unable to load organizational structure">
            {positionsRes.message}
          </Alert>
        ) : positions.length === 0 ? (
          <Alert tone="info" title="Structure not yet published">
            Official leadership positions for the active management period will appear here once published.
          </Alert>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {positions.map((pos) => (
              <div key={pos.id} className="rounded-lg border border-line bg-surface p-4">
                <p className="label-mono text-signal-600">{pos.code}</p>
                <p className="mt-1 font-display text-base font-bold text-ink">{pos.title}</p>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section
        eyebrow="Divisions"
        title="Engineering & Support Units"
        description="Active divisions published from the RMS."
      >
        {divisions.length === 0 ? (
          <Alert tone="info" title="No divisions published yet">
            Division profiles will appear here once published.
          </Alert>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {divisions.map((d) => (
              <Link
                key={d.id}
                href={`/divisions/${d.slug}`}
                className="rounded-lg border border-line bg-surface p-5 hover:border-graphite-900"
              >
                <p className="label-mono text-signal-600">{d.code}</p>
                <h3 className="mt-1 font-display text-lg font-extrabold">{d.name}</h3>
                <p className="mt-2 text-xs text-muted">{d.description}</p>
              </Link>
            ))}
          </div>
        )}
      </Section>
    </>
  );
}
