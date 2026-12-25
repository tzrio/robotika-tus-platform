import { describe, expect, it } from "vitest";
import { computeAttendanceRate, upsertAttendanceRecord } from "./service";
import type { AttendanceRecord } from "@/types";

describe("attendance service", () => {
  it("computes rate counting present, late and online_exception as attended", () => {
    const records: AttendanceRecord[] = [
      { id: "1", eventId: "e1", memberId: "m1", status: "present", recordedBy: "Sec" },
      { id: "2", eventId: "e1", memberId: "m2", status: "late", recordedBy: "Sec" },
      { id: "3", eventId: "e1", memberId: "m3", status: "online_exception", recordedBy: "Sec" },
      { id: "4", eventId: "e1", memberId: "m4", status: "absent", recordedBy: "Sec" },
    ];
    expect(computeAttendanceRate(records)).toBe(75);
    expect(computeAttendanceRate([])).toBeNull();
  });

  it("upserts attendance without duplicating event+member pairs", () => {
    const first = upsertAttendanceRecord([], "e1", "m1", "present", "Sec");
    expect(first).toHaveLength(1);
    const second = upsertAttendanceRecord(first, "e1", "m1", "late", "Sec", "Traffic");
    expect(second).toHaveLength(1);
    expect(second[0].status).toBe("late");
    expect(second[0].note).toBe("Traffic");
  });
});
