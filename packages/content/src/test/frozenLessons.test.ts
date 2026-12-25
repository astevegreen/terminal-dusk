// The frozen lessons (frozenLessons.ts) are well formed and name only the frozen deck's Era 1 cards: the real lesson
// schema reads them here, with the frozen deck's Era 1 in the shipped one's place (#1106).
import { describe, expect, it, vi } from "vitest";
import { lessonSchema } from "../../schema/tutorial.ts";
import { FROZEN_LESSONS } from "./frozenLessons.ts";

// Read from the JSON, never from frozenDeck.ts: that file imports era1.ts, which imports era1Files.ts, so the swap
// would loop.
vi.mock("../era1Files.ts", async () => {
  const { cardSchema } = await import("../../schema/card.ts");
  const { default: raw } = await import("./frozenDeck.json", { with: { type: "json" } });
  return { ERA_1_CARDS: raw.cards.filter((c) => c.era === "era-1").map((c) => cardSchema.parse(c)) };
});

describe("the frozen lessons", () => {
  it("pass the lesson schema on the frozen deck, and are stored as it reads them (defaults filled in)", () => {
    expect(FROZEN_LESSONS).toHaveLength(2);
    for (const lesson of FROZEN_LESSONS) expect(lessonSchema.parse(lesson)).toStrictEqual(lesson);
  });

  it("are checked against the frozen deck, not the shipped one", () => {
    const [first] = FROZEN_LESSONS;
    // e1-sae-014 is in the shipped Era 1 only.
    const result = lessonSchema.safeParse({ ...first!, deckTop: [...first!.deckTop, "e1-sae-014"] });
    expect(result.success).toBe(false);
    expect(result.error!.issues.map((issue) => issue.message)).toEqual(["Only Era 1 cards can be named in a lesson."]);
  });
});
