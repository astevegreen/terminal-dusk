import { abilityError, abilityState } from "./abilities.ts";
import { handSizeError, rulesetError, setupCardsError } from "./cardChecks.ts";
import { contingencyError, shuffleContingency } from "./contingency.ts";
import { setupEraEventsError } from "./eraEventChecks.ts";
import { erasError } from "./eras.ts";
import { ESCALATION_START } from "./escalation.ts";
import { mapError, mapState } from "./mapChecks.ts";
import { scoreState } from "./scoring.ts";
import { techRaceState } from "./techRace.ts";
import { credibilityState } from "./credibility.ts";
import { deckTopError, stackedDrawPile } from "./deckTop.ts";
import { seedRng } from "./rng.ts";
import { seedHash } from "./sha256.ts";
import { openBid, openingDecksError, openingState } from "./opening.ts";
import { newBudget } from "./stack.ts";
import { startTurn } from "./turn.ts";
import type { EraEntry, GameEvent, GameState, Result, Ruleset, Seed, Setup } from "./types.ts";

/**
 * Builds a starting game, open at the first turn's opening pick, or at the opening's bid when the map has an opening.
 * Bad input returns an error; it never throws.
 */
export function createGame(
  ruleset: Ruleset,
  setup: Setup,
  seed: Seed,
): Result<{ state: GameState; events: GameEvent[] }> {
  if (typeof seed !== "string" || seed.length === 0) {
    return { ok: false, error: { code: "invalidSeed", message: "The seed must not be empty." } };
  }
  const badRuleset = rulesetError(ruleset);
  if (badRuleset) return { ok: false, error: badRuleset };
  if (typeof setup?.seedHash !== "string" || setup.seedHash.length === 0) {
    return { ok: false, error: { code: "invalidSetup", message: "The setup needs a seedHash." } };
  }
  if (setup.seedHash !== seedHash(seed)) {
    return { ok: false, error: { code: "seedMismatch", message: "The setup's seedHash is not the hash of the seed." } };
  }
  const lists = [setup.hands?.lio, setup.hands?.sae, setup.deck];
  if (!lists.every((l) => Array.isArray(l))) {
    return {
      ok: false,
      error: { code: "invalidSetup", message: "The setup needs hands for both sides and a deck." },
    };
  }
  for (const [name, value] of [
    ["turns", setup.turns],
    ["playsPerTurn", setup.playsPerTurn],
    ["handSize", setup.handSize],
  ] as const) {
    if (!Number.isInteger(value) || value < 1) {
      return {
        ok: false,
        error: { code: "invalidSetup", message: `The setup's ${name} must be a whole number, 1 or more.` },
      };
    }
  }
  const badDecks = contingencyError(setup);
  if (badDecks) return { ok: false, error: badDecks };
  const badCards =
    erasError(setup) ??
    setupEraEventsError(ruleset, setup) ??
    setupCardsError(ruleset, setup) ??
    handSizeError(ruleset, setup);
  if (badCards) return { ok: false, error: badCards };
  const badMap = mapError(setup) ?? openingDecksError(setup) ?? abilityError(setup) ?? deckTopError(setup);
  if (badMap) return { ok: false, error: badMap };
  // The hands keep the setup's order; the turn 1 refill fills them from the draw pile. One generator shuffles the
  // draw pile, then LIO's Contingency deck, then SAE's; this order never changes, so a seed always gives the same game.
  // A stacked deckTop sits above the shuffled rest (deckTop.ts).
  const drawPile = stackedDrawPile(seedRng(seed), setup);
  const decks = shuffleContingency(drawPile.state, setup);
  const state: GameState = {
    public: {
      turn: 1,
      turns: setup.turns,
      playsPerTurn: setup.playsPerTurn,
      handSize: setup.handSize,
      playsMade: 0,
      inPlay: [],
      inPlayBy: [],
      discard: [],
      removed: [],
      pending: [],
      stack: [],
      status: { kind: "active" },
      contingency: decks.open,
      modifiers: [],
      triggers: [],
      turnEndFired: false,
      markers: [],
      // Only a setup with a map adds the map, influence, Escalation and the era, so a game without one starts exactly
      // as before. mapError has made sure a setup with a map names its first era.
      ...(setup.map === undefined
        ? {}
        : {
            ...mapState(setup.map),
            escalation: ESCALATION_START,
            ...scoreState(setup.map),
            era: setup.firstEra!,
            ...techRaceState(setup.map),
            ...credibilityState(setup.map),
            ...openingState(setup.map),
          }),
      ...abilityState(setup),
    },
    private: {
      lio: { hand: [...setup.hands.lio], picks: [], knowledge: [] },
      sae: { hand: [...setup.hands.sae], picks: [], knowledge: [] },
    },
    secret: {
      rng: decks.rng,
      deck: drawPile.items,
      eras: (setup.eras ?? []).map(copyEra),
      contingency: decks.order,
    },
    meta: { ruleset: ruleset.id, seedHash: setup.seedHash, seq: 0 },
  };
  // A map with an opening starts on its bid, before turn 1 (opening.ts). Otherwise the first turn opens through the
  // stack, so the step budget covers createGame too.
  const events: GameEvent[] = [];
  if (state.public.opening !== undefined) {
    openBid(state);
    return { ok: true, value: { state, events } };
  }
  const error = startTurn(ruleset, state, events, newBudget(ruleset));
  return error ? { ok: false, error } : { ok: true, value: { state, events } };
}

/** A copy of an era entry, so the state shares nothing with the setup. extendsEra and eraEvent only when the entry has them. */
const copyEra = ({ era, turn, cards, extendsEra, eraEvent }: EraEntry): EraEntry => ({
  era,
  turn,
  cards: [...cards],
  ...(extendsEra === true ? { extendsEra } : {}),
  ...(eraEvent === undefined ? {} : { eraEvent }),
});
