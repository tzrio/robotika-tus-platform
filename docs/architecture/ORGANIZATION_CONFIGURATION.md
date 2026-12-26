# Organization Configuration — Robotika TUS

## 1. Official Organizational Positions (English Standard)
1. **Chairperson** (`CHAIR`)
2. **Vice Chairperson** (`VICE_CHAIR`)
3. **Secretary I** (`SEC_1`)
4. **Secretary II** (`SEC_2`)
5. **Treasurer I** (`TREAS_1`)
6. **Treasurer II** (`TREAS_2`)
7. **Communications & Information Manager** (`MGR_KOMINFO`)
8. **Software Manager** (`MGR_SW`)
9. **Electrical Manager** (`MGR_EL`)
10. **Mechanical Manager** (`MGR_ME`)
11. **Division Members** (assigned to Software, Electrical, Mechanical, or Communications & Information)

## 2. Hierarchy & Multi-Period Support
- Top level: Chairperson → Vice Chairperson
- Core officers: Secretary I, Secretary II, Treasurer I, Treasurer II
- Division managers (`koordinator_divisi`): Communications & Information Manager, Software Manager, Electrical Manager, Mechanical Manager
- Members: assigned via `member_periods` and `position_assignments` scoped to `organization_periods` (preserving full historical records without hardcoding officeholders).

## 3. Dynamic Settings (`public.organization_settings`)
Managed via `/portal/settings` (`settings.update` required, audited by `trg_audit_organization_settings`):
- `organization_code`: `"RBK-TUS"`
- `timezone`: `"Asia/Jakarta"`
- `letter_number_format`: `"{code}.{seq}/RBK-TUS/{month}/{year}"`
- `letter_approver_position_codes`: `["CHAIR", "VICE_CHAIR"]`
- `document_upload_config`: `{"allowedFormats":["jpg","jpeg","png","pdf","ppt"],"maxSizeMb":100,"pptxAllowed":false}`
