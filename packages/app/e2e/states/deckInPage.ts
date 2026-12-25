// Loaded into the app's page by pageDeck.ts (not a test file): what the tests ask of the deck the page was given, which
// is the frozen one when the test plays it (e2e/frozenDeck.ts). A test file's own import of the deck is the shipped one.
import {
  firstDeckCardName,
  firstDeckCardQuestion,
  firstDeckCardRules,
  firstDeckRuleset,
} from "@terminal-dusk/host/first-deck";
import type { PageDeck } from "./pageDeck.ts";

const longest: Record<string, { name: string; length: number }> = {};
for (const card of firstDeckRuleset.cards) {
  const length = (firstDeckCardRules(card.id) ?? "").length;
  if (length > (longest[card.era]?.length ?? -1)) longest[card.era] = { name: firstDeckCardName(card.id), length };
}
const deck: PageDeck = {
  longest: Object.fromEntries(Object.entries(longest).map(([era, { name }]) => [era, name])),
  cards: firstDeckRuleset.cards.map((card) => ({
    name: firstDeckCardName(card.id),
    id: card.id,
    affiliation: card.affiliation,
    leaves: card.flags?.removeAfterEvent === true,
    asks: firstDeckCardQuestion(card.id) !== undefined,
  })),
};
Object.assign(window, { pageDeck: deck });
