// How a side spends its points inside the look at a play's event (eventLook.ts): the best placing and the best
// intervention are picked by the board each would make, read without the rules to save time; the rules then play the
// pick out.
import { interventionPreview, isBattleground, legalAnswers, pendingFor } from "@terminal-dusk/engine";
import type { AnswerValue, CountryId, Decision, PublicState, Side } from "@terminal-dusk/engine";
import { credibilityShort, gapCost } from "./credibility.ts";
import { boardValue, otherSide } from "./evaluate.ts";
import { interventionResults } from "./interventionOdds.ts";
import { bestFor, onTheSpot, outcomes, standing } from "./lookState.ts";
import type { Guessed, Look } from "./lookState.ts";

/** What the board would be worth with `gain` more influence for each side in `country`, read without the rules. */
function boardWith(look: Look, pub: PublicState, country: CountryId, gain: Record<Side, number>, raised = 0): number {
  const influence = (pub.influence ?? []).map((e) =>
    e.country === country ? { ...e, lio: e.lio + gain.lio, sae: e.sae + gain.sae } : e,
  );
  const escalation = pub.escalation === undefined ? {} : { escalation: pub.escalation + raised };
  return boardValue({ ...pub, influence, ...escalation }, look.side, look.weights);
}

/**
 * `decision`'s placements, one point at a time, each where the board it makes helps its side most (boardWith picks,
 * the rules then place it), and what they come to on the spot.
 */
export function placements(look: Look, start: Guessed, decision: Decision): { answers: AnswerValue[]; value: number } {
  const { side } = decision;
  const answers: AnswerValue[] = [];
  let state = start;
  let charge = 0;
  let now: Decision | null = decision;
  while (now?.kind === "placeInfluence" && look.left > 0) {
    const pub = state.public;
    const legal = legalAnswers(look.ruleset, state, side);
    const gain = side === "lio" ? { lio: 1, sae: 0 } : { lio: 0, sae: 1 };
    const boards = legal.map((a) => (a.kind === "placeInfluence" ? boardWith(look, pub, a.country, gain) : 0));
    const answer = legal[bestFor(look, side, boards).at];
    const [placed] = answer === undefined ? [] : outcomes(look, state, now, answer, false);
    if (answer === undefined || placed === undefined) break;
    answers.push(answer);
    charge += placed.charge;
    state = placed.state;
    now = nextPlacement(now, pendingFor(state, side));
  }
  return { answers, value: standing(look, state) + charge };
}

/** `next` when it goes on with the same spend as `asked` (fewer points left on the same list), else null. */
function nextPlacement(asked: Decision, next: Decision | null): Decision | null {
  if (next === null || !("countries" in asked.options) || !("countries" in next.options)) return null;
  return next.options.points < asked.options.points ? next : null;
}

/**
 * The intervention that comes out best for `decision`'s side over its draws, judged by the board each result would make
 * (boardWith); null when it has none worth trying: no draw left makes a result, or it would be the side's own crisis.
 * One that covers the credibility gap its side is short of (`covers`) is worth trying whatever its draw.
 */
function bestIntervention(look: Look, pub: PublicState, decision: Decision, covers: boolean): AnswerValue | null {
  const { options, side } = decision;
  if (!("targets" in options) || !("points" in options)) return null;
  const rival = otherSide(side);
  const open = options.targets.filter((country) => {
    const { draw, crisis } = interventionPreview(pub, side, country, options.points);
    return !crisis && (draw !== null || covers);
  });
  const boards = open.map((country) => {
    const has = pub.influence?.find((e) => e.country === country)?.[rival] ?? 0;
    const raised = isBattleground(pub, country) ? 1 : 0;
    return interventionResults(pub, side, country, options.points).reduce((sum, { result, chance }) => {
      const removed = Math.min(result, has);
      const gain = { [side]: result - removed, [rival]: 0 - removed } as Record<Side, number>;
      return sum + chance * boardWith(look, pub, country, gain, raised);
    }, 0);
  });
  const country = open[bestFor(look, side, boards).at];
  return country === undefined ? null : { kind: "chooseAction", action: "intervene", country };
}

/**
 * How `decision`'s side spends its points in the look: all placed, or its best intervention (bestIntervention), as the
 * rules make each come out. An intervention that covers a credibility gap its side is short of counts the gap too. A
 * realignment is never tried: its two draws a point would cost more time than the rest of the look. Null when there
 * is neither.
 */
export function spend(look: Look, state: Guessed, decision: Decision): AnswerValue[] | null {
  const { options, side } = decision;
  if (!("actions" in options)) return null;
  const ways: { answers: AnswerValue[]; value: number }[] = [];
  if (options.actions.includes("place")) {
    const place: AnswerValue = { kind: "chooseAction", action: "place" };
    const [placing] = outcomes(look, state, decision, place, false);
    const asked = placing === undefined ? null : pendingFor(placing.state, side);
    if (placing !== undefined && asked !== null) {
      const { answers, value } = placements(look, placing.state, asked);
      ways.push({ answers: [place, ...answers], value });
    }
  }
  const short = credibilityShort(state.public, side);
  const covers = short > 0 && options.points >= short ? gapCost(state.public, look.weights) : 0;
  const answer = bestIntervention(look, state.public, decision, covers > 0);
  if (answer !== null) {
    const bonus = side === look.side ? covers : -covers;
    ways.push({ answers: [answer], value: onTheSpot(look, state, decision, answer) + bonus });
  }
  const best = bestFor(
    look,
    side,
    ways.map((w) => w.value),
  );
  return ways[best.at]?.answers ?? null;
}
