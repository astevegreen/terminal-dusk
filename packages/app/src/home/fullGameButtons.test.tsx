// For a free player, the home buttons that belong to the Full Game say so before they are tapped, and the side picker
// they open says the game is the free one instead (#913). The free player still gets the free game on every button
// (#686); an owner of the Full Game sees no change.
import { ERA_1_FREE_BUTTON } from "@terminal-dusk/host/first-deck";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { playerGames } from "../App.tsx";
import { appGames } from "../appGames.ts";
import { SidePicker } from "../vsAi/VsAiScreen.tsx";
import { treeOf } from "../online/test/screenTree.ts";
import { FULL_GAME_TAG, Home } from "./HomeScreen.tsx";

const FULL_GAME_BUTTONS = ["Play against the AI", "Play the 2025-2027 game"];
/** Each home button's words, its tag's included, as the page reads them. */
const entries = (owns?: boolean): string[] => {
  const out = renderToString(<Home onPick={() => {}} {...(owns === undefined ? {} : { owns })} />);
  const buttons = out.split("</button>").slice(0, -1);
  return buttons.map((part) =>
    part
      .slice(part.indexOf(">", part.lastIndexOf("<button")) + 1)
      .replaceAll('<span class="home-tag">', "")
      .replaceAll("</span>", "")
      .replaceAll("<!-- -->", ""),
  );
};
const sidePicker = (note: string): string => renderToString(<SidePicker onPick={() => {}} note={note} />);

describe("the side picker's note for a free player (#913)", () => {
  const games = playerGames(appGames, false);
  const freeNote = appGames.freeMapGame.note;

  it('says "Play the 2025-2027 game" is part of the Full Game and this is the free game', () => {
    const note = games.vsAiFuture!.note;
    expect(freeNote).toMatch(/^The free game: /);
    expect(note).toBe(`The 2025-2027 game is part of the Full Game. This is t${freeNote.slice(1)}`);
    expect(sidePicker(note)).toContain("The 2025-2027 game is part of the Full Game.");
  });

  it('says "Play against the AI" is part of the Full Game and this is the free game', () => {
    const note = games.vsAi!.note;
    expect(note).toMatch(/^The base game, all three eras, is part of the Full Game\. This is the free game: /);
    expect(note).toContain(freeNote.replace(/^The free game: /, ""));
  });

  it("still plays the free game on both (#686), and the free game's own button keeps its note", () => {
    expect(games.vsAi!.makeMatch).toBe(games.vsAiFree!.makeMatch);
    expect(games.vsAiFuture!.makeMatch).toBe(games.vsAiFree!.makeMatch);
    expect(games.vsAiFree!.note).toBe(freeNote);
    expect([games.vsAi!.offerFullGame, games.vsAiFuture!.offerFullGame]).toEqual([true, true]);
  });

  it("an owner's notes are unchanged", () => {
    const owned = playerGames(appGames, true);
    expect([owned.vsAi!.note, owned.vsAiFuture!.note, owned.vsAiFree!.note]).toEqual([
      appGames.mapGame.note,
      appGames.futureGame.note,
      appGames.freeMapGame.note,
    ]);
  });
});

describe("the home panel's Full Game tags (#913)", () => {
  it("a free player sees the Full Game's two entries tagged, and the free game's not", () => {
    const texts = entries(false);
    for (const name of FULL_GAME_BUTTONS) expect(texts).toContain(`${name} ${FULL_GAME_TAG}`);
    expect(texts).toContain(ERA_1_FREE_BUTTON);
    expect(texts.filter((text) => text.includes(FULL_GAME_TAG))).toHaveLength(2);
    const out = renderToString(<Home onPick={() => {}} owns={false} />);
    expect(out.match(/class="home-tag"/g)).toHaveLength(2);
    // Both are drawn locked, the free game's button is not (#1103); the app opens the offer on a tap (homeRoute test).
    expect(out.match(/class="home-locked"/g)).toHaveLength(2);
    expect(out).not.toMatch(/home-locked"[^>]*>Play the free game/);
    const picked: string[] = [];
    const tree = treeOf(<Home onPick={(screen) => picked.push(screen)} owns={false} />);
    for (const name of FULL_GAME_BUTTONS) tree.buttons.find((b) => b.text === name)!.press();
    expect(picked).toEqual(["vsAi", "vsAiFuture"]);
  });

  it("an owner sees no locked entry, and neither does a free player while the check is running", () => {
    expect(renderToString(<Home onPick={() => {}} owns />)).not.toContain("home-locked");
    expect(renderToString(<Home onPick={() => {}} owns={false} checking />)).not.toContain("home-locked");
  });

  it("an owner, and a caller that does not say, sees no tag", () => {
    for (const owns of [true, undefined]) {
      const texts = entries(owns);
      expect(texts.some((text) => text.includes(FULL_GAME_TAG))).toBe(false);
      for (const name of FULL_GAME_BUTTONS) expect(texts).toContain(name);
    }
  });
});
