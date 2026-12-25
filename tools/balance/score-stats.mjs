// The score numbers of the balance report, on a map with scoring (R21: docs/design/map-and-points.md, "Scoring").
// One game's numbers come only from the public part of what the host hands out: the score track at the start and at
// the end, the final status, and the regionScored events (what each region gave each side at an era's end). The
// amounts, the bonus per battleground and the clamping are the engine's own; nothing here re-works them.
export const SIDES = ["lio", "sae"];
/** How a game with a map and scoring ended: the track end, the side ahead after the last era, or an even track. */
export const HOWS = ["trackEnd", "ahead", "even"];
/**
 * What moved the track over its end: a region's scoring, an escalation crisis, anything else (a card, a tech race), or
 * a credibility gap (only on a map with Credibility, #1068).
 */
export const END_CAUSES = ["region", "crisis", "other", "credibility"];

const round = (n, places) => Math.round(n * 10 ** places) / 10 ** places;
const average = (values) => (values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length);

/** The way a game ended, from its final status: a track end, a winner on the turn limit, or no winner (even). */
export function howEnded(status) {
  if (status.reason === "trackEnd") return "trackEnd";
  return status.winner === null ? "even" : "ahead";
}

/**
 * One game's score numbers, or null when the game has no score track (`start` undefined). `rows` are the game's
 * regionScored events in order, each { era, region, lio, sae }; `status` is the final status. The deciding region is
 * the one that pushed the track over its end (trackEnd), else the one that moved the track most towards the winner
 * over the whole game (the earliest, on a tie); an even game has none. `endCause` is what moved the track over its
 * end (trackEndCause in play.mjs): only "region" names a deciding region; after a crisis or any other end the last
 * region scored did not decide the game, so there is none. `crisisMoves` is how far the game's escalation
 * crises moved the track, towards SAE positive (#910: interventions make crises common, and each moves the score).
 * The last argument holds `credibilityMoves`, how far its credibility gaps moved it (#1105, audit B34), `cardMoves`,
 * how far its cards moved it (#1106), and `capHeld`, how far the era scorings' cap (`maxMove`, #1112) held the track
 * back from where their worth would have put it (capHeldBack), each towards SAE positive. Unless the track's end cut a
 * move short, the region rows and the crisis, credibility and card moves, less what the cap held back, add up to the
 * track's whole move (the tech race's era bonus can move it too).
 */
export function scoreSummary(
  start,
  final,
  status,
  rows,
  crisisMoves = 0,
  endCause = "region",
  { credibilityMoves = 0, cardMoves = 0, capHeld = 0 } = {},
) {
  if (start === undefined || final === undefined) return null;
  const how = howEnded(status);
  let decider = null;
  if (how === "trackEnd") decider = endCause === "region" ? (rows.at(-1)?.region ?? null) : null;
  else if (how === "ahead") {
    const towards = new Map();
    for (const row of rows) towards.set(row.region, (towards.get(row.region) ?? 0) + (row.sae - row.lio));
    const sign = status.winner === "sae" ? 1 : -1;
    let best = 0;
    for (const [region, swing] of towards) {
      if (swing * sign > best) {
        best = swing * sign;
        decider = region;
      }
    }
  }
  return {
    start,
    final,
    winner: status.winner,
    how,
    decider,
    rows,
    crisisMoves,
    credibilityMoves,
    cardMoves,
    capHeld,
    endCause: how === "trackEnd" ? endCause : null,
  };
}

/**
 * How far the era scorings' cap held the score track back, towards SAE positive (#1096, #1112): for each scoringCapped
 * event, the scoring's worth beyond the cap. A scoring the cap held 14 steps towards LIO at 10 gives -4.
 */
export function capHeldBack(events) {
  let held = 0;
  for (const event of events) {
    if (event.kind === "scoringCapped") held += event.worth - Math.sign(event.worth) * event.cap;
  }
  return held;
}

