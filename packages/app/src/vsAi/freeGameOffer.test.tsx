// No game against the AI ends with the Full Game offer (owner, 27 Dec 2026), and the home entries open the app's games.
import { ERA_1_SHORT_NOTE, era1FreeConfig, firstDeckCardName, firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { renderToString } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { playerGames } from "../App.tsx";
import { cardAffiliation, cardQuestion } from "../testMode/fixture.ts";
import { createLocalMatch } from "../transport/localMatch.ts";
import { OFFER_BUY, OFFER_TEXT } from "../home/FullGameOffer.tsx";
import { createVsAiSession } from "./session.ts";
import type { VsAiSession } from "./session.ts";
import { playOut } from "./test/scriptedHuman.ts";
import { standInAi } from "./test/standInAi.ts";
import { Game, vsAiOptions } from "./VsAiScreen.tsx";
import type { VsAiGame } from "./VsAiScreen.tsx";

const clock = (): number => 1_700_000_000_000;
// One short match (the short game's 3 turns) stands for every game here, so only the screen it is opened on differs.
const plain: VsAiGame = {
  ruleset: firstDeckRuleset,
  makeMatch: (seed, now) => createLocalMatch(firstDeckRuleset, era1FreeConfig(), seed, now),
  cardName: firstDeckCardName,
  cardQuestion,
  cardAffiliation,
  note: ERA_1_SHORT_NOTE,
};

const startSession = () => {
  const standIn = standInAi();
  const setup = { clock, newSeed: () => "free-offer-seed", newAiSeed: () => 5, makeAi: standIn.makeAi, game: plain };
  return { session: createVsAiSession(vsAiOptions("lio", setup)), standIn };
};
const draw = (session: VsAiSession, game: VsAiGame | undefined): string =>
  renderToString(<Game session={session} onNewGame={() => {}} game={game} />);

let finished: VsAiSession;
beforeAll(async () => {
  const { session, standIn } = startSession();
  await playOut(session, standIn);
  expect(session.getSnapshot().frame!.view.public.status.kind).toBe("over");
  finished = session;
});

describe("the end of a game against the AI", () => {
  it("shows the result and New game, and no offer", () => {
    for (const game of [plain, undefined]) {
      const out = draw(finished, game);
      expect(out).toContain("Game over: ");
      expect(out).toContain(">New game</button>");
      expect(out).not.toContain(OFFER_TEXT);
      expect(out).not.toContain(OFFER_BUY);
    }
  });
});

describe("the games the App opens against the AI (#668)", () => {
  const named = (note: string): VsAiGame => ({ ...plain, note });
  const given = {
    game: named("first"),
    mapGame: named("map"),
    freeGame: named("short"),
    futureGame: named("future"),
    freeMapGame: named("short on the map"),
  };
  const notes = (games: ReturnType<typeof playerGames>) => [
    games.vsAi?.note,
    games.vsAiFree?.note,
    games.vsAiFuture?.note,
  ];

  it("are each entry's own, on the map (#767)", () => {
    expect(notes(playerGames(given))).toEqual(["map", "short on the map", "future"]);
  });

  it("with no map games, fall back to the short game and the plain one", () => {
    expect(notes(playerGames({ game: given.game, freeGame: given.freeGame }))).toEqual(["first", "short", "first"]);
  });

  it("with no games at all, are the developer fixture on every screen", () => {
    expect(notes(playerGames({}))).toEqual([undefined, undefined, undefined]);
  });
});
