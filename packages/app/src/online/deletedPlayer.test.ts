// A finished game whose opponent deleted their account (#744): its row has a null player.
import { describe, expect, it } from "vitest";
import { readSeats } from "../transport/remoteHttp.ts";
import { gameLine } from "./lobbyText.ts";
import { myGames } from "./myGames.ts";
import { OTHER, PLAYER, TOKEN, createFakeLobby } from "./test/fakeLobby.ts";

const OVER = { kind: "over", winner: "lio", reason: "resigned" } as const;
const row = { match_id: "m-1", lio_player: PLAYER, sae_player: null, status: OVER, updated_at: 1, ranked: true };

describe("a deleted opponent", () => {
  it("stays in My games, marked as deleted; a game with both players is not marked", async () => {
    const fake = createFakeLobby();
    fake.answerNext({ status: 200, body: [row, { ...row, match_id: "m-0", sae_player: OTHER, updated_at: 0 }] });
    const result = await myGames(fake.endpoint, TOKEN, PLAYER);
    if (!result.ok) throw new Error("refused");
    expect(result.value.map((g) => [g.matchId, g.opponentDeleted])).toEqual([
      ["m-1", true],
      ["m-0", undefined],
    ]);
  });

  it("reads as Deleted player in the game's line", () => {
    expect(gameLine(OVER, "lio", true)).toBe("Game over: you won. Opponent: Deleted player");
    expect(gameLine(OVER, "lio")).toBe("Game over: you won");
  });

  it("gives a seat no caller can hold: never null, which is how the app writes 'signed out'", async () => {
    const fake = createFakeLobby();
    fake.answerNext({ status: 200, body: [row] });
    expect(await readSeats({ ...fake.endpoint, matchId: "m-1" }, null)).toEqual({ lio: PLAYER, sae: "" });
  });
});
