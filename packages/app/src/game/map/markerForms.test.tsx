// A country's two forms (#772): every marker holds its plaque and its badge, and the wrapper's data-form shows one
// (markers.css). The badge's five looks come from its lead, its controller and its battleground mark; a reader hears
// the same name in either form; and a tapped country's details box says the country in words.
import type { ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CountryDetails, DETAILS_W, detailsPlace } from "./CountryDetails.tsx";
import type { CountryFacts } from "./countryFacts.ts";
import { Marker, badgeText, leadOf, markerText } from "./Marker.tsx";
import type { MarkerProps } from "./Marker.tsx";
import { PLAQUE } from "./markerForm.ts";

const base: MarkerProps = {
  id: "cuba",
  name: "Cuba",
  short: "Cuba",
  region: "Americas",
  x: 300,
  y: 200,
  lio: 0,
  sae: 0,
  stability: 3,
  control: "none",
  battleground: false,
  touched: false,
  on: { tap: () => {}, reveal: () => {} },
};
const html = (over: Partial<MarkerProps>): string => renderToString(<Marker {...base} {...over} />);
const badgeOf = (markup: string): string =>
  /<span class="dm-badge" aria-hidden="true">([^<]*)<\/span>/.exec(markup)![1]!;

describe("a badge's five looks", () => {
  it("filled in the controller's colour when controlled: its lead and its controller are the same side", () => {
    const m = html({ lio: 0, sae: 4, control: "sae" });
    expect(m).toContain('data-lead="sae"');
    expect(m).toContain('data-control="sae"');
    expect(badgeOf(m)).toBe("4");
  });
  it("outlined in the leader's colour when only ahead: a lead, but nobody controls it", () => {
    const m = html({ lio: 2, sae: 1, control: "none" });
    expect(m).toContain('data-lead="lio"');
    expect(m).toContain('data-control="none"');
    expect(badgeOf(m)).toBe("1");
  });
  it('"=" when tied', () => {
    const m = html({ lio: 2, sae: 2 });
    expect(m).toContain('data-lead="tie"');
    expect(badgeOf(m)).toBe("=");
  });
  it("a dot when empty", () => {
    const m = html({ lio: 0, sae: 0 });
    expect(m).toContain('data-lead="empty"');
    expect(badgeOf(m)).toBe("·");
  });
  it("a ring on a battleground, whatever it shows", () => {
    expect(html({ battleground: true })).toContain('data-battleground="true"');
    expect(html({ battleground: false })).not.toContain("data-battleground");
  });
  it("shows the net influence, from either side", () => {
    expect([leadOf(5, 2), badgeText(5, 2)]).toEqual(["lio", "3"]);
    expect([leadOf(1, 6), badgeText(1, 6)]).toEqual(["sae", "5"]);
  });
});

describe("what a reader hears", () => {
  const facts = { lio: 1, sae: 4, control: "sae", battleground: true };
  const name = "Cuba: Americas, LIO 1, SAE 4, stability 3, battleground, SAE controls it";
  it("names the region, stability, battleground, both influences and who controls it", () => {
    expect(markerText({ ...base, ...facts })).toBe(name);
    expect(markerText({ ...base })).toBe("Cuba: Americas, LIO 0, SAE 0, stability 3, nobody controls it");
  });
  it("is the same as a plaque and as a badge: one button holds it, and both drawn forms are hidden from readers", () => {
    const m = html(facts);
    expect(m).toContain(`<span class="dm-sr">${name}</span>`);
    expect(m).toMatch(/<span class="dm-plaque" aria-hidden="true">/);
    expect(m).toMatch(/<span class="dm-badge" aria-hidden="true">/);
    expect(m.match(/class="dm-sr"/g)).toHaveLength(1);
  });
});

describe("a country's details box", () => {
  const facts: CountryFacts = {
    id: "cuba",
    name: "Cuba",
    short: "Cuba",
    region: "Americas",
    x: 300,
    y: 200,
    lio: 1,
    sae: 4,
    stability: 3,
    control: "sae",
    battleground: true,
  };
  const box = (element: ReactElement): string => renderToString(element);
  it("is a dialog named after the country that says it in words", () => {
    const m = box(<CountryDetails facts={facts} place={{ side: "right", grow: "down" }} onClose={() => {}} />);
    expect(m).toMatch(/<dialog open="" class="dm-details-box" aria-label="Cuba" tabindex="-1">/);
    for (const text of ["Americas", "Stability", ">3<", "Battleground", ">Yes<", "LIO influence", ">1<", ">4<"])
      expect(m).toContain(text);
    expect(m).toContain("SAE controls it");
    expect(m).toContain("left:300px;top:200px");
  });
  it("opens right of its country unless that crosses the map area's right edge, and up from the bottom half", () => {
    const view = { scale: 1, x: 0, y: 0 };
    const screen = { w: 800, h: 400 };
    expect(detailsPlace({ x: 100, y: 100 }, view, PLAQUE, screen)).toEqual({ side: "right", grow: "down" });
    expect(detailsPlace({ x: 800 - DETAILS_W, y: 300 }, view, PLAQUE, screen)).toEqual({ side: "left", grow: "up" });
    // No room on the left either: it stays on the right.
    expect(detailsPlace({ x: 200, y: 100 }, view, PLAQUE, { w: 300, h: 400 })).toEqual({ side: "right", grow: "down" });
  });
});
