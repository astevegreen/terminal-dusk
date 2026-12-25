// Loaded into the app's page by replaySteps.ts `longestCards` (not a test file): the longest rules texts of the deck the
// page was given, which is the frozen one when the test plays it (e2e/frozenDeck.ts).
import { firstDeckCardName, firstDeckCardRules, firstDeckRuleset } from "@terminal-dusk/host/first-deck";

const longest: Record<string, { name: string; length: number }> = {};
for (const card of firstDeckRuleset.cards) {
  const length = (firstDeckCardRules(card.id) ?? "").length;
  if (length > (longest[card.era]?.length ?? -1)) longest[card.era] = { name: firstDeckCardName(card.id), length };
}
Object.assign(window, {
  longestCardNames: Object.fromEntries(Object.entries(longest).map(([era, { name }]) => [era, name])),
});
