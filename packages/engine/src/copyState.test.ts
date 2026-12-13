// copyState (#1202): apply's working copy of a whole state. It is copyJson's copy, key order and JSON included, except
// that the fixed map is shared with the original instead of copied; every other part is the copy's own.
import { describe, expect, it } from "vitest";
import { apply } from "./apply.ts";
import { copyJson, copyState } from "./copy.ts";
import { cardAnswer, ruleset, startAtPlay } from "./test/game.ts";
import { deepFreeze } from "./test/deepFreeze.ts";
import { mapGame } from "./test/mapGame.ts";
import type { GameState } from "./types.ts";

/** Every object and array inside `value` (itself included), each with its path. */
function objectsOf(value: unknown, path = "state"): { path: string; object: object }[] {
  if (value === null || typeof value !== "object") return [];
  return [
    { path, object: value },
    ...Object.entries(value).flatMap(([key, item]) => objectsOf(item, `${path}.${key}`)),
  ];
}

/** The paths of the objects and arrays `copy` shares with `original`. */
function shared(original: GameState, copy: GameState): string[] {
  const originals = new Set(objectsOf(original).map((entry) => entry.object));
  return objectsOf(copy)
    .filter((entry) => originals.has(entry.object))
    .map((entry) => entry.path);
}

describe("copyState", () => {
  it("gives exactly copyJson's JSON, key order included, with a map and without one", () => {
    for (const state of [mapGame(), startAtPlay()]) {
      expect(JSON.stringify(copyState(state))).toBe(JSON.stringify(copyJson(state)));
    }
  });

  it("shares only the fixed map with the original", () => {
    const state = mapGame();
    const copy = copyState(state);
    expect(copy.public.map).toBe(state.public.map);
    // The map and everything inside it is shared; nothing outside it is.
    expect(shared(state, copy).filter((path) => !path.startsWith("state.public.map"))).toEqual([]);
  });

  it("adds no map to a state without one", () => {
    const state = startAtPlay();
    expect("map" in state.public).toBe(false);
    expect("map" in copyState(state).public).toBe(false);
    expect(shared(state, copyState(state))).toEqual([]);
  });

  it("lets apply hand on the same map, and leave its frozen input as it was", () => {
    const state = deepFreeze(mapGame());
    const before = JSON.stringify(state);
    const r = apply(ruleset, state, cardAnswer(state, "lio"));
    if (!r.ok) throw new Error(r.error.code);
    expect(r.value.state.public.map).toBe(state.public.map);
    expect(r.value.state.meta.seq).toBe(state.meta.seq + 1);
    expect(JSON.stringify(state)).toBe(before);
  });
});
