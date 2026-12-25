import { describe, expect, it } from "vitest";
import { buildCsv } from "./service";

describe("analytics csv export", () => {
  it("escapes commas and quotes cleanly", () => {
    const csv = buildCsv(["Division", "Note"], [["Software", 'Hello, "world"']]);
    expect(csv).toBe('Division,Note\nSoftware,"Hello, ""world"""');
  });
});
