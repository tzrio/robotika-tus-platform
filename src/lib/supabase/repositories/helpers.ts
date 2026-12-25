export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

export function countUniqueById<T extends { id: string }>(
  rows: T[] | null | undefined,
  predicate?: (row: T) => boolean
): number {
  const seen = new Set<string>();
  for (const row of rows ?? []) {
    if (!predicate || predicate(row)) {
      seen.add(row.id);
    }
  }
  return seen.size;
}
