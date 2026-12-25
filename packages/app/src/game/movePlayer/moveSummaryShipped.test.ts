// moveSummaryGame.test.ts plays the frozen deck (#1106); this file holds its attribution rule over the shipped cards,
// whatever a card change makes of the games: no seed here is picked for what happens in it.
import { describe, expect, it } from "vitest";
import { misattributed, wholeGame } from "./test/recapGames.ts";

describe("the recap in a whole game of the shipped deck", () => {
  it.each([1, 3])(
    "never tells what one card did under another's name, with %i steps in a frame, wherever the screen opened",
    async (size) => {
      const wrong: string[] = [];
      let unsure = 0;
      for (const seed of ["six-region-lio", "recap-2", "recap-3", "recap-4"])
        for (const human of ["lio", "sae"] as const) {
          const rival = human === "lio" ? "sae" : "lio";
          const told = misattributed(`${seed} ${human}`, await wholeGame(seed, human), rival, size);
          wrong.push(...told.wrong);
          unsure += told.unsure;
        }
      expect([...new Set(wrong)]).toEqual([]);
      // Each step as its own frame, as offline: the card is always known.
      if (size === 1) expect(unsure).toBe(0);
    },
    60_000,
  );
});
