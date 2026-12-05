// How long games last, how often a side gave its rival an event, how many cards sat unplayed in hand, and whether
// the draw pile ran short (#922: 3 plays a turn against 2). Read from the spectator's frames only: the public view,
// the public card counts and the public events, never the game state (hard rule 2). Game ends and rival cards come
// from the answer log once the game is over, as the rest of the report does.
import { FIRST_ERA } from "./config.mjs";

const SIDES = ["lio", "sae"];
const RIVAL = { lio: "sae", sae: "lio" };
const round = (n, places) => Math.round(n * 10 ** places) / 10 ** places;

/**
 * Follows one game from its first spectator frame `start`. `observe(spectator)` takes each later spectator frame;
 * `finish(spectator)` takes the last and returns { endTurn, handsAtEraEnd, drawPile }:
 * - `endTurn`: the turn the game ended on;
 * - `handsAtEraEnd`: for each era, in order, { era, lio, sae }, the cards each hand held when its last turn ended
 *   (before the next era's refill), and at the game's end for the last era;
 * - `drawPile`: { reshuffles, shortRefills }, how often the discards were shuffled into a new draw pile, and how
 *   often a hand started a turn below the hand size because even the discards were empty.
 */
export function turnTracker(start) {
  const handSize = start.view.public.handSize;
  const handsAtEraEnd = [];
  // A game without a map has no era in its public view: the eras are named by their eraStarted events.
  let era = start.view.public.era ?? FIRST_ERA;
  let turn = start.view.public.turn;
  let reshuffles = 0;
  let shortRefills = 0;
  return {
    observe({ view, events }) {
      reshuffles += events.filter((event) => event.kind === "drawPileReshuffled").length;
      const eraAt = events.findIndex((event) => event.kind === "eraStarted");
      if (eraAt !== -1) {
        // The new era's cards come in before the refill, so the cards drawn after it are the refill's.
        const refill = events.slice(eraAt).filter((event) => event.kind === "cardDrawnHidden");
        const drawn = (side) => refill.filter((event) => event.side === side).length;
        handsAtEraEnd.push({ era, ...handsOf(view, drawn) });
        era = events[eraAt].era;
      }
      if (view.public.turn !== turn && view.public.status.kind !== "over") {
        turn = view.public.turn;
        for (const side of SIDES) if (view.counts.hands[side] < handSize) shortRefills += 1;
      }
    },
    finish({ view }) {
      handsAtEraEnd.push({ era, ...handsOf(view, () => 0) });
      return { endTurn: view.public.turn, handsAtEraEnd, drawPile: { reshuffles, shortRefills } };
    },
  };
}

const handsOf = (view, drawn) => Object.fromEntries(SIDES.map((s) => [s, view.counts.hands[s] - drawn(s)]));

/**
 * Each side's rival cards in one game's answer `log`: `points`, the rival's cards it played for points (each gave
 * the rival its event), and `picks`, the rival's cards it chose as its opening card. `affiliationOf(card)` gives a
 * card's side ("lio", "sae" or "neutral").
 */
export function rivalCards(log, affiliationOf) {
  const counts = Object.fromEntries(SIDES.map((s) => [s, { points: 0, picks: 0 }]));
  for (const { side, value } of log) {
    if (value?.kind !== "chooseCard" && value?.kind !== "playCardAs") continue;
    if (affiliationOf(value.card) !== RIVAL[side]) continue;
    if (value.kind === "chooseCard") counts[side].picks += 1;
    else if (value.kind === "playCardAs" && value.as === "points") counts[side].points += 1;
  }
  return counts;
}

/**
 * The report's "Turns" numbers, or undefined when no game carries `endTurn` (hand-made summaries in tests):
 * - `endings`: per end reason, the games, the average end turn and the games ended on each turn;
 * - `rivalCards`: per side, the averages per game of rival cards played for points and picked as opening cards;
 * - `handsAtEraEnd`: per era, over the games that reached its end, the average cards left in each hand;
 * - `drawPile`: reshuffles per game, hands that started a turn short, and the games with any.
 */
export function turnNumbers(summaries, affiliationOf = () => undefined) {
  const games = summaries.filter((game) => game.endTurn !== undefined);
  if (games.length === 0) return undefined;
  const perGame = (n, places = 2) => round(n / games.length, places);
  const endings = new Map();
  for (const { status, endTurn } of games) {
    const ending = endings.get(status.reason) ?? { reason: status.reason, games: 0, turnSum: 0, turns: {} };
    ending.games += 1;
    ending.turnSum += endTurn;
    ending.turns[endTurn] = (ending.turns[endTurn] ?? 0) + 1;
    endings.set(status.reason, ending);
  }
  const rival = Object.fromEntries(SIDES.map((s) => [s, { points: 0, picks: 0 }]));
  for (const game of games) {
    const counts = rivalCards(game.log, affiliationOf);
    for (const s of SIDES) for (const key of ["points", "picks"]) rival[s][key] += counts[s][key];
  }
  return {
    games: games.length,
    endings: [...endings.values()].map(({ reason, games: n, turnSum, turns }) => ({
      reason,
      games: n,
      averageTurn: round(turnSum / n, 2),
      turns,
    })),
    rivalCards: Object.fromEntries(
      SIDES.map((s) => [s, { points: perGame(rival[s].points), picks: perGame(rival[s].picks) }]),
    ),
    handsAtEraEnd: handsByEra(games),
    drawPile: {
      reshuffles: perGame(games.reduce((n, g) => n + g.drawPile.reshuffles, 0)),
      shortRefills: games.reduce((n, g) => n + g.drawPile.shortRefills, 0),
      gamesShort: games.filter((g) => g.drawPile.shortRefills > 0).length,
    },
  };
}

/** Per era, in the order first met: the games that reached its end and the average cards left in each hand. */
function handsByEra(games) {
  const eras = new Map();
  for (const game of games) {
    for (const { era, lio, sae } of game.handsAtEraEnd) {
      const row = eras.get(era) ?? { era, games: 0, lio: 0, sae: 0 };
      row.games += 1;
      row.lio += lio;
      row.sae += sae;
      eras.set(era, row);
    }
  }
  return [...eras.values()].map((r) => ({
    era: r.era,
    games: r.games,
    lio: round(r.lio / r.games, 2),
    sae: round(r.sae / r.games, 2),
  }));
}
