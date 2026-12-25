// A game voided because a player deleted their account (the owner's decision, 9 Dec 2026): the opponent is told so,
// and their games list shows it as voided, never as a win, loss or draw. A game ended by a rules change reads so to both.
import { RULES_CHANGED_REASON, VOID_REASON } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { gameOverText, reasonText } from "../displayText.ts";
import { gameLine } from "./lobbyText.ts";
import { myGames } from "./myGames.ts";
import { PLAYER, TOKEN, createFakeLobby } from "./test/fakeLobby.ts";
import type { OnlineGameSnapshot } from "./onlineGame.ts";
import { watchText } from "./watch/watchText.ts";

const VOIDED = { kind: "over", winner: null, reason: VOID_REASON } as const;

/** The spectator frame of a voided game: only the fields the watcher's line reads. */
const voidedFrame = (): NonNullable<OnlineGameSnapshot["frame"]> =>
  ({ viewer: "spectator", view: { public: { status: VOIDED, pending: [] } } }) as unknown as NonNullable<
    OnlineGameSnapshot["frame"]
  >;
const TOLD = "Game voided: your opponent's account was deleted";

describe("a voided game", () => {
  it("tells a player their opponent's account was deleted, with no winner named", () => {
    expect(gameOverText(VOIDED, "lio")).toBe(TOLD);
    expect(gameOverText(VOIDED, "sae")).toBe(TOLD);
  });

  it("tells a watcher, who plays neither side, that a player's account was deleted", () => {
    expect(gameOverText(VOIDED, "spectator")).toBe("Game voided: a player's account was deleted");
    expect(watchText({ turn: "over", frame: voidedFrame() })).toBe("Game voided: a player's account was deleted");
  });

  it("gives the reason in words", () => {
    expect(reasonText(VOID_REASON)).toBe("a player's account was deleted");
  });

  it("tells both players and a watcher that the rules changed, with no loss for either (#1106)", () => {
    const status = { kind: "over", winner: null, reason: RULES_CHANGED_REASON } as const;
    const told = "Game voided: the rules changed, so this game could not go on";
    for (const viewer of ["lio", "sae", "spectator"] as const) expect(gameOverText(status, viewer)).toBe(told);
    expect(gameLine(status, "lio")).toBe(told);
    expect(gameLine(status, "sae")).toBe(told);
  });

  it("other endings read as before", () => {
    expect(gameOverText({ kind: "over", winner: null, reason: "turnLimitReached" }, "lio")).toBe(
      "Game over: no winner, the last turn ended",
    );
  });

  it("shows in My games as voided, not a draw, with no second note about the deleted opponent", async () => {
    expect(gameLine(VOIDED, "sae", true)).toBe(TOLD);
    expect(gameLine(VOIDED, "sae")).toBe(TOLD);
    const fake = createFakeLobby();
    const row = { match_id: "m-1", lio_player: null, sae_player: PLAYER, status: VOIDED, updated_at: 2, ranked: true };
    fake.answerNext({ status: 200, body: [row] });
    const result = await myGames(fake.endpoint, TOKEN, PLAYER);
    if (!result.ok) throw new Error("refused");
    const [game] = result.value;
    expect(game!.status).toEqual(VOIDED);
    expect(gameLine(game!.status, game!.mySide, game!.opponentDeleted)).toBe(TOLD);
  });
});
