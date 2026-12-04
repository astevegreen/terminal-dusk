// The hands an online game was shown (#886): a `handRevealed` event the server's event rows carry to this player lands in
// the snapshot's seenHands, and the log tells the other side's viewer "SAE has seen your hand." The rows go through the
// session's real polling and remote transport; the fake server's event rows for the next step are swapped for the
// event the test wants, as the server's rows would carry it.
import type { GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { lineText } from "../eventPresentation.ts";
import { cardName } from "../testMode/fixture.ts";
import { page } from "./test/onlineGameViewKit.tsx";
import type { FetchLike } from "../transport/remoteHttp.ts";
import { ANON_KEY, URL_BASE } from "../transport/test/fakeSupabase.ts";
import { config, nextMove, POLL_MS, rig, settle } from "../transport/test/remoteGame.ts";
import { createOnlineGame } from "./onlineGame.ts";

/** A game for alice (LIO) whose event rows for seq 1 carry `events`, with one step played on the server. */
async function playedWith(events: GameEvent[]) {
  const base = rig();
  const fetch: FetchLike = async (url, init) => {
    const answer = await base.fake.fetch(url, init);
    if (!new URL(url).pathname.endsWith("/match_event")) return answer;
    const rows = (await answer.json()) as { seq: number; events: GameEvent[] }[];
    const swapped = rows.map((row) => (row.seq === 1 ? { ...row, events } : row));
    return { ...answer, json: () => Promise.resolve(swapped) };
  };
  const game = createOnlineGame({
    url: URL_BASE,
    anonKey: ANON_KEY,
    matchId: config.matchId,
    playerId: "alice",
    accessToken: () => Promise.resolve("token-alice"),
    fetch,
    now: () => 50_000,
    label: cardName,
    pollMs: POLL_MS,
    timers: base.timers,
  });
  await settle();
  base.fake.commit(nextMove(base.fake.current()).submission);
  base.timers.fire();
  await settle();
  return game;
}

describe("an online game and the hands it was shown (#886)", () => {
  it("draws the eye on the rival's hand count from the game's seen hands, on the real screen", async () => {
    const game = await playedWith([
      {
        kind: "handRevealed",
        visibility: "lio",
        side: "sae",
        cards: ["s2", "s1"],
        publicForm: { kind: "handRevealedHidden", visibility: "public", side: "sae", cards: 2 },
      },
    ]);
    expect(page(game.getSnapshot())).toContain('data-testid="seen-eye"');
    const without = await playedWith([{ kind: "handRevealedHidden", visibility: "public", side: "sae", cards: 2 }]);
    expect(page(without.getSnapshot())).not.toContain('data-testid="seen-eye"');
    game.close();
    without.close();
  });

  it("keeps the hand a handRevealed event showed this player, with its cards in order", async () => {
    const game = await playedWith([
      {
        kind: "handRevealed",
        visibility: "lio",
        side: "sae",
        cards: ["s2", "s1"],
        publicForm: { kind: "handRevealedHidden", visibility: "public", side: "sae", cards: 2 },
      },
    ]);
    const snapshot = game.getSnapshot();
    expect(snapshot.frame?.seq).toBe(1);
    expect(snapshot.seenHands).toHaveLength(1);
    expect(snapshot.seenHands?.[0]).toMatchObject({ seq: 1, side: "sae", cards: ["s2", "s1"] });
    game.close();
  });

  it("keeps nothing from the public form of a hand shown to the other side", async () => {
    const game = await playedWith([{ kind: "handRevealedHidden", visibility: "public", side: "sae", cards: 2 }]);
    expect(game.getSnapshot().seenHands).toBeUndefined();
    game.close();
  });

  it("logs 'SAE has seen your hand.' when the rival was shown this player's own hand", async () => {
    const game = await playedWith([{ kind: "handRevealedHidden", visibility: "public", side: "lio", cards: 3 }]);
    expect(game.getSnapshot().log.map(lineText).at(-1)).toBe("SAE has seen your hand.");
    game.close();
  });
});
