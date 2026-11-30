// Every game a player starts against the AI from the home screen is played on the six-region map (#767;
// docs/design/screen-layout.md). The games are the app's own (appGames.ts), routed by App's playerGames and vsAiGames,
// and each is checked by the map in its first frame: what its setup put there, as the screen reads it. The same is
// checked in a browser by e2e/aiHomeMap.e2e.ts.
import { era1FreeConfig, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import type { Frame } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { playerGames, vsAiGames } from "./App.tsx";
import { appGames } from "./appGames.ts";
import { Home } from "./home/HomeScreen.tsx";
import { button, treeOf } from "./online/test/screenTree.ts";
import type { VsAiGame } from "./vsAi/VsAiScreen.tsx";

const SCREENS = ["vsAi", "vsAiFree", "vsAiFuture"] as const;
const sixRegions = sixRegionMapConfig().setup.map!;

/** LIO's first frame of a match this game makes, always from the same seed. */
function startOf(game: VsAiGame | undefined): Frame["view"] {
  const made = game?.makeMatch("home-games-seed", () => 0);
  if (!made?.ok) throw new Error("the game could not start");
  const frames: Frame[] = [];
  made.value.transportFor("lio").subscribe((frame) => frames.push(frame))();
  return frames[0]!.view;
}

function expectSixRegionMap(game: VsAiGame | undefined): void {
  const { map } = startOf(game).public;
  expect(map?.regions).toEqual(sixRegions.regions);
  expect(map?.countries).toEqual(sixRegions.countries);
}

describe("the games behind the home screen's AI buttons (#767)", () => {
  it("vsAiGames puts every screen on the six-region map", () => {
    const games = vsAiGames(appGames);
    expect(Object.keys(games)).toEqual(SCREENS);
    for (const screen of SCREENS) expectSixRegionMap(games[screen]);
  });

  it.each([
    ["an owner", true],
    ["a free player", false],
  ])("playerGames puts every screen of %s on the six-region map", (_who, owns) => {
    const games = playerGames(appGames, owns);
    expect(Object.keys(games)).toEqual(SCREENS);
    for (const screen of SCREENS) expectSixRegionMap(games[screen]);
  });

  it('"vsAi" takes the six-region game and "vsAiFree" the free game on the map', () => {
    const games = vsAiGames(appGames);
    expect(games.vsAi?.note).toBe(appGames.mapGame.note);
    expect(games.vsAiFree?.note).toBe(appGames.freeMapGame.note);
    expect(games.vsAiFuture?.note).toBe(appGames.futureGame.note);
  });

  it("the free game keeps Era 1's cards, its 3 turns and its offer, and gains the map", () => {
    const free = playerGames(appGames, false).vsAiFree!;
    expect(free.offerFullGame).toBe(true);
    const onMap = startOf(free);
    const plain = startOf(appGames.freeGame);
    expect(onMap.public.turns).toBe(3);
    // The same seed deals the same hand: the same cards, shuffled and dealt the same way, with only the map added.
    expect(onMap.mine?.hand.length).toBeGreaterThan(0);
    expect(onMap.mine?.hand).toEqual(plain.mine?.hand);
    for (const card of onMap.mine?.hand ?? []) expect(era1FreeConfig().setup.deck).toContain(card);
  });

  it("the map-less games stay for watching, online play and the tests", () => {
    expect(startOf(appGames.game).public.map).toBeUndefined();
    expect(startOf(appGames.freeGame).public.map).toBeUndefined();
  });

  it('the home shows one "Play against the AI" button, which opens "vsAi", and no "Play the six-region map"', () => {
    const picked: string[] = [];
    const tree = treeOf(<Home onPick={(screen) => picked.push(screen)} />);
    const texts = tree.buttons.map((b) => b.text);
    expect(texts.filter((text) => text === "Play against the AI")).toHaveLength(1);
    expect(texts).not.toContain("Play the six-region map");
    button(tree, "Play against the AI").press();
    expect(picked).toEqual(["vsAi"]);
  });
});
