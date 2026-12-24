// Shared types of the AI package.

/** How the evaluation weighs what it knows. Plain numbers and flags, so a tier is just a data object. */
export type Weights = {
  ops: number;
  rivalCard: number;
  noise: number;
  /**
   * Easy only (#1090): for an intervention, times its chance of a result of 1 or more; and with it set, an intervention
   * with no chance, or that would be the side's own crisis, is skipped while anything else is legal. Left out, Easy
   * picks among interventions on the noise alone, as before #1090.
   */
  odds?: number;
  /**
   * Easy only (#1164): a card answer that would be the side's own Escalation crisis, at once or forced later this turn
   * (Medium's safety check, safety.ts), is skipped while a safe answer is legal. Left out, Easy may blunder into one.
   */
  avoidCrisis?: boolean;
  /** Easy only (#1090, #1104): for a placement, times how much better it leaves the board (boardValue). Left out, 0. */
  place?: number;
};

/**
 * The Medium tier's weights: Easy's three, plus how it values the board it would leave (evaluate.ts) and Escalation
 * (safety.ts). `region`: per point of era-end region scoring it leads by. `progress`: per country, per share of the way
 * to controlling it. `battleground`: a battleground country counts 1 + this times as much as another; a country on
 * only a later era's list counts that times `later`. `closed`: a closed region's terms count 1 + this times as much
 * (half of it for the region closing at the next Escalation level). `crisis`: per point of score a self-caused
 * crisis is expected to cost. `trap`: for raising Escalation to where the share of unseen cards that would cause the
 * rival a crisis is 1. `tech`: per step the tech race marker leans the side's way. `techBonus`: for holding a
 * first-there +1 on the next tech race draw. `techRealign`, `techIntervene`, `techExtraPlay`, `techOpening`: for
 * holding each step's power (docs/design/tech-race.md, "What each step gives"): +1 in realignments, +1 to
 * interventions, Hypersonics' extra play, and seeing the rival's opening card first.
 */
export type MediumWeights = Weights & {
  region: number;
  progress: number;
  battleground: number;
  later: number;
  closed: number;
  crisis: number;
  trap: number;
  tech: number;
  techBonus: number;
  techRealign: number;
  techIntervene: number;
  techExtraPlay: number;
  techOpening: number;
  /** In the opening before turn 1, any placement scored within this of the best may be picked (#1104). */
  openingSlack: number;
  /**
   * #1132: a lead card scores this times what its event does to the board (lead.ts) instead of `ops` times its points,
   * which a lead card never spends; so leading the rival's card costs what its event gives the rival. Left out or 0, a
   * lead card scores its points, whoever owns it, as before.
   */
  lead?: number;
  /**
   * #1106: a card play, and a yes or no or the order inside an event, scores this times what the play comes to once it
   * is done (eventLook.ts) instead of `ops` times the card's points. Left out or 0, it scores its points, as before.
   */
  events?: number;
  /** #1106: what one action point is worth on the board's scale, for points a play only makes likely (eventLook.ts). */
  point?: number;
  /**
   * #1151: a credibility gap the side is heading for (credibility.ts) costs this times the score track's move, in
   * region points. Left out or 0, Credibility is not weighed, as before.
   */
  credibility?: number;
  /** #1151: the share of that cost charged while a later play this turn, with a card that has the points, could still cover it. */
  credibilityLater?: number;
};

/**
 * The Hard tier's weights: Medium's, plus the size of its search (hard.ts). `guesses`: how many hidden parts it
 * guesses. `candidates`: how many of Medium's best card answers it tries on each. `rounds`: how many more card
 * plays each side makes in a rollout (rollout.ts). `timeMs`: when a clock is given, the search stops once this many
 * milliseconds have passed, keeping the guesses already finished.
 */
export type HardWeights = MediumWeights & { guesses: number; candidates: number; rounds: number; timeMs: number };