/** Rows for one group key: games that scored it, average points each side got and the net swing (SAE minus LIO). */
function swings(summaries, keyOf) {
  const groups = new Map();
  for (const game of summaries) {
    const perGame = new Map();
    for (const row of game.score.rows) {
      const key = keyOf(row);
      const own = perGame.get(key) ?? { lio: 0, sae: 0 };
      own.lio += row.lio;
      own.sae += row.sae;
      perGame.set(key, own);
    }
    for (const [key, own] of perGame) {
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(own);
    }
  }
  return [...groups].map(([key, list]) => ({
    key,
    games: list.length,
    lio: round(average(list.map((p) => p.lio)), 2),
    sae: round(average(list.map((p) => p.sae)), 2),
    swing: round(average(list.map((p) => p.sae - p.lio)), 2),
  }));
}

/** For each way a game can end: how many games, their share, and each side's wins (none for an even track). */
function resultsByHow(games, share) {
  const results = {};
  for (const how of HOWS) {
    const ofHow = games.filter((g) => g.score.how === how);
    results[how] = { games: ofHow.length, share: share(ofHow.length) };
    if (how === "trackEnd") {
      for (const cause of END_CAUSES) results[how][cause] = ofHow.filter((g) => g.score.endCause === cause).length;
    }
    if (how === "even") continue;
    for (const side of SIDES) results[how][side] = ofHow.filter((g) => g.score.winner === side).length;
  }
  return results;
}

/** How many games each region decided. */
function decidedCounts(games) {
  const decided = new Map();
  for (const g of games) {
    if (g.score.decider !== null) decided.set(g.score.decider, (decided.get(g.score.decider) ?? 0) + 1);
  }
  return decided;
}

/** The values of `pick(row)` over every scored row, in the order first seen. */
function firstSeen(games, pick) {
  return [...new Set(games.flatMap((g) => g.score.rows.map(pick)))];
}

/**
 * The report's score numbers for `summaries` (each with its `score` from scoreSummary): where the track ended, how
 * games ended and who won, the average swing (SAE points minus LIO points, so positive favours SAE) per era and per
 * region over the games that scored it, how often each region decided a game, and how far crises and credibility gaps
 * moved the track, and the era scorings' cap held it back, per game on average (`moves`, towards SAE positive). Undefined when no game has a track.
 */
export function scoreNumbers(summaries) {
  const games = summaries.filter((game) => game.score !== null && game.score !== undefined);
  if (games.length === 0) return undefined;
  const n = games.length;
  const share = (count) => round(count / n, 3);
  const finals = games.map((g) => g.score.final);
  const results = resultsByHow(games, share);
  const decided = decidedCounts(games);
  const regionOrder = firstSeen(games, (row) => row.region);
  const eraOrder = firstSeen(games, (row) => row.era);
  const sorted = (rows, order) => order.map((key) => rows.find((r) => r.key === key)).filter(Boolean);
  return {
    games: n,
    start: games[0].score.start,
    final: { average: round(average(finals), 2), min: Math.min(...finals), max: Math.max(...finals) },
    sideWins: Object.fromEntries(SIDES.map((s) => [s, games.filter((g) => g.score.winner === s).length])),
    results,
    moves: {
      crisis: round(average(games.map((g) => g.score.crisisMoves)), 2),
      credibility: round(average(games.map((g) => g.score.credibilityMoves ?? 0)), 2),
      capHeld: round(average(games.map((g) => g.score.capHeld ?? 0)), 2),
    },
    perEra: sorted(
      swings(games, (row) => row.era),
      eraOrder,
    ).map(({ key, ...rest }) => ({ era: key, ...rest })),
    perRegion: sorted(
      swings(games, (row) => row.region),
      regionOrder,
    ).map(({ key, ...rest }) => ({
      region: key,
      ...rest,
      decided: decided.get(key) ?? 0,
      decidedShare: share(decided.get(key) ?? 0),
    })),
  };
}
