// What the coach asks for instead, in one short line, for an answer the step does not allow (#916; Decision (architect)
// on #916): built from the step's own `allow` matchers, so a lesson needs no new words. It reads the learner's frame and
// the first deck's card names only, never GameState (hard rule 2).
import type { AnswerValue, Decision } from "@terminal-dusk/engine";
import { firstDeckCardName } from "../firstDeck.ts";
import type { Frame } from "../types.ts";
import { offered, type Matcher } from "./matching.ts";

const ACTION: Record<NonNullable<Matcher["action"]>, string> = {
  place: "placing influence",
  intervene: "an intervention",
  realign: "a realignment",
  techRace: "the tech race",
  pass: "leaving the points unspent",
};

const USE: Record<NonNullable<Matcher["as"]>, string> = { event: "for its event", points: "for its points" };

const EVENT: Record<NonNullable<Matcher["event"]>, string> = { before: "the event first", after: "the points first" };

/** A matcher as words: "Diplomatic Cable for its points", "an intervention in Poland", "the event first". */
function describe(m: Matcher, countryName: (id: string) => string): string {
  const parts: string[] = [];
  if (m.card !== undefined) parts.push(firstDeckCardName(m.card));
  if (m.as !== undefined) parts.push(USE[m.as]);
  if (m.action !== undefined) parts.push(ACTION[m.action]);
  if (m.event !== undefined) parts.push(EVENT[m.event]);
  if (m.country !== undefined) parts.push(parts.length > 0 ? `in ${countryName(m.country)}` : countryName(m.country));
  return parts.join(" ");
}

/**
 * "The coach asks for X" (several matchers: "X or Y"), from the matchers of `answer`'s kind that `decision` offers. The
 * caller asks only for an answer the step refuses, so at least one such matcher names a field.
 */
export function askLine(allow: readonly Matcher[], answer: AnswerValue, decision: Decision, frame: Frame): string {
  const hand = frame.view.mine?.hand ?? [];
  const countries = frame.view.public.map?.countries ?? [];
  const countryName = (id: string): string => countries.find((c) => c.id === id)?.name ?? id;
  const asked = allow
    .filter((m) => m.kind === answer.kind && offered(m, decision, hand))
    .map((m) => describe(m, countryName))
    .filter((words) => words.length > 0);
  return asked.length === 0
    ? "The coach asks for something else"
    : `The coach asks for ${[...new Set(asked)].join(" or ")}`;
}
