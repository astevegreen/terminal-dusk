// The play prompts' choices (#775): every card in the hand with the uses the decision allows for its kind (own, rival
// or neutral, sorted as whoseCard in the engine's decisions.ts), each named for what it does on the card: "Play the
// event", or "Play for 3 points" with "(SAE's event happens)" for a rival's card. The points are the card's label's;
// the UI works nothing out (hard rule 2). Split from cardPrompts.tsx, which draws them.
import type { CardId, PlayUse, Side } from "@terminal-dusk/engine";
import type { CardAffiliation, PromptProps } from "./promptTypes.ts";
import { SIDE_NAME } from "./displayText.ts";
import type { Choice } from "./promptChoices.tsx";

const USES: readonly PlayUse[] = ["event", "points"];

/**
 * Whose card this is from the deciding side's seat, which picks the decision's list of uses for it. A card
 * whose affiliation is unknown counts as neutral, as in the engine. The uses themselves come from the decision.
 */
function kindOf(card: CardId, side: Side, affiliation: CardAffiliation): "own" | "rival" | "neutral" {
  const owner = affiliation(card);
  if (owner === undefined || owner === "neutral") return "neutral";
  return owner === side ? "own" : "rival";
}

/**
 * "Play for 3 points", from the card's points as its label gives them; the UI works nothing out (hard rule 2). Never
 * "Spend 3 points": players read that as the card's price, with no points to pay it.
 */
function pointsText(points: number | undefined): string {
  if (points === undefined) return "Play for its points";
  return `Play for ${points} point${points === 1 ? "" : "s"}`;
}

/**
 * What a use's button says on its card (#775): "Play the event", or "Play for 3 points", with "(SAE's event
 * happens)" after it for a rival's card, whose event happens unless its points go to the tech race, which cancels it
 * (docs/design/core-loop.md; the rule is the engine's). The order question that follows does not name the tech race.
 */
function playText(as: PlayUse, card: CardId, side: Side, { affiliation, points }: Readonly<PromptProps>): string {
  if (as === "event") return "Play the event";
  const owner = affiliation(card);
  const rival = owner !== undefined && owner !== "neutral" && owner !== side ? owner : undefined;
  const text = pointsText(points?.(card));
  return rival === undefined ? text : `${text} (${SIDE_NAME[rival]}'s event happens unless you tech race)`;
}

/** Every card in the hand, with the uses the decision allows for that card's kind. */
export function playChoices(props: Readonly<PromptProps>): Choice[] {
  const { decision, hand, label, affiliation } = props;
  const options = decision.options;
  return hand.flatMap((card) => {
    const allowed: ReadonlySet<PlayUse> =
      "uses" in options ? new Set(options.uses[kindOf(card, decision.side, affiliation)]) : new Set<PlayUse>();
    return USES.filter((use) => allowed.has(use)).map((as): Choice => ({
      text: `${label(card)}: ${as}`,
      onCard: playText(as, card, decision.side, props),
      value: { kind: "playCardAs", card, as },
      cards: [card],
    }));
  });
}
