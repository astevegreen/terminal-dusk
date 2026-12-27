// The region header (#773; docs/design/screen-layout.md, Furniture): shown whenever the view is zoomed in past the
// whole map, it names one region, says both sides' standing in words and whether it is closed, and has arrows that
// step through the regions. It holds every region's words at once and shows the one marked current, so the map's
// controller can change it as the view settles without a React render (Decision 6).
import type { InfluenceEntry, PublicState } from "@terminal-dusk/engine";
import { sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { treeOf } from "../../online/test/screenTree.ts";
import { baseFrame, withMap } from "../test/mapFixture.ts";
import { layoutFor } from "./layoutFor.ts";
import { RegionHeader, showInHeader } from "./RegionHeader.tsx";

const fixturePub: PublicState = withMap(baseFrame()).view.public;
const sixMap = sixRegionMapConfig().setup.map!;
const era = sixMap.battlegrounds[0]!.era;
const pubWith = (influence: InfluenceEntry[], escalation = 0): PublicState => ({
  ...fixturePub,
  map: sixMap,
  era,
  influence,
  escalation,
});

const header = (pub: PublicState, onStep: (by: 1 | -1) => void = () => {}) => (
  <RegionHeader pub={pub} layout={layoutFor(pub.map!)} onStep={onStep} />
);

/** One region's words in the header: its name and its standing line. */
function wordsOf(pub: PublicState, region: string): { name: string; standing: string } {
  const html = renderToString(header(pub));
  const found = new RegExp(
    `<p class="dm-head-region" data-region="${region}" data-tone="\\d"(?: data-closed="true")?><strong>([^<]*)</strong>(?:<span>([^<]*)</span>)?(?:<button[^>]*></button>)?</p>`,
  ).exec(html)!;
  return { name: found[1]!, standing: found[2] ?? "" };
}

describe("the header names a region, both sides' standing in words, and whether it is closed (#773)", () => {
  const known = pubWith([
    { country: "italy", lio: 3, sae: 0 },
    { country: "poland", lio: 3, sae: 0 },
  ]);

  it("says each side's level and points in words for a known position", () => {
    expect(wordsOf(known, "europe")).toEqual({ name: "Europe", standing: "LIO ahead, 6 · SAE controls no country, 0" });
  });

  it("holds every region of the map, in the order the arrows step through them", () => {
    const ids = [...renderToString(header(known)).matchAll(/<p class="dm-head-region" data-region="([^"]+)"/g)];
    expect(ids.map((m) => m[1])).toEqual([
      "americas",
      "europe",
      "middle-east-north-africa",
      "sub-saharan-africa",
      "eastern-europe-central-asia",
      "east-south-asia",
    ]);
  });

  it("says closed for a region Escalation has closed, and only for that one", () => {
    const first = sixMap.closingOrder[0]!;
    const pub = pubWith([], 3);
    expect(wordsOf(pub, first).standing).toBe("LIO controls no country, 0 · SAE controls no country, 0 · closed");
    expect(renderToString(header(pub)).match(/ · closed</g)).toHaveLength(1);
    expect(renderToString(header(pubWith([], 2)))).not.toContain("closed");
  });

  it("marks a closed region's line data-closed, so its name takes the closed colour, and no other region's", () => {
    const first = sixMap.closingOrder[0]!;
    const html = renderToString(header(pubWith([], 3)));
    const marked = [...html.matchAll(/<p class="dm-head-region" data-region="([^"]+)"[^>]*data-closed="true"/g)];
    expect(marked.map((m) => m[1])).toEqual([first]);
    expect(renderToString(header(pubWith([], 2)))).not.toContain("data-closed");
  });

  it("names the region alone on a map without scoring, with closed once Escalation closes it", () => {
    expect(wordsOf(fixturePub, "west")).toEqual({ name: "Western Shore", standing: "" });
    const shut: PublicState = { ...fixturePub, map: { ...fixturePub.map!, closingOrder: ["west"] }, escalation: 3 };
    expect(wordsOf(shut, "west")).toEqual({ name: "Western Shore", standing: "closed" });
  });
});

describe("the header's arrows (#773)", () => {
  it("are two named buttons, which the keyboard reaches and presses, stepping back and forward", () => {
    const steps: number[] = [];
    const element = header(pubWith([]), (by) => steps.push(by));
    const html = renderToString(element);
    const [previous, next] = treeOf(element).buttons;
    expect(html).toContain('<button type="button" class="dm-step" aria-label="Previous region">');
    expect(html).toContain('<button type="button" class="dm-step" aria-label="Next region">');
    expect(html).not.toContain("tabindex");
    previous!.press();
    next!.press();
    expect(steps).toEqual([-1, 1]);
  });

  it("is a landmark with a live line that reads out the region it changes to", () => {
    const html = renderToString(header(pubWith([])));
    expect(html).toMatch(/^<nav class="dm-header" aria-label="Region shown">/);
    expect(html).toContain('<p class="dm-head-live" aria-live="polite"></p>');
  });
});

describe("showing one region in the header", () => {
  it("marks that region's words current and no other", () => {
    const entries = ["americas", "europe"].map((region) => {
      const set = new Set<string>(region === "americas" ? ["data-current"] : []);
      return {
        set,
        dataset: { region },
        children: [],
        toggleAttribute: (name: string, on: boolean) => (on ? set.add(name) : set.delete(name)),
      };
    });
    const nav = { querySelectorAll: () => entries, querySelector: () => null } as unknown as HTMLElement;
    showInHeader(nav, "europe");
    expect(entries.map((e) => [...e.set])).toEqual([[], ["data-current"]]);
  });

  it("does nothing before the header is on screen", () => {
    expect(() => showInHeader(null, "europe")).not.toThrow();
  });
});
