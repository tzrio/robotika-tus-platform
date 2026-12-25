# Project Overview — Robotika TUS Platform

**Organization:** Robotika TUS, Telkom University Surabaya
**Current management period:** 2027
**Status:** Phase 0 (discovery) complete · Phase 1 (design system + first screens) in progress

## 1. Purpose

One integrated application with two environments sharing one codebase and one data model:

| Environment                          | Audience                                   | Routes                                                                                           |
| ------------------------------------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| **Public Website**                   | Visitors, prospective applicants, partners | `/`, `/about`, `/divisions`, `/activities`, `/achievements`, `/news`, `/recruitment`, `/contact` |
| **Robotika Management System (RMS)** | Management, members, applicants            | `/portal/**` (auth under `/login`)                                                               |

The public site communicates identity, activities, achievements, news and recruitment.
The RMS runs the organization: members, divisions, events, attendance, tasks, documents,
letters, finance, inventory, recruitment, robotics projects, knowledge base and reports.

## 2. Workspace discovery (Phase 0 findings)

- The provided workspace `/home/ros2class` is a **home directory**, not a project. It contains
  unrelated tooling (a stray `package.json` with `0g`/`9router`, ROS, Arduino, etc.).
  None of it was modified.
- No existing Robotika TUS project was found, so a new project was created in
  `/home/ros2class/robotika-tus-platform`.
- Environment: Node.js 20.20, npm 10.8, Git 2.34, Python 3.10. **No local PostgreSQL (`psql`) and no `pnpm`.**
- Free disk space is small (~3.9 GB). Dependencies are kept minimal for this reason.
- Git: the repository is initialised locally only. **No commits, remotes or pushes** are made
  without owner authorisation. Global Git identity is left untouched.

## 3. Guiding principles

1. **Real, not fake.** Every control navigates, mutates state, opens a dialog, or gives feedback.
2. **Mock is clearly mock.** The frontend stage runs on `src/data/mock/**` behind repository
   interfaces. Mock auth/roles are _UI simulation only_ and provide no security.
3. **Configurable organization.** Divisions, positions, letter categories and recruitment scoring
   are data, not code.
4. **Multi-period.** One database; period-scoped relations; history is never deleted.
5. **Backend-enforced authorization** (RLS + server checks). Frontend navigation filtering is UX only.
6. **Documentation reflects reality.** Planned features are labelled _Planned_.

## 4. Scope of this repository's current state

See [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md) for the live status of each phase.

## 5. Document map

| Document                                                     | Content                                       |
| ------------------------------------------------------------ | --------------------------------------------- |
| [ARCHITECTURE.md](./ARCHITECTURE.md)                         | Stack, layers, folder structure, data flow    |
| [INFORMATION_ARCHITECTURE.md](./INFORMATION_ARCHITECTURE.md) | Sitemaps, navigation, design system direction |
| [DATABASE_DESIGN.md](./DATABASE_DESIGN.md)                   | PostgreSQL schema plan                        |
| [RBAC_DESIGN.md](./RBAC_DESIGN.md)                           | Roles vs positions, permission model          |
| [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md)           | Phases, status, next steps                    |
| [TECHNICAL_DECISIONS.md](./TECHNICAL_DECISIONS.md)           | ADR-style decision log                        |
