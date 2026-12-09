// The log's groups (#892, #891): a run of one side's lines under its name, and a card played starting a group of its own,
// headed by its side and the card's name.
import type { GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { eraText } from "../displayText.ts";
import { logEntry } from "../eventPresentation.ts";
import type { LogLine } from "../eventPresentation.ts";
import { groupHeads } from "./gameLog.tsx";

const names = {
  card: (id: string): string => (id === "s3" ? "Pipeline Deal" : "Open Markets"),
  era: eraText,
  country: (id: string): string => id,
  region: (id: string): string => id,
};
const line = (event: GameEvent): LogLine => logEntry(event, names);
const played = (side: "lio" | "sae", card: string): GameEvent => ({
  kind: "cardPlayed",
  visibility: "public",
  side,
  card,
  as: "points",
});
const spent = (side: "lio" | "sae"): GameEvent => ({ kind: "pointsSpent", visibility: "public", side, amount: 2 });

describe("the log's groups", () => {
  it("heads a card's play with its side and the card's name, and its move's lines join it", () => {
    const heads = groupHeads([line(played("sae", "s3")), line(spent("sae")), "A plain line."]);
    expect(heads).toEqual([{ side: "sae", text: "SAE: Pipeline Deal" }, null, null]);
  });

  it("starts a new group at a card played by the same side, as for a second play in one turn", () => {
    const heads = groupHeads([line(played("sae", "s3")), line(spent("sae")), line(played("sae", "l2"))]);
    expect(heads.map((head) => head?.text ?? null)).toEqual(["SAE: Pipeline Deal", null, "SAE: Open Markets"]);
  });

  it("still heads a run with no card played by the side's name alone", () => {
    const heads = groupHeads([line(spent("lio")), line(spent("lio")), line(spent("sae"))]);
    expect(heads).toEqual([{ side: "lio", text: "LIO" }, null, { side: "sae", text: "SAE" }]);
  });
});
