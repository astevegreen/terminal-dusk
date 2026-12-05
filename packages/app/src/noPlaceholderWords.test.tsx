// No developer wording on screens a player sees (#912): the notes above the side picker and the Full Game offer say
// what the game is in a player's words. Whether the map's values are final is the docs' business, not the player's.
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { appGames } from "./appGames.ts";
import { FullGameOffer, OFFER_TEXT, OFFER_TITLE } from "./tutorial/FullGameOffer.tsx";

const DEVELOPER_WORDS = /placeholder|six-region|stabilities|starting influence/i;

describe("the side picker's notes (#912)", () => {
  it.each(Object.entries(appGames))("%s's note has no placeholder wording", (_, game) => {
    expect(game.note).toBeDefined();
    expect(game.note).not.toMatch(DEVELOPER_WORDS);
  });

  it("the free game's note names the free game, its era with the years, and its 3 turns", () => {
    expect(appGames.freeMapGame.note).toBe("The free game: The Thaw (Era 1, 1991–2001) only, 3 turns");
  });

  it("Play against the AI's note is the base game's", () => {
    expect(appGames.mapGame.note).toBe(appGames.game.note);
  });
});

describe("the Full Game offer's words (#912)", () => {
  it("has a player-facing title and no Placeholder label or words", () => {
    const out = renderToString(<FullGameOffer />);
    expect(out).toContain(`<h2>${OFFER_TITLE}</h2>`);
    expect(out).toContain(OFFER_TEXT);
    expect(out).not.toMatch(/placeholder/i);
  });
});
