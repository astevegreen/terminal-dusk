// Opening placements (#1104; docs/design/core-loop.md, "Before turn 1: the opening"). Every tier contests a
// battleground there: until it controls one of this era's battlegrounds, it places only in one, and once it has
// started on one, only in that one (openingFocus), so its 7 influence take one rather than spread thin. And a tier that
// scores its placements (Medium, and Hard, which places as Medium does) would otherwise place the same 7 influence
// every game: any placement scored within `openingSlack` of the best is as good as the best, and the AI's own seeded
// random picks one of them, as its bid already varies (bid.ts). A placement well ahead of the rest is still taken.
import { controller, isBattleground } from "@terminal-dusk/engine";
import type { AnswerValue, CountryId, PlayerView, Side } from "@terminal-dusk/engine";
import type { Scored } from "./medium.ts";

/** True when `side`'s waiting decision is a placement of its opening influence, before turn 1. */
export function placingOpening(view: PlayerView, side: Side): boolean {
  if (view.public.opening === undefined) return false;
  return view.public.pending.some((d) => d.side === side && d.kind === "placeInfluence");
}

const placedIn = (answer: AnswerValue): CountryId | null => (answer.kind === "placeInfluence" ? answer.country : null);

/**
 * Whether `answer` is one `side` may give in its opening placement now: any answer outside the opening, or once it
 * controls one of this era's battlegrounds, or when no placement open to it is in one. Otherwise only a placement in
 * a battleground it already has influence in, or, before it has any there, in any battleground.
 */
export function openingFocus(
  view: PlayerView,
  side: Side,
  legal: readonly AnswerValue[],
): (answer: AnswerValue) => boolean {
  if (!placingOpening(view, side)) return () => true;
  const pub = view.public;
  const battlegrounds = (pub.map?.countries ?? []).map((c) => c.id).filter((id) => isBattleground(pub, id));
  if (battlegrounds.some((id) => controller(pub, id) === side)) return () => true;
  const open = new Set(legal.map(placedIn).filter((id): id is CountryId => id !== null && battlegrounds.includes(id)));
  const own = (id: CountryId): number => pub.influence?.find((e) => e.country === id)?.[side] ?? 0;
  const started = [...open].filter((id) => own(id) > 0);
  const focus = new Set(started.length > 0 ? started : open);
  if (focus.size === 0) return () => true;
  return (answer) => {
    const country = placedIn(answer);
    return country !== null && focus.has(country);
  };
}

/**
 * One of `scored`'s answers whose score is within `slack` of the best, picked with `random`, each equally likely; in
 * legal-answer order, so a seed and a view always give the same answer. Null when `scored` is empty.
 */
export function pickWithin(scored: readonly Scored[], slack: number, random: () => number): AnswerValue | null {
  if (scored.length === 0) return null;
  const best = Math.max(...scored.map((entry) => entry.score));
  const near = scored.filter((entry) => entry.score >= best - slack);
  return near[Math.floor(random() * near.length)]?.answer ?? null;
}

/** Medium's and Hard's opening placement: `scored` narrowed to openingFocus, then pickWithin. */
export function openingPick(
  view: PlayerView,
  side: Side,
  scored: readonly Scored[],
  slack: number,
  random: () => number,
): AnswerValue | null {
  const focus = openingFocus(
    view,
    side,
    scored.map((entry) => entry.answer),
  );
  return pickWithin(
    scored.filter((entry) => focus(entry.answer)),
    slack,
    random,
  );
}
