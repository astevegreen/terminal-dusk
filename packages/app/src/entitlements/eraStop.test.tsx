// Nobody is stopped at the end of Era 1 in a game against the AI: every era is free (owner, 27 Dec 2026), so a player
// who owns nothing plays on, with no Full Game offer. The matches are the app's own (appGames.ts), answered by a
// scripted human against the stand-in AI. The same is checked in a browser by e2e/eraStop.e2e.ts.
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { App, playerGames } from "../App.tsx";
import { appGames } from "../appGames.ts";
import { OFFER_TEXT } from "../home/FullGameOffer.tsx";
import { createVsAiSession } from "../vsAi/session.ts";
import type { VsAiSession } from "../vsAi/session.ts";
import { flush, playOut, pressFirst } from "../vsAi/test/scriptedHuman.ts";
import { standInAi } from "../vsAi/test/standInAi.ts";
import type { StandIn } from "../vsAi/test/standInAi.ts";
import type { MakeAi } from "../vsAi/aiOpponent.ts";
import { Game, SidePicker, vsAiOptions } from "../vsAi/VsAiScreen.tsx";
import type { VsAiGame } from "../vsAi/VsAiScreen.tsx";

const clock = (): number => 1_700_000_000_000;
/** A whole game takes seconds, and several times as long on a loaded machine. */
const GAME_LIMIT = 60_000;

/** `gentle`: the stand-in plays the tutorial's gentler Easy (#1090) instead of Easy. */
const start = (game: VsAiGame, gentle = false): { session: VsAiSession; standIn: StandIn } => {
  const standIn = standInAi();
  const makeAi: MakeAi = gentle ? (r, s, seed, tier) => standIn.makeAi(r, s, seed, tier, "tutorial") : standIn.makeAi;
  const setup = { clock, newSeed: () => "era-stop-seed", newAiSeed: () => 5, makeAi, game };
  return { session: createVsAiSession(vsAiOptions("lio", setup)), standIn };
};
const draw = (session: VsAiSession, game: VsAiGame): string =>
  renderToString(<Game session={session} onNewGame={() => {}} game={game} />);
const pub = (session: VsAiSession) => session.getSnapshot().frame!.view.public;

/** Plays until the game passes turn `turn` or ends. */
async function playPast(session: VsAiSession, standIn: StandIn, turn: number): Promise<void> {
  for (let step = 0; step < 200; step++) {
    await flush();
    if (pub(session).turn > turn || pub(session).status.kind !== "active") return;
    if (session.getSnapshot().frame!.decision) await pressFirst(session);
    else if (standIn.release() === 0) throw new Error("nobody can move");
  }
  throw new Error(`the game did not pass turn ${turn} within 200 steps`);
}

const SCREENS = ["vsAi", "vsAiFuture"] as const;

describe("every player's games against the AI", () => {
  const games = playerGames(appGames);

  it.each(SCREENS)(
    '"%s" runs past Era 1 with no offer',
    async (screen) => {
      const game = games[screen]!;
      // This checks where the game ends, not the AI's strength: since #1090/#1104 Easy beats the press-first human
      // outright before turn 4, so the stand-in plays the tutorial's gentler Easy.
      const { session, standIn } = start(game, true);
      await flush();
      expect(pub(session).turns).toBeGreaterThan(3);
      // Every one is on the six-region map (#767).
      expect(pub(session).map?.regions).toHaveLength(6);
      await playPast(session, standIn, 3);
      expect(session.getSnapshot().aiRefusal).toBeNull();
      expect(pub(session).turn).toBeGreaterThan(3);
      expect(draw(session, game)).not.toContain(OFFER_TEXT);
      session.stop();
    },
    GAME_LIMIT,
  );

  it.each(SCREENS)('the side picker of "%s" says what the whole game is, and names no Full Game', (screen) => {
    const page = renderToString(<SidePicker onPick={() => {}} note={games[screen]!.note} />);
    expect(page).toMatch(/1[01] turns/);
    expect(page).not.toMatch(/Full Game|free game/i);
  });

  it('"vsAiFree" stays the short game: Era 1 only, 3 turns (#668), and ends with no offer', async () => {
    const game = games.vsAiFree!;
    expect(game.note).toBe(appGames.freeMapGame.note);
    const { session, standIn } = start(game);
    await playOut(session, standIn);
    expect(pub(session).status.kind).toBe("over");
    expect(pub(session).turns).toBe(3);
    const out = draw(session, game);
    expect(out).toContain("Game over: ");
    expect(out).not.toContain(OFFER_TEXT);
    session.stop();
  });
});

describe("the home screen's words about a failed check (#686)", () => {
  const props = { clock, newSeed: () => "s", newAiSeed: () => 1 };

  it("are drawn when the App is given them, and nothing is drawn otherwise", () => {
    expect(renderToString(<App {...props} notice={<p>Could not check</p>} />)).toContain("Could not check");
    expect(renderToString(<App {...props} />)).not.toContain("Could not check");
  });
});
