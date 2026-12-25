import { letterCategories } from "@/data/mock/admin-seed";
import type { LetterCategoryCode, LetterSequence, OrgLetter } from "@/types";

/**
 * Configurable letter number format.
 * Placeholder pattern until confirmed by Sekretaris (see ADR-008).
 * Supported tokens: {seq}, {code}, {num}, {year}
 */
export const DEFAULT_LETTER_FORMAT = "{seq}/{code}/{num}/ROBOTIKA-TUS/{year}";

export function formatLetterNumber(
  sequenceNo: number,
  categoryCode: LetterCategoryCode,
  year: number,
  pattern = DEFAULT_LETTER_FORMAT,
): string {
  const cat = letterCategories.find((c) => c.code === categoryCode);
  const num = cat?.numericCode ?? "00";
  return pattern
    .replace("{seq}", String(sequenceNo).padStart(3, "0"))
    .replace("{code}", categoryCode)
    .replace("{num}", num)
    .replace("{year}", String(year));
}

/**
 * Allocate the next sequence number for (year, categoryCode) without mutating inputs.
 * Designed to map 1:1 to an atomic `UPDATE letter_sequences SET last_number = last_number + 1 ... RETURNING`
 * inside a PostgreSQL transaction in Phase 4.
 * Numbers reset annually (new year = starts at 1) and are never reused.
 */
export function issueLetterNumber(
  letter: OrgLetter,
  sequences: LetterSequence[],
  year: number,
  pattern = DEFAULT_LETTER_FORMAT,
): { letter: OrgLetter; sequences: LetterSequence[] } {
  if (letter.issuedNumber) {
    return { letter, sequences };
  }
  const existing = sequences.find((s) => s.year === year && s.categoryCode === letter.categoryCode);
  const nextSeq = (existing?.lastNumber ?? 0) + 1;

  const updatedSequences = existing
    ? sequences.map((s) => (s.year === year && s.categoryCode === letter.categoryCode ? { ...s, lastNumber: nextSeq } : s))
    : [...sequences, { year, categoryCode: letter.categoryCode, lastNumber: nextSeq }];

  const issuedNumber = formatLetterNumber(nextSeq, letter.categoryCode, year, pattern);

  return {
    letter: {
      ...letter,
      status: "issued",
      issuedNumber,
      issuedYear: year,
      sequenceNo: nextSeq,
    },
    sequences: updatedSequences,
  };
}
