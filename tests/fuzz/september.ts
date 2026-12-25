// September 11 2001, the real event that opens Era 2 (#1106), checked on each kept step of a random game of the shipped
// deck: it happens once, at the start of turn 4, after the era's cards are in and both hands are filled; no lead card is
// picked while it lasts; the side behind on the score is asked first (SAE on a level score, turn 4 being even); only its
// four countries are offered, with 4 points at most once Embassy Bombings is lasting and 3 without; and it is never
// where a card is. That no hand shows to the other side while a side places is playGame's knowledge checks (play.ts).
import { expect } from "vitest";
import type { GameStep } from "./coverage.ts";

const EVENT = "e2-neu-002";
const COUNTRIES = new Set(["afghanistan", "pakistan", "iraq", "saudi-arabia"]);

/** What the games reached: events that happened, answers they waited for, and games that reached turn 4. */
export type SeptemberSeen = { started: number; asked: number; reached: number };

export const noSeptemberSeen = (): SeptemberSeen => ({ started: 0, asked: 0, reached: 0 });

/** One step's checks. */
function checkStep({ events, after }: GameStep): void {
  const { private: hidden, secret, public: pub } = after;
  const zones = [hidden.lio.hand, hidden.sae.hand, secret.deck, pub.inPlay, pub.discard, pub.removed];
  expect(zones.flat()).not.toContain(EVENT);
  const kinds = events.map((e) => e.kind);
  const at = kinds.indexOf("eraEventStarted");
  if (at >= 0) {
    expect(pub.turn).toBe(4);
    expect(kinds.slice(0, at)).toContain("eraStarted");
    expect(kinds.slice(at)).not.toContain("cardDrawn");
  }
  if (pub.eraEvent === undefined) return;
  expect(pub.eraEvent).toBe(EVENT);
  expect(pub.inPlay).toEqual([]);
  expect(pub.pending.map((d) => d.kind)).toEqual(["placeInfluence"]);
  const { side, options } = pub.pending[0]!;
  const { points, countries } = options as { points: number; countries: string[] };
  expect(countries.filter((country) => !COUNTRIES.has(country))).toEqual([]);
  expect(points).toBeLessThanOrEqual(pub.markers.includes("Embassy Bombings") ? 4 : 3);
  // Above 0 the score favours SAE, so LIO is behind.
  if (at >= 0) expect(side).toBe((pub.score ?? 0) > 0 ? "lio" : "sae");
}

/** Checks every kept step of one finished game, counting what it reached. */
export function checkSeptember(steps: readonly GameStep[], seen: SeptemberSeen): void {
  let started = 0;
  for (const step of steps) {
    checkStep(step);
    started += step.events.filter((e) => e.kind === "eraEventStarted").length;
    if (step.after.public.eraEvent !== undefined) seen.asked++;
  }
  const { turn, status } = steps.at(-1)!.after.public;
  // A game over during turn 4's start may have ended before the event: only a game that got further must have had it.
  const reached = turn > 4 || (turn === 4 && status.kind === "active");
  if (reached) expect(started).toBe(1);
  else if (turn < 4) expect(started).toBe(0);
  else expect(started).toBeLessThanOrEqual(1);
  seen.started += started;
  if (reached) seen.reached++;
}
