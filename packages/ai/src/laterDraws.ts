// The Contingency draws an answer makes that the guess ordered (docs/design/contingency-deck.md): a realignment's two
// draws, one from each side's deck, and a card in play whose program draws after the action. The numbers left in each
// deck are public and only their order is guessed, so Medium tries each number in turn for the first draw the guess
// still decides and weighs it by its share of what is left, as drawVariants does for an intervention (techRace.ts).
// Reads only the guessed state Medium already made from its view.
import type { DeckId, GameEvent, reconstruct } from "@terminal-dusk/engine";

type Guessed = ReturnType<typeof reconstruct>;

/** How many numbers at the top of each deck's guessed order are already set: the draws they stand for are weighed. */
export type Fixed = Partial<Record<DeckId, number>>;

/** One way a draw can go: the state with its number next in the deck, and its chance. */
export type DrawBranch = { state: Guessed; weight: number };

/**
 * The deck of the first draw in `events` whose number the guess picked: past the numbers `fixed` already set for its
 * deck. A draw after its deck was rebuilt (a reshuffle) is not counted: its order comes from the game's generator,
 * which the guess fixes. Null when every draw was set.
 */
export function unfixedDraw(events: readonly GameEvent[], fixed: Fixed): DeckId | null {
  const drawn: Fixed = {};
  const rebuilt = new Set<DeckId>();
  for (const event of events) {
    if (event.kind === "contingencyDeckReshuffled") rebuilt.add(event.deck);
    if (event.kind !== "contingencyDrawn" || rebuilt.has(event.deck)) continue;
    const count = (drawn[event.deck] ?? 0) + 1;
    drawn[event.deck] = count;
    if (count > (fixed[event.deck] ?? 0)) return event.deck;
  }
  return null;
}

/**
 * The ways the draw from `deck` after its first `at` numbers can go: each different number left after them, in
 * ascending order, put next in the deck's order (the rest after it), weighted by how many of it are left over how many
 * cards are. The weights add up to 1. The branch whose order is the guess's own is `state` itself, so what an answer
 * does there is known already.
 */
export function drawBranches(state: Guessed, deck: DeckId, at: number): DrawBranch[] {
  const order = state.secret.contingency[deck];
  const before = order.slice(0, at);
  const rest = order.slice(at);
  const numbers = [...new Set(rest)].sort((a, b) => a - b);
  return numbers.map((next) => {
    const weight = rest.filter((n) => n === next).length / rest.length;
    if (next === rest[0]) return { state, weight };
    const others = [...rest];
    others.splice(others.indexOf(next), 1);
    const contingency = { ...state.secret.contingency, [deck]: [...before, next, ...others] };
    return { state: { ...state, secret: { ...state.secret, contingency } }, weight };
  });
}
