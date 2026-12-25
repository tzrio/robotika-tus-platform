import type { AttendanceRecord, AttendanceStatus } from "@/types";

/**
 * Attendance rate: Present, Late, and Online (Exception) count as attended.
 * Excused and Absent do not. Returns null if there are no records.
 */
export function computeAttendanceRate(records: AttendanceRecord[]): number | null {
  if (records.length === 0) return null;
  const attended = records.filter(
    (r) => r.status === "present" || r.status === "late" || r.status === "online_exception",
  ).length;
  return Math.round((attended / records.length) * 100);
}

export function upsertAttendanceRecord(
  records: AttendanceRecord[],
  eventId: string,
  memberId: string,
  status: AttendanceStatus,
  recordedBy: string,
  note?: string,
): AttendanceRecord[] {
  const existing = records.find((r) => r.eventId === eventId && r.memberId === memberId);
  const checkedInAt =
    status === "present" || status === "late" || status === "online_exception" ? new Date().toISOString() : undefined;

  if (existing) {
    return records.map((r) =>
      r.id === existing.id ? { ...r, status, note: note ?? r.note, checkedInAt: r.checkedInAt ?? checkedInAt, recordedBy } : r,
    );
  }
  return [
    ...records,
    {
      id: `att-${Date.now()}-${memberId}`,
      eventId,
      memberId,
      status,
      checkedInAt,
      note,
      recordedBy,
    },
  ];
}
