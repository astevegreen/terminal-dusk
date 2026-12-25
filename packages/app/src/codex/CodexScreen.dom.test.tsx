// @vitest-environment happy-dom
// The Codex (#1106): every card, by era and side, to read only. A free player reads Era 2, Era 3 and future cards too,
// with a "Full Game" note on those (owner, 24 Dec 2026), and nothing on the screen plays a card or starts a game.
import { firstDeckCardDetails } from "@terminal-dusk/host/card-details";
import { firstDeckCardName, firstDeckEraEvents, firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { describe, expect, it, vi } from "vitest";
import { acted, testScreen } from "../test/screen.ts";
import { CodexScreen } from "./CodexScreen.tsx";

const { screen, render, press } = testScreen();
const ERAS = ["era-1", "era-2", "era-3", "future"] as const;
/** What the Codex lists for an era: its cards, and the event that opens it. The older future cards are future cards. */
const inEra = (era: string) =>
  [...firstDeckRuleset.cards, ...firstDeckEraEvents].filter(
    (card) => (card.era === "future-early" ? "future" : card.era) === era,
  );

const listed = (): HTMLButtonElement[] => [...screen.querySelectorAll<HTMLButtonElement>(".codex-card")];
const names = (): string[] => listed().map((b) => b.querySelector(".strip-chip-name")!.textContent);
const shownName = (): string => screen.querySelector(".codex-face .hand-card-name")!.textContent;
const note = (): Element | null => screen.querySelector(".codex-note");
const radio = (era: string): HTMLInputElement => screen.querySelector(`input[value="${era}"]`)!;
const choose = (era: string): Promise<void> => acted(() => radio(era).click());

const open = (props: { owns?: boolean; checking?: boolean; onBack?: () => void } = {}): Promise<void> =>
  render(
    <CodexScreen owns={props.owns ?? false} checking={props.checking ?? false} onBack={props.onBack ?? (() => {})} />,
  );

describe("the Codex", () => {
  it("opens on Era 1 with its cards under their sides, and the first one's face", async () => {
    await open();
    expect(radio("era-1").checked).toBe(true);
    expect([...screen.querySelectorAll(".codex-list h2")].map((h) => h.textContent)).toEqual(["LIO", "SAE", "Neutral"]);
    expect(shownName()).toBe(names()[0]);
    expect(listed()[0]!.getAttribute("aria-current")).toBe("true");
  });

  it("holds every card and era's event, each in its own era, the future cards under their own", async () => {
    await open();
    const seen: string[] = [];
    for (const era of ERAS) {
      await choose(era);
      expect(names().sort(), era).toEqual(
        inEra(era)
          .map((card) => firstDeckCardName(card.id))
          .sort(),
      );
      seen.push(...names());
    }
    expect(seen).toHaveLength(firstDeckRuleset.cards.length + firstDeckEraEvents.length);
    expect(screen.querySelector(".codex-era")!.textContent).toContain("Future cards");
  });

  it("shows the card tapped, with its history note", async () => {
    await open();
    await acted(() => listed()[3]!.click());
    expect(shownName()).toBe(names()[3]);
    const card = firstDeckRuleset.cards.find((c) => firstDeckCardName(c.id) === names()[3])!;
    expect(screen.querySelector(".card-history-text")!.textContent).toBe(firstDeckCardDetails(card.id)!.history);
  });

  it("moves along the list with the arrow keys, which is one stop for Tab", async () => {
    await open();
    expect(listed().filter((b) => b.tabIndex === 0)).toHaveLength(1);
    await acted(() => {
      listed()[0]!.focus();
      listed()[0]!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    });
    expect(document.activeElement).toBe(listed()[1]);
    expect(shownName()).toBe(names()[1]);
    expect(listed()[1]!.tabIndex).toBe(0);
  });

  it("notes Full Game on a free player's later cards, and not on Era 1's", async () => {
    await open();
    expect(note()).toBeNull();
    for (const era of ERAS.slice(1)) {
      await choose(era);
      expect(note()?.textContent, era).toContain("Full Game");
    }
  });

  it("notes nothing for an owner, or before what the player owns is known", async () => {
    for (const props of [{ owns: true }, { checking: true }]) {
      await open(props);
      await choose("era-2");
      expect(note()).toBeNull();
      await choose("era-1");
    }
  });

  it("offers no way to play a card or start a game: Back and the cards are its only buttons", async () => {
    const onBack = vi.fn();
    await open({ onBack });
    await choose("era-3");
    const others = [...screen.querySelectorAll("button")].filter((b) => !b.classList.contains("codex-card"));
    expect(others.map((b) => b.textContent)).toEqual(["Back"]);
    await press("Back");
    expect(onBack).toHaveBeenCalledOnce();
  });
});
