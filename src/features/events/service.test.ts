import { describe, expect, it } from "vitest";
import { createEventFromForm, localInputToIso, sortEventsByDate } from "./service";
import { newEventSchema } from "./schemas";

describe("event service", () => {
  it("converts datetime-local to WIB ISO", () => {
    expect(localInputToIso("2027-01-10T15:00")).toBe("2027-01-10T15:00:00+07:00");
  });

  it("creates drafts and normalises organization-wide division", () => {
    const e = createEventFromForm({
      title: "  Kick-off  ",
      startsAt: "2027-01-10T15:00",
      location: " Lab ",
      division: "",
      pic: "Sekretaris",
    });
    expect(e.status).toBe("draft");
    expect(e.division).toBeNull();
    expect(e.title).toBe("Kick-off");
  });

  it("sorts events chronologically without mutating input", () => {
    const a = createEventFromForm({
      title: "A",
      startsAt: "2027-02-01T10:00",
      location: "X",
      division: "",
      pic: "PIC",
    });
    const b = createEventFromForm({
      title: "B",
      startsAt: "2027-01-01T10:00",
      location: "X",
      division: "",
      pic: "PIC",
    });
    const input = [a, b];
    expect(sortEventsByDate(input).map((e) => e.title)).toEqual(["B", "A"]);
    expect(input[0].title).toBe("A");
  });
});

describe("newEventSchema", () => {
  const valid = { title: "Workshop", startsAt: "2027-01-10T15:00", location: "Lab", division: "", pic: "Budi" };
  it("accepts valid input", () => {
    expect(newEventSchema.safeParse(valid).success).toBe(true);
  });
  it("rejects short title, missing date and missing PIC", () => {
    const r = newEventSchema.safeParse({ ...valid, title: "ab", startsAt: "", pic: "" });
    expect(r.success).toBe(false);
    if (!r.success) {
      const fields = r.error.issues.map((i) => i.path[0]);
      expect(fields).toEqual(expect.arrayContaining(["title", "startsAt", "pic"]));
    }
  });
});
