import type { Metadata } from "next";
import { Globe, Mail, MapPin } from "lucide-react";
import { Alert } from "@/components/ui/feedback";
import { ContactForm } from "@/features/public/components/contact-form";
import { PublicPageHero } from "@/features/public/components/page-stub";
import { siteConfig } from "@/lib/config/site";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <>
      <PublicPageHero
        eyebrow="Contact"
        title="Contact and collaboration"
        description="Reach out for campus collaborations, sponsorships, media inquiries, or general questions."
      />
      <section className="mx-auto max-w-300 space-y-6 px-4 py-12 sm:px-6">
        <Alert tone="info" title="Placeholder contact channels">
          Official email addresses, phone numbers, and social media handles are not invented here and will be updated once confirmed by Robotika TUS.
        </Alert>

        <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
          <div className="space-y-4">
            <div className="flex gap-3 rounded-lg border border-line bg-surface p-5">
              <Mail className="mt-0.5 size-5 shrink-0 text-signal-600" />
              <div>
                <p className="label-mono text-muted">Official Email (Placeholder)</p>
                <a href={`mailto:${siteConfig.contact.email}`} className="mt-1 block text-sm font-bold hover:text-signal-600">
                  {siteConfig.contact.email}
                </a>
              </div>
            </div>

            <div className="flex gap-3 rounded-lg border border-line bg-surface p-5">
              <MapPin className="mt-0.5 size-5 shrink-0 text-signal-600" />
              <div>
                <p className="label-mono text-muted">Campus Location</p>
                <p className="mt-1 text-sm font-bold">{siteConfig.institution}</p>
                <p className="text-xs text-muted">{siteConfig.contact.address}</p>
              </div>
            </div>

            <div className="flex gap-3 rounded-lg border border-line bg-surface p-5">
              <Globe className="mt-0.5 size-5 shrink-0 text-signal-600" />
              <div>
                <p className="label-mono text-muted">Social Media</p>
                <p className="mt-1 text-xs text-muted">
                  Official Instagram, LinkedIn, GitHub, and YouTube links will be published here once confirmed.
                </p>
              </div>
            </div>
          </div>

          <ContactForm />
        </div>
      </section>
    </>
  );
}
