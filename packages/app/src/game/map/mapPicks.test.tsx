// Choosing countries on the map (L7, #487): the countries the waiting decision lists glow with a button named after
// the choice and the country in words, the rest dim with a button that only opens their details (#772), and the
// List offers the same choices as buttons. Drawn without a browser: what a tap does is in mapTaps.test.ts, the drag
// guard in mapControl.test.ts, and both in the end-to-end tests.
import type { AnswerValue, CountryId, Decision } from "@terminal-dusk/engine";
import { isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { countryChoices, countryNames, picksByCountry } from "../../countryChoices.ts";
import { buttonsOf } from "../../testMode/promptTree.ts";
import { MapView } from "../MapView.tsx";
import { baseFrame, map, withMap } from "../test/mapFixture.ts";
import { DrawnMap } from "./DrawnMap.tsx";
import { layoutFor } from "./layoutFor.ts";
import { Marker } from "./Marker.tsx";
import type { MarkerHandlers, MarkerProps, TapHow } from "./Marker.tsx";
import { pickState } from "./mapPicks.ts";
import type { MapPicks } from "./mapPicks.ts";

const pub = withMap(baseFrame()).view.public;
const placing: Decision = {
  id: "d1",
  side: "lio",
  kind: "placeInfluence",
  options: { points: 2, countries: ["w2", "e1"] },
};

/** The picks for `decision`, recording what each handler was called with. */
function picksFor(decision: Decision) {
  const tapped: [CountryId, TapHow][] = [];
  const revealed: CountryId[] = [];
  const answered: AnswerValue[] = [];
  const picks: MapPicks = {
    choices: picksByCountry(countryChoices(decision, countryNames(map))),
    answer: (choice) => answered.push(choice.value),
  };
  const on: MarkerHandlers = { tap: (c, how) => tapped.push([c, how]), reveal: (c) => revealed.push(c) };
  return { picks, on, tapped, revealed, answered };
}

const NO_TAPS: MarkerHandlers = { tap: () => {}, reveal: () => {} };
const drawnHtml = (picks: MapPicks | undefined): string =>
  renderToString(
    <DrawnMap
      pub={pub}
      layout={layoutFor(map)}
      touched={new Set()}
      onRegion={() => {}}
      picks={picks}
      markers={NO_TAPS}
    />,
  );
const markerOf = (html: string, id: string): string =>
  new RegExp(`<li class="dm-marker" data-country="${id}"[^>]*>.*?</li>`).exec(html)?.[0] ?? "";

describe("the drawn map while a decision asks for a country", () => {
  const { picks } = picksFor(placing);
  const html = drawnHtml(picks);
  it("makes the listed countries glow, each with one button named after the choice, then the country in words", () => {
    for (const id of ["w2", "e1"]) expect(markerOf(html, id)).toContain('data-pick="glow"');
    expect(markerOf(html, "w2")).toMatch(
      /<button type="button" class="dm-pick" data-choice="Place in Cedaria"><span class="dm-sr">Place in Cedaria: Western Shore, LIO 2, SAE 1, stability 3, nobody controls it<\/span><\/button>/,
    );
    expect(markerOf(html, "e1")).toContain("Place in Birchmark: Eastern Reach, LIO 1, SAE 2, stability 1");
    expect(html.match(/<button[^>]*class="dm-pick"/g)).toHaveLength(2);
  });
  it("dims every other country, whose button only opens its details and is not in the keyboard's way (#772)", () => {
    for (const id of ["w1", "w3", "e2"]) {
      expect(markerOf(html, id)).toContain('data-pick="dim"');
      expect(markerOf(html, id)).toMatch(/<button type="button" class="dm-tap" tabindex="-1">/);
      expect(markerOf(html, id)).not.toContain("dm-pick");
    }
  });
  it("names countries, never their ids, in what a reader hears", () => {
    expect(html).not.toMatch(/Place in [we]\d/);
  });
  it("draws no glow, no dim and no pick button when no decision asks for a country", () => {
    const none = drawnHtml(undefined);
    expect(none).not.toContain("data-pick");
    expect(none).not.toContain("dm-pick");
    expect(pickState(undefined, "w1")).toBeNull();
    expect(pickState(picksFor({ ...placing, kind: "yesNo", options: {} }).picks, "w1")).toBeNull();
  });
});

/** The glowing marker's button element, drawn by Marker's own function (it is a memo element) through MarkerButton. */
function pickButtonOf(
  props: MarkerProps,
): ReactElement<{ onClick: (e: unknown) => void; onFocus: (e: unknown) => void }> {
  const inner = (Marker as unknown as { type: (p: MarkerProps) => ReactNode }).type(props);
  const find = (node: ReactNode): ReactElement | undefined => {
    if (Array.isArray(node)) return node.map(find).find((n) => n !== undefined);
    if (!isValidElement(node)) return undefined;
    if (node.type === "button") return node;
    // A plain function component (MarkerButton) draws the button: look inside what it draws.
    if (typeof node.type === "function") return find((node.type as (p: unknown) => ReactNode)(node.props));
    return find((node.props as { children?: ReactNode }).children);
  };
  const found = find(inner);
  if (found === undefined) throw new Error("no button");
  return found as ReactElement<{ onClick: (e: unknown) => void; onFocus: (e: unknown) => void }>;
}

describe("a glowing country's button", () => {
  const { on, tapped, revealed } = picksFor(placing);
  const props: MarkerProps = {
    id: "w2",
    name: "Cedaria",
    short: "Cedaria",
    region: "Western Shore",
    x: 100,
    y: 100,
    lio: 2,
    sae: 1,
    stability: 3,
    control: "lio",
    battleground: false,
    touched: false,
    pick: "glow",
    choice: "Place in Cedaria",
    on,
  };
  const button = pickButtonOf(props);
  it("tells the map whether a tap (detail 1, with where it was) or the keyboard (detail 0) clicked it", () => {
    button.props.onClick({ detail: 1, clientX: 30, clientY: 40 });
    button.props.onClick({ detail: 0 });
    // A mouse says so by its pointer type (#877); a finger says touch.
    button.props.onClick({ detail: 1, clientX: 5, clientY: 6, nativeEvent: { pointerType: "mouse" } });
    button.props.onClick({ detail: 1, clientX: 7, clientY: 8, nativeEvent: { pointerType: "touch" } });
    expect(tapped).toEqual([
      ["w2", { keyboard: false, at: { x: 30, y: 40 }, mouse: false }],
      ["w2", { keyboard: true }],
      ["w2", { keyboard: false, at: { x: 5, y: 6 }, mouse: true }],
      ["w2", { keyboard: false, at: { x: 7, y: 8 }, mouse: false }],
    ]);
  });
  it("asks the map to move to it when the keyboard's focus arrives, not a pointer's", () => {
    button.props.onFocus({ currentTarget: { matches: () => true } });
    button.props.onFocus({ currentTarget: { matches: () => false } });
    expect(revealed).toEqual(["w2"]);
  });
});

describe("a dimmed country's button with a reason (#916)", () => {
  const { on, revealed } = picksFor(placing);
  const props: MarkerProps = {
    id: "e1",
    name: "Birchmark",
    short: "Birchmark",
    region: "Eastern Shore",
    x: 100,
    y: 100,
    lio: 1,
    sae: 2,
    stability: 1,
    control: "sae",
    battleground: false,
    touched: false,
    pick: "dim",
    why: "Not enough points",
    on,
  };
  const button = pickButtonOf(props);
  it("asks the map to move to it when the keyboard's focus arrives, not a pointer's", () => {
    button.props.onFocus({ currentTarget: { matches: () => true } });
    button.props.onFocus({ currentTarget: { matches: () => false } });
    expect(revealed).toEqual(["e1"]);
  });
  it("is left out of the tab order when it has no reason", () => {
    expect(pickButtonOf({ ...props, why: undefined }).props).toMatchObject({ tabIndex: -1 });
    expect(button.props).not.toMatchObject({ tabIndex: -1 });
  });
});

describe("the List while a decision asks for a country", () => {
  it("gives each listed country a button that answers at once, by name, and dims the rest", () => {
    const { picks, answered } = picksFor(placing);
    const element = <MapView pub={pub} zoom={null} onZoom={() => {}} picks={picks} />;
    const buttons = buttonsOf(element).filter((b) => b.text.startsWith("Place in"));
    expect(buttons.map((b) => b.text)).toEqual(["Place in Birchmark", "Place in Cedaria"]);
    for (const b of buttons) b.click();
    expect(answered).toEqual([
      { kind: "placeInfluence", country: "e1" },
      { kind: "placeInfluence", country: "w2" },
    ]);
    const html = renderToString(element);
    expect(html.match(/data-pick="dim"/g)).toHaveLength(3);
    expect(html.match(/<button[^>]*class="map-pick"[^>]*style="min-height:44px;min-width:44px"/g)).toHaveLength(2);
  });
  it("does the same zoomed into a region", () => {
    const { picks } = picksFor(placing);
    const buttons = buttonsOf(<MapView pub={pub} zoom="west" onZoom={() => {}} picks={picks} />);
    expect(buttons.map((b) => b.text)).toContain("Place in Cedaria");
    expect(buttons.map((b) => b.text)).not.toContain("Place in Birchmark");
  });
});
