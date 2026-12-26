// @vitest-environment happy-dom
// The older future cards in the Codex (#1106): a card of the turn 10 entry is listed among the future cards.
import { firstDeckCardName, firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { expect, it } from "vitest";
import { acted, testScreen } from "../test/screen.ts";
import { CodexScreen } from "./CodexScreen.tsx";

const { screen, render } = testScreen();

it("lists an older future card under the future cards, with no choice of its own", async () => {
  // Allied Drone Wall enters on turn 10, so its era is not the future cards' own.
  expect(firstDeckRuleset.cards.find((c) => c.id === "ef-lio-001")?.era).toBe("future-early");
  await render(<CodexScreen owns checking={false} onBack={() => {}} />);
  const radios = [...screen.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
  expect(radios.map((r) => r.value)).toEqual(["era-1", "era-2", "era-3", "future"]);
  await acted(() => radios[3]!.click());
  const names = [...screen.querySelectorAll(".codex-card .strip-chip-name")].map((n) => n.textContent);
  expect(names).toContain(firstDeckCardName("ef-lio-001"));
});
