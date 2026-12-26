# Official Letter Numbering Specification — Robotika TUS

## 1. Standard Format
`01.001/RBK-TUS/V/2027` (`{code}.{seq}/RBK-TUS/{month}/{year}`)
- `{code}`: 2-digit category numeric code (`01`–`15`)
- `{seq}`: 3-digit zero-padded sequence, per category, reset annually (`Asia/Jakarta`)
- `RBK-TUS`: configurable `organization_code`
- `{month}`: Roman numeral (`I`–`XII`)
- `{year}`: 4-digit year

## 2. Official 15 Categories (`public.letter_categories`)
| Numeric Code | Code | Category |
|---|---|---|
| `01` | `SK` | Surat Keputusan |
| `02` | `SU` | Surat Undangan |
| `03` | `SPm` | Surat Permohonan |
| `04` | `SPb` | Surat Pemberitahuan |
| `05` | `SPp` | Surat Peminjaman |
| `06` | `SPn` | Surat Pernyataan |
| `07` | `SM` | Surat Mandat |
| `08` | `ST` | Surat Tugas |
| `09` | `SKet` | Surat Keterangan |
| `10` | `SR` | Surat Rekomendasi |
| `11` | `SB` | Surat Balasan |
| `12` | `SPPD` | Surat Perintah Perjalanan Dinas |
| `13` | `SRT` | Sertifikat |
| `14` | `PK` | Perjanjian Kerja |
| `15` | `SPeng` | Surat Pengantar |

## 3. Historical Reference Audit
- Historical numbers supplied by the organization (e.g., `09.002/RBK-TUS/AktifKeanggotaan/XI/2024`, `12.001/RBK-TUS/XII/24`, `13.056/RBK-TUS/I/2025`) are preserved verbatim and **never rewritten**.
- Categories `03`, `07`, `08`, `10`, `11`, `14` have no historical last-number reference supplied.
- `rpc_issue_letter(uuid)` checks `letter_categories.number_format` (for category-specific overrides such as `09` `AktifKeanggotaan` if configured) before falling back to `organization_settings['letter_number_format']`, locks the row `FOR UPDATE`, verifies no duplicate `issued_number` exists, and writes an atomic `audit_logs` entry.
