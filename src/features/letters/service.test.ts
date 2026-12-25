import { describe, expect, it } from "vitest";
import { issueLetterNumber } from "./service";
import { seedLetters, seedLetterSequences } from "@/data/mock/admin-seed";

describe("letter numbering service", () => {
  it("increments category sequence and resets annually", () => {
    const draft = seedLetters.find((l) => l.status === "draft")!;
    const res2027 = issueLetterNumber(draft, seedLetterSequences, 2027);
    expect(res2027.letter.issuedNumber).toBe("002/SPm/03/ROBOTIKA-TUS/2027");
    expect(res2027.letter.sequenceNo).toBe(2);

    // Annual reset in 2028 starts back at 001
    const res2028 = issueLetterNumber(draft, res2027.sequences, 2028);
    expect(res2028.letter.issuedNumber).toBe("001/SPm/03/ROBOTIKA-TUS/2028");
  });

  it("never re-issues an already issued letter", () => {
    const issued = seedLetters.find((l) => l.issuedNumber !== null)!;
    const res = issueLetterNumber(issued, seedLetterSequences, 2027);
    expect(res.letter.issuedNumber).toBe(issued.issuedNumber);
  });
});
