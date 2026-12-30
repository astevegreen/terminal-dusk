// What the banner says of the marks on the glowing countries (markWords, promptChoices.tsx): it explains a mark that
// shows, never one that doesn't (playtest round 6).
import type { ChoiceNote } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { markWords } from "./promptChoices.tsx";

const note = (mark: string): ChoiceNote => ({ mark, says: mark, ...(mark.endsWith("!") ? { crisis: true } : {}) });
const said = (...marks: string[]): string => markWords("chooseAction", marks.map(note));

describe("the words for an intervention's marks", () => {
  it("explains 4+ only when a country is marked 4+", () => {
    expect(said("4+")).toBe(" 4+ needs a draw of 4 or more.");
    expect(said("no", "4+!")).toBe(" 4+ needs a draw of 4 or more; ! causes a crisis.");
  });
  it("takes the lowest mark that shows as its example when none is 4+", () => {
    expect(said("6+", "2+", "no")).toBe(" 2+ needs a draw of 2 or more.");
    expect(said("5+!")).toBe(" 5+ needs a draw of 5 or more; ! causes a crisis.");
  });
  it("says no draw number when any draw works or none does", () => {
    expect(said("1+", "no")).toBe("");
    expect(said("1+!")).toBe(" ! causes a crisis.");
    expect(said()).toBe("");
  });
});
