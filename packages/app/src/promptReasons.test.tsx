// Why a choice cannot be taken, as the prompts and the map's List draw it (#916): the reason shows once under the
// choices however many it stops; the card in play's "Intervene" carries its countries' reason when it stops them all;
// a List button for a country that cannot be taken is read as disabled and says why under its name.
import type { Decision } from "@terminal-dusk/engine";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { countryChoices, countryNames, picksByCountry } from "./countryChoices.ts";
import { decisionPrompts } from "./decisionPrompts.tsx";
import type { PromptProps } from "./decisionPrompts.tsx";
import { MapView } from "./game/MapView.tsx";
import { baseFrame, map, withMap } from "./game/test/mapFixture.ts";
import { testCountryName } from "./test/promptProps.ts";

function html(decision: Decision, extra: Partial<PromptProps> = {}): string {
  const Prompt = decisionPrompts[decision.kind];
  return renderToString(
    <Prompt
      decision={decision}
      hand={["c1", "c2"]}
      known={[]}
      label={(card) => `Card ${card}`}
      country={testCountryName}
      affiliation={() => "lio"}
      stack={[]}
      question={() => undefined}
      onAnswer={() => {}}
      {...extra}
    />,
  );
}
const lines = (out: string): string[] =>
  [...out.matchAll(/<p id="[^"]+" class="choice-why">([^<]*)<\/p>/g)].map((m) => m[1]!);

describe("the reason line under the choices", () => {
  const play: Decision = {
    id: "d1",
    side: "lio",
    kind: "playCardAs",
    options: { from: "hand", uses: { own: ["event", "points"], rival: ["points"], neutral: ["points"] } },
  };

  it("shows each reason once, and each refused button names it", () => {
    const out = html(play, {
      unavailable: (v) => ("card" in v && v.card === "c2" ? "The coach asks for Card c1" : null),
    });
    expect(lines(out)).toEqual(["The coach asks for Card c1"]);
    const id = /<p id="([^"]+)" class="choice-why">/.exec(out)![1]!;
    expect([...out.matchAll(new RegExp(`aria-describedby="${id}"`, "g"))]).toHaveLength(2);
    expect([...out.matchAll(/aria-disabled="true"/g)]).toHaveLength(2);
  });

  it("is not there when nothing is refused", () => {
    expect(lines(html(play))).toEqual([]);
  });
});

describe("the card in play's Intervene", () => {
  const menu: Decision = {
    id: "d2",
    side: "lio",
    kind: "chooseAction",
    options: { points: 2, actions: ["place", "intervene"], targets: ["w2"] },
  };
  const intervene = { on: false, set: () => {} };

  it("says its countries' reason when every one of them is refused", () => {
    const out = html(menu, {
      played: "c1",
      intervene,
      unavailable: (v) => ("country" in v ? "The coach asks for placing influence" : null),
    });
    expect(out).toMatch(
      /<button[^>]*aria-disabled="true"[^>]*title="The coach asks for placing influence"[^>]*>Intervene</,
    );
    expect(lines(out)).toEqual(["The coach asks for placing influence"]);
  });

  it("can be tapped while one country can be taken", () => {
    const out = html(menu, { played: "c1", intervene });
    expect(out).not.toContain("aria-disabled");
  });
});

describe("a List button for a country that cannot be taken", () => {
  const placing: Decision = {
    id: "d3",
    side: "lio",
    kind: "placeInfluence",
    options: { points: 1, countries: ["w2", "e1"] },
  };
  const choices = countryChoices(placing, countryNames(map)).map((c) =>
    c.country === "e1" ? { ...c, disabled: true as const, why: "Not enough points" } : c,
  );
  const out = renderToString(
    <MapView
      pub={withMap(baseFrame()).view.public}
      zoom={null}
      onZoom={() => {}}
      picks={{ choices: picksByCountry(choices), answer: () => {} }}
    />,
  );
  const button = (country: string): string =>
    new RegExp(`<button[^>]*data-choice="Place in ${countryNames(map)(country)}"[^>]*>.*?</button>`).exec(out)?.[0] ??
    "";

  it("is read as disabled and says why under its name", () => {
    expect(button("e1")).toContain('aria-disabled="true"');
    expect(button("e1")).not.toMatch(/ disabled=""/);
    expect(button("e1")).toContain('<span class="map-pick-why">Not enough points</span>');
    expect(button("w2")).not.toContain("disabled");
  });
});
