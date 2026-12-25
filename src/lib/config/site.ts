/**
 * Site-wide public configuration.
 * Contact values are PLACEHOLDERS on the reserved `.example` domain until the
 * organization supplies official details (Phase 2 content task).
 */
export const siteConfig = {
  name: "Robotika TUS",
  institution: "Telkom University Surabaya",
  period: "2027",
  contact: {
    email: "contact@robotika-tus.example",
    address: "Telkom University Surabaya, Surabaya, East Java, Indonesia",
  },
  nav: [
    { label: "About", href: "/about" },
    { label: "Divisions", href: "/divisions" },
    { label: "Activities", href: "/activities" },
    { label: "Achievements", href: "/achievements" },
    { label: "News", href: "/news" },
    { label: "Recruitment", href: "/recruitment" },
    { label: "Contact", href: "/contact" },
  ],
} as const;
