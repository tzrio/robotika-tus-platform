# RBAC Permission Matrix — Phase 4H Approved Mappings

## 1. Approved Phase 4H Permissions (Migration `0017`)
| Permission | Approved Roles / Positions | Explicitly Excluded |
|---|---|---|
| `documents.read_restricted` | **Chairperson** (`ketua`), **Vice Chairperson** (`wakil_ketua`) | Secretary I/II, Treasurer I/II, Managers, Members, Applicants |
| `finance.approve` | **Chairperson** (`ketua`), **Vice Chairperson** (`wakil_ketua`), **Treasurer I & II** (`bendahara`) | Secretary, Managers, Members, Applicants |
| `recruitment.decide` | **Chairperson** (`ketua`), **Vice Chairperson** (`wakil_ketua`) | Secretary, Treasurer, Managers, Members, Applicants |

## 2. Role-to-Position Mapping
- **`koordinator_divisi`:** Communications & Information Manager, Software Manager, Electrical Manager, Mechanical Manager.
- **`pengurus`:** Chairperson, Vice Chairperson, Secretary I, Secretary II, Treasurer I, Treasurer II, Communications & Information Manager, Software Manager, Electrical Manager, Mechanical Manager.

## 3. Preserved Invariants
- Officer-to-`anggota` pairing (Migration `0015` Option B) remains mandatory on the same `user_id` and `period_id`.
- `super_admin` retains global access while Auth & `profiles.is_active = true`; last active `super_admin` cannot be revoked or deactivated.
- `applicant` remains strictly limited to its 4-key allowlist (`dashboard.read`, `divisions.read`, `events.read`, `recruitment.apply`).
- `settings.read` never substitutes for `documents.read_restricted`.
