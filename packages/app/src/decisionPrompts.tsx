// One prompt component per DecisionKind. A new kind without an entry here fails the type check (hard rule 9).
// The prompts only list what a decision asks. They do not work out what is legal: an illegal pick is
// refused by the transport and the screen shows the refusal (.claude/rules/app.md, no rules logic).
// The play prompt sorts each card into own, rival or neutral by its affiliation and the deciding side (the same
// sort as whoseCard in the engine's decisions.ts), then takes the uses allowed for that kind from the decision.
import type { DecisionKind } from "@terminal-dusk/engine";
import { ChooseActionPrompt, PlaceInfluencePrompt, RealignPrompt } from "./actionPrompts.tsx";
import {
  ChooseCardPrompt,
  DiscardCardsPrompt,
  ExtraPlayPrompt,
  PlayCardAsPrompt,
  RivalEventOrderPrompt,
  YesNoPrompt,
} from "./cardPrompts.tsx";
import { BidContingencyPrompt, OpeningOrderPrompt } from "./openingPrompts.tsx";
import type { PromptComponent } from "./promptTypes.ts";

export { askingCard } from "./promptTypes.ts";
export type { CardAffiliation, CardQuestion, PromptComponent, PromptPlace, PromptProps } from "./promptTypes.ts";

export const decisionPrompts: Record<DecisionKind, PromptComponent> = {
  yesNo: YesNoPrompt,
  chooseCard: ChooseCardPrompt,
  playCardAs: PlayCardAsPrompt,
  rivalEventOrder: RivalEventOrderPrompt,
  discardCards: DiscardCardsPrompt,
  placeInfluence: PlaceInfluencePrompt,
  chooseAction: ChooseActionPrompt,
  realign: RealignPrompt,
  extraPlay: ExtraPlayPrompt,
  bidContingency: BidContingencyPrompt,
  openingOrder: OpeningOrderPrompt,
};
