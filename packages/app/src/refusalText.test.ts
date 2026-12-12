// The refusal line's plain words (#785's refused-action screenshot). The table is complete by type; here, that no
// code reads as its raw name and that the line keeps the "Refused:" start the end-to-end tests wait for.
import { describe, expect, it } from "vitest";
import { FAILURE_TEXT, REFUSAL_TEXT, aiRefusalLine, refusalLine, startFailureLine } from "./refusalText.ts";

describe("refusal words", () => {
  it("gives every code a sentence that is not the code itself", () => {
    for (const [code, words] of Object.entries(REFUSAL_TEXT)) {
      expect(words, code).toMatch(/^[A-Z].*\.$/);
      expect(words, code).not.toContain(code);
    }
  });
  it("says an illegal answer in words", () => {
    expect(refusalLine("illegalAnswer")).toBe("Refused: That is not a legal answer.");
  });
  it("shows a code it has no words for as given, so nothing is hidden", () => {
    expect(refusalLine("something_new")).toBe("Refused: something_new");
    expect(refusalLine("toString")).toBe("Refused: toString");
  });
  it("says a server, connection or lesson failure in a sentence, never as a refused move (#1156)", () => {
    for (const [code, words] of Object.entries(FAILURE_TEXT)) {
      expect(words, code).toMatch(/^[A-Z].*\.$/);
      expect(words, code).not.toContain(code);
      expect(refusalLine(code), code).toBe(words);
      expect(aiRefusalLine(code), code).toBe(words);
    }
    expect(refusalLine("networkError")).toBe("Could not reach the server. Check your connection and try again.");
  });
  it("says why the AI or a start failed in words", () => {
    expect(aiRefusalLine("noAnswer")).toBe("AI refused: it could not choose a move.");
    expect(aiRefusalLine("illegalAnswer")).toBe("AI refused: That is not a legal answer.");
    expect(startFailureLine("unknownDecision")).toBe(
      "Could not start the game: That is not a question the game is asking.",
    );
    expect(startFailureLine(null)).toBe("Could not start the game.");
  });
});
