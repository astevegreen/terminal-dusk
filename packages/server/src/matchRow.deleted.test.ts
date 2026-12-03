// A finished match whose player deleted their account (#744): the row's player is null, the record's is "".
import { expect, it } from "vitest";
import { matchRowFor, recordFromRow } from "./matchRow.ts";
import { canRead } from "./read.ts";
import { created } from "./test/match.ts";

it("a null player reads as an empty id, which no signed-in caller has, and goes back to null", () => {
  const row = { ...matchRowFor(created().record), lio_player: null };
  const record = recordFromRow(row);
  expect(record.players).toEqual({ lio: "", sae: "bob" });
  expect(matchRowFor(record)).toEqual(row);
});

it("nobody, signed in or not, reads the deleted player's rows as them", () => {
  const match = { ...matchRowFor(created().record), lio_player: null };
  const row = { match_id: match.match_id, viewer: "lio" as const, seq: 0, events: [], stand_in: null };
  for (const caller of [null, "bob", ""]) expect(canRead(caller, match, row)).toBe(false);
});
