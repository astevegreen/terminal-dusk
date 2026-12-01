// Small helpers the AI's game-playing tests share.
import { expect } from "vitest";
import type { TestState } from "./testGames.ts";

/** Whole games and deep searches take seconds here, and far longer on a loaded PC: past Vitest's 5-second default. */
export const WHOLE_GAMES_MS = 60_000;

/** `make`'s result, worked out on the first call and shared by every later one (games played once per file). */
export function once<T>(make: () => T): () => T {
  let made: { value: T } | null = null;
  return () => {
    made ??= { value: make() };
    return made.value;
  };
}

/** A map game's first state: active, with the map, influence and Escalation 2. */
export function expectMapStart(start: TestState): void {
  expect(start.public.status.kind).toBe("active");
  expect(start.public.map).toBeDefined();
  expect(start.public.influence).toBeDefined();
  expect(start.public.escalation).toBe(2);
}
