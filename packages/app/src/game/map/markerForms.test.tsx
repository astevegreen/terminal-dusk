// A country's two forms (#772): every marker holds its plaque and its badge, and the wrapper's data-form shows one
// (markers.css). The badge's five looks come from its lead, its controller and its battleground mark; a reader hears
// the same name in either form; and a tapped country's details box says the country in words.
import type { ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CountryDetails } from "./CountryDetails.tsx";
import type { CountryFacts } from "./countryFacts.ts";
import { Marker, badgeText, leadOf, markerText } from "./Marker.tsx";
import type { MarkerProps } from "./Marker.tsx";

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
  /<span class="dm-badge" aria-hidden="true"><span class="dm-badge-n">([^<]*)<\/span><\/span>/.exec(markup)![1]!;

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
    const m = box(
      <CountryDetails facts={facts} place={() => ({ side: "right", grow: "down", dx: 0, dy: 0 })} onClose={() => {}} />,
    );
    expect(m).toMatch(/<dialog open="" class="dm-details-box" aria-label="Cuba" tabindex="-1">/);
    for (const text of ["Americas", "Stability", ">3<", "Battleground", ">Yes<", "LIO influence", ">1<", ">4<"])
      expect(m).toContain(text);
    expect(m).toContain("SAE controls it");
    expect(m).toContain("left:300px;top:200px");
  });
});

describe("what a glowing country's choice costs or needs, before the tap (owner, 24 Dec 2026)", () => {
  const note = { mark: "4+", says: "Needs a draw of 4 or more" };
  const glowing = { pick: "glow", choice: "Intervene in Cuba", ...note } as const;

  it("is marked on the map, and read at the end of the button's name", () => {
    const m = html(glowing);
    expect(m).toContain(`<span class="dm-mark" aria-hidden="true">4+</span>`);
    expect(m).toMatch(/>Intervene in Cuba: [^<]*\. Needs a draw of 4 or more</);
    expect(m).toContain('title="Cuba. Needs a draw of 4 or more"');
    expect(m).not.toContain("aria-disabled");
  });
  it("adds a warning when it would cause a crisis", () => {
    expect(html({ ...glowing, crisis: true })).toContain('class="dm-mark" data-crisis="true"');
    expect(html(glowing)).not.toContain("data-crisis");
  });
  it("shows on no country you may not pick", () => {
    expect(html({ ...note, pick: "dim" })).not.toContain('dm-mark"');
    expect(html({ ...note })).not.toContain('dm-mark"');
  });
});
