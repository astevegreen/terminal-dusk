// @vitest-environment happy-dom
// The older future cards in the Codex (#1106): a card of the turn 10 entry is listed among the future cards. No shipped
// card has that entry's era yet, so this gives it to one of them.
import { firstDeckCardName } from "@terminal-dusk/host/first-deck";
import { expect, it, vi } from "vitest";
import { acted, testScreen } from "../test/screen.ts";
import { CodexScreen } from "./CodexScreen.tsx";

vi.mock("@terminal-dusk/host/first-deck", async (real) => {
  const deck = await real<typeof import("@terminal-dusk/host/first-deck")>();
  const cards = deck.firstDeckRuleset.cards.map((c) => (c.id === "ef-lio-001" ? { ...c, era: "future-early" } : c));
  return { ...deck, firstDeckRuleset: { ...deck.firstDeckRuleset, cards } };
});

const { screen, render } = testScreen();

it("lists an older future card under the future cards, with no choice of its own", async () => {
  await render(<CodexScreen owns checking={false} onBack={() => {}} />);
  const radios = [...screen.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
  expect(radios.map((r) => r.value)).toEqual(["era-1", "era-2", "era-3", "future"]);
  await acted(() => radios[3]!.click());
  const names = [...screen.querySelectorAll(".codex-card .strip-chip-name")].map((n) => n.textContent);
  expect(names).toContain(firstDeckCardName("ef-lio-001"));
});
