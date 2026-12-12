// Credibility gaps in the balance report, with the turn each came in (#1105, the intervention review; audit B34, E1,
// E3). Read from the spectator's frames and each side's own view before it answers: the public view and the public
// events, never the game state (hard rule 2). The rule itself is the engine's (credibility.ts): at a turn's end each
// side short of its band's requirement has a credibilityGap, and the track moves `gap` towards its rival.
import { credibilityRequired, isRegionClosed } from "@terminal-dusk/engine";

const SIDES = ["lio", "sae"];
const RIVAL = { lio: "sae", sae: "lio" };
const round = (n, places) => Math.round(n * 10 ** places) / 10 ** places;

/** Whether `side` could intervene anywhere on `pub`: the rival has influence in a country of an open region. */
export function hasInterveneTarget(pub, side) {
  const rival = RIVAL[side];
  const regionOf = new Map((pub.map?.countries ?? []).map((c) => [c.id, c.region]));
  return (pub.influence ?? []).some((entry) => entry[rival] > 0 && !isRegionClosed(pub, regionOf.get(entry.country)));
}

/**
 * How far `events`' credibility gaps moved the score track, towards SAE positive: each gap moves it `gap` towards
 * the rival of the side that had it. A move the track's end cut short still counts in full, as crisisMoves does.
 */
export function credibilityMoves(events, gap) {
  let moved = 0;
  for (const event of events) if (event.kind === "credibilityGap") moved += event.side === "lio" ? gap : -gap;
  return moved;
}

/**
 * Follows one game's turns from its first public view `start`, or does nothing when the map has no Credibility.
 * `beforeAnswer(side, pub)` takes the public view a side answers from; `observe(spectator)` each later spectator
 * frame. `finish()` returns null without Credibility, else one entry per gap, in order:
 * { side, turn, required, spent, highest, crisis, noTarget }, where `highest` is the highest Escalation the turn
 * reached, `crisis` whether an escalation crisis came in it, and `noTarget` whether the side had no intervention
 * target at any of its answers that turn (it answered at least once). The turn is counted from where the public view
 * says the turn changed, so the opening before turn 1 is part of turn 1, as the engine counts it.
 */
export function credibilityTracker(start) {
  const credibility = start.map?.credibility ?? undefined;
  const gaps = [];
  let turn = start.turn;
  const fresh = (level) => ({ highest: level ?? 0, crisis: false, answered: { lio: 0, sae: 0 }, target: {} });
  let now = fresh(start.escalation);
  return {
    beforeAnswer(side, pub) {
      if (credibility === undefined) return;
      now.answered[side] += 1;
      now.target[side] = now.target[side] === true || hasInterveneTarget(pub, side);
    },
    observe({ view, events }) {
      if (credibility === undefined) return;
      for (const event of events) {
        if (event.kind === "escalationChanged") now.highest = Math.max(now.highest, event.from, event.to);
        if (event.kind === "escalationCrisis") now.crisis = true;
        if (event.kind !== "credibilityGap") continue;
        const { side, required, spent } = event;
        const noTarget = now.answered[side] > 0 && now.target[side] !== true;
        gaps.push({ side, turn, required, spent, highest: now.highest, crisis: now.crisis, noTarget });
      }
      if (view.public.turn !== turn) {
        turn = view.public.turn;
        now = fresh(view.public.escalation);
      }
    },
    finish: () => (credibility === undefined ? null : { gap: credibility.gap, bands: credibility.bands, gaps }),
  };
}

/**
 * The report's Credibility numbers over `summaries` (each with `credibility` from credibilityTracker's finish), or
 * undefined when no game had Credibility. For each side: its gaps, the gaps with no intervention target all turn
 * (`noTarget`), the gaps in a turn with an escalation crisis (`crisisTurn`), the gaps the turn's highest Escalation
 * would have required nothing for (`zeroAtHighest`), and the gaps at each requirement; with the games, the games
 * with a gap and the average net move of the track per game (towards SAE positive).
 */
export function credibilityNumbers(summaries) {
  const games = summaries.filter((game) => game.credibility !== null && game.credibility !== undefined);
  if (games.length === 0) return undefined;
  const bySide = Object.fromEntries(
    SIDES.map((s) => [s, { gaps: 0, noTarget: 0, crisisTurn: 0, zeroAtHighest: 0, byRequired: {} }]),
  );
  let moves = 0;
  for (const { credibility } of games) {
    for (const gap of credibility.gaps) {
      countGap(bySide[gap.side], gap, credibility);
      moves += gap.side === "lio" ? credibility.gap : -credibility.gap;
    }
  }
  return {
    games: games.length,
    gamesWithGap: games.filter((game) => game.credibility.gaps.length > 0).length,
    averageMove: round(moves / games.length, 2),
    ...bySide,
  };
}

/** Adds one gap to its side's counts `own`, under the game's Credibility table `credibility`. */
function countGap(own, gap, credibility) {
  own.gaps += 1;
  if (gap.noTarget) own.noTarget += 1;
  if (gap.crisis) own.crisisTurn += 1;
  if (credibilityRequired(credibility, gap.highest) === 0) own.zeroAtHighest += 1;
  own.byRequired[gap.required] = (own.byRequired[gap.required] ?? 0) + 1;
}

/** The report's "Credibility gaps" section: one row per side. */
export function credibilityLines(numbers) {
  const rows = SIDES.map((s) => {
    const own = numbers[s];
    const required = Object.entries(own.byRequired).map(([n, count]) => `${n}: ${count}`);
    return [s.toUpperCase(), own.gaps, own.noTarget, own.crisisTurn, own.zeroAtHighest, required.join(", ") || "-"];
  });
  return [
    `Credibility gaps (${numbers.games} games, ${numbers.gamesWithGap} with a gap; gaps moved the track ` +
      `${numbers.averageMove} a game on average, positive favours SAE)`,
    ["side", "gaps", "no target all turn", "in a crisis turn", "none owed at the turn's highest", "by requirement"],
    ...rows,
  ];
}
