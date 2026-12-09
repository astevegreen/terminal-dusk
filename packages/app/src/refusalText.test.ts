// The refusal line's plain words (#785's refused-action screenshot). The table is complete by type; here, that no
// code reads as its raw name and that the line keeps the "Refused:" start the end-to-end tests wait for.
import { describe, expect, it } from "vitest";
import { REFUSAL_TEXT, refusalLine } from "./refusalText.ts";

describe("refusal words", () => {
  it("gives every code a sentence that is not the code itself", () => {
    for (const [code, words] of Object.entries(REFUSAL_TEXT)) {
      expect(words, code).toMatch(/^[A-Z].*\.$/);
      expect(words, code).not.toContain(code);
    }
  });
  it("says an illegal answer in words", () => {
    expect(refusalLine("illegalAnswer")).toBe("Refused: That is not one of the answers the game allows.");
  });
  it("shows a code it has no words for as given, so nothing is hidden", () => {
    expect(refusalLine("something_new")).toBe("Refused: something_new");
    expect(refusalLine("toString")).toBe("Refused: toString");
  });
});
