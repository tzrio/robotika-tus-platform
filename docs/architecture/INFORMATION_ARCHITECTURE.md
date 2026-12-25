# Information Architecture & Design Direction

## 1. Public website sitemap

```
/                      Home (hero, intro, featured activities & achievements, divisions, news, recruitment CTA, contact)
/about                 Profile, history, vision & mission, values, structure
/divisions             Division index
/divisions/[slug]      Intro, responsibilities, expertise, activities, projects, coordinator
/activities            Upcoming + past
/activities/[slug]     Event detail + documentation
/achievements          Competitions, awards, projects
/achievements/[slug]   Detail
/news                  Listing, categories, featured
/news/[slug]           Article
/recruitment           Info, requirements, divisions, stages, registration, FAQ
/contact               Contacts, social, collaboration, contact form
```

Public content (divisions, activities, news, achievements) comes from the same database as the
RMS (published records only), so there is no duplicated content store.

## 2. RMS sitemap (`/portal`)

| Group          | Routes                                                                         |
| -------------- | ------------------------------------------------------------------------------ |
| Overview       | `/portal` (role-based dashboard)                                               |
| Organization   | `/portal/members`, `/portal/divisions`, `/portal/structure`                    |
| Operations     | `/portal/events`, `/portal/attendance`, `/portal/tasks`                        |
| Administration | `/portal/documents`, `/portal/letters`, `/portal/finance`, `/portal/inventory` |
| Talent         | `/portal/recruitment`                                                          |
| Engineering    | `/portal/projects`, `/portal/knowledge`                                        |
| Insight        | `/portal/analytics`                                                            |
| System         | `/portal/settings`                                                             |

Auth: `/login`, `/forgot-password` (Phase 3 UI, Phase 4 real).

### Portal shell

- **Sidebar** (collapsible, grouped, active state, permission-filtered; drawer on mobile).
- **Header**: breadcrumbs, management-period selector, command/search, notifications, user menu.
- **Content**: page header (title, description, primary action) → filters → data → detail drawer/dialog.

### Role → landing dashboard

Ketua, Wakil Ketua, Sekretaris, Bendahara, Koordinator Divisi, Pengurus/Anggota, Applicant — each has a
dashboard composed from the same widget library with different widget sets (see RBAC_DESIGN.md).

## 3. Design system direction ("Industrial Engineering")

**Character:** engineering workshop / technical datasheet. Precise, dense, calm. Not a SaaS template.

### Color tokens

| Token          | Value (approx.)          | Use                                                                    |
| -------------- | ------------------------ | ---------------------------------------------------------------------- |
| `graphite-950` | `#101214`                | Dark surfaces, sidebar, hero                                           |
| `graphite-900` | `#16191c`                | Dark panels                                                            |
| `graphite-800` | `#1f2327`                | Dark borders/hover                                                     |
| `charcoal-600` | `#4a5158`                | Secondary text on light                                                |
| `neutral-300`  | `#c9cdd1`                | Borders on light                                                       |
| `offwhite`     | `#f5f5f3`                | App background                                                         |
| `white`        | `#ffffff`                | Cards/surfaces                                                         |
| `signal-600`   | `#c8281e`                | **Single restrained accent** (primary action, active marker, key data) |
| semantic       | green/amber/blue (muted) | Status only (success/warning/info) — never decorative                  |

### Typography

- **Manrope** — headings and display (weights 600–800), tight tracking.
- **Inter** — UI and body text (400–600); tabular numerals for data.
- **JetBrains Mono is _not_ added** — a system monospace stack is used for codes (letter numbers, item IDs) to avoid another font dependency.
- Scale: 12 / 13 / 14 (base for portal) / 16 (base for public) / 20 / 24 / 32 / 44. No oversized headings.

### Shape, spacing, grid

- Radius: **2–6px** (sharp-leaning). Cards use 1px borders, no heavy shadows.
- Spacing on a 4px grid; portal density "compact" (row height 40px), public "comfortable".
- Public: 12-col grid, max width 1200px. Portal: fluid with 1440px content cap on very large screens.
- Signature motif: technical details — corner crosshair marks, hairline grid / schematic-line backgrounds, small mono labels like `DIV-01 / SOFTWARE`, status "indicator" dots. Used sparingly and functionally.

### Components (Phase 1 deliverables)

Button, IconButton, Input, Textarea, Select, Checkbox, Switch, Label/FormField, Table (sortable, paginated,
responsive), Card, Badge/StatusBadge, Alert, Tabs, Modal/Dialog, Dropdown menu, Tooltip, Toast, Skeleton,
EmptyState, ErrorState, PermissionRestricted, PageHeader, StatCard, Breadcrumbs, Pagination.

### Interaction standards

- Tables: search, filters, sorting, pagination, row detail, action menu.
- Forms: visible labels, required markers, inline Zod errors, success toast, confirm dialog for destructive actions.
- Five data states everywhere: loading, empty, error, success, permission-restricted.
- Accessibility: visible focus ring, 4.5:1 contrast, keyboard-navigable menus/dialogs, reduced-motion respected.

### Responsive policy

- Desktop-first for admin tables; mobile-first for member-facing flows (dashboard, attendance, tasks, profile).
- Tables collapse to stacked "record cards" under `md`.
- Sidebar → off-canvas drawer under `lg`.
