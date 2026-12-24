// A hand chip's marks (#1106): at most two small icons, the Escalation warning first, then once-only, each with a
// shape and a name of its own, and both said in the chip's name. Which cards carry them comes from the card data.
// That they fit a chip is in e2e/chipMarks.e2e.ts.
import { firstDeckCardDetails } from "@terminal-dusk/host/card-details";
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChipFace, chipName } from "./handCards.tsx";
import type { StripChip } from "./handCards.tsx";

const chip = (card: string): StripChip => ({ card, name: "A card", points: 2, side: "lio" });
/** The first card with exactly these of the two marked badges. */
const cardWith = (up: boolean, once: boolean): string => {
  const found = firstDeckRuleset.cards.find(({ id }) => {
    const badges = firstDeckCardDetails(id)!.badges;
    return badges.includes("Escalation up") === up && badges.includes("Once only") === once;
  });
  expect(found, `a card with Escalation up ${up}, once only ${once}`).toBeDefined();
  return found!.id;
};
const face = (card: string): string => renderToStaticMarkup(<ChipFace chip={chip(card)} />);
const icons = (html: string): string[] => [...html.matchAll(/<svg role="img" aria-label="([^"]+)"/g)].map((m) => m[1]!);

describe("a hand chip's marks (#1106)", () => {
  it("shows the Escalation warning first, then once-only", () => {
    expect(icons(face(cardWith(true, true)))).toEqual(["Raises Escalation", "Once only"]);
  });

  it("shows only the mark a card has, and none for a card with neither", () => {
    expect(icons(face(cardWith(true, false)))).toEqual(["Raises Escalation"]);
    expect(icons(face(cardWith(false, true)))).toEqual(["Once only"]);
    expect(face(cardWith(false, false))).not.toContain("<svg");
    expect(face("no-such-card")).not.toContain("<svg");
  });

  it("gives each mark a shape of its own, not only a colour", () => {
    const shapes = [...face(cardWith(true, true)).matchAll(/<svg.*?<\/svg>/g)].map((m) =>
      m[0].replaceAll(/ aria-label="[^"]*"|<title>[^<]*<\/title>/g, ""),
    );
    expect(new Set(shapes).size).toBe(2);
  });

  it("says the marks in the chip's name, after its points and side", () => {
    expect(chipName(chip(cardWith(true, true)))).toBe("A card, 2 points, LIO card, raises Escalation, once only");
    expect(chipName(chip(cardWith(false, false)))).toBe("A card, 2 points, LIO card");
  });
});
