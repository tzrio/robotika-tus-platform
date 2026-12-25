import { describe, expect, it } from "vitest";
import { createMemberFromForm, updateMemberFromForm } from "./service";
import { seedDivisions } from "@/data/mock/rms-seed";

describe("member service", () => {
  it("creates a member with separate organizational position and account role", () => {
    const m = createMemberFromForm(
      {
        fullName: "Andi Setiawan",
        nim: "1203260001",
        email: "andi@student.tus.example",
        phone: "0812-0000-0001",
        studyProgram: "Teknik Elektro",
        intakeYear: 2026,
        divisionId: "div-software",
        position: "Koordinator Software",
        accountRole: "anggota",
        status: "active",
      },
      seedDivisions,
      "p-2027",
      "2027",
    );
    expect(m.divisionName).toBe("Software");
    expect(m.position).toBe("Koordinator Software");
    expect(m.accountRole).toBe("anggota");
    expect(m.history).toHaveLength(1);
  });

  it("updates current period history without erasing prior periods", () => {
    const created = createMemberFromForm(
      {
        fullName: "Andi Setiawan",
        nim: "1203260001",
        email: "andi@student.tus.example",
        phone: "0812-0000-0001",
        studyProgram: "Teknik Elektro",
        intakeYear: 2026,
        divisionId: "div-software",
        position: "Anggota",
        accountRole: "anggota",
        status: "active",
      },
      seedDivisions,
      "p-2026",
      "2026",
    );
    const updated = updateMemberFromForm(
      created,
      {
        fullName: created.fullName,
        nim: created.nim,
        email: created.email,
        phone: created.phone,
        studyProgram: created.studyProgram,
        intakeYear: created.intakeYear,
        divisionId: "div-electrical",
        position: "Koordinator Electrical",
        accountRole: "koordinator_divisi",
        status: "active",
      },
      seedDivisions,
      "p-2027",
      "2027",
    );
    expect(updated.history).toHaveLength(2);
    expect(updated.divisionName).toBe("Electrical");
  });
});
