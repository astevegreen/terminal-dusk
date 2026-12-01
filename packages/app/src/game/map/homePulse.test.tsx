// The side to move's home box pulses on the map (#771; docs/design/screen-layout.md, note 5): only the home boxes,
// never the countries next to them (`homeBox` in six-region-map.json), and only while that side has a pending decision.
import type { Decision, PublicState, Side } from "@terminal-dusk/engine";
import { sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { baseFrame, withMap } from "../test/mapFixture.ts";
import { DrawnMap } from "./DrawnMap.tsx";
import { layoutFor } from "./layoutFor.ts";

const sixMap = sixRegionMapConfig().setup.map!;
const decision = (side: Side, kind: Decision["kind"] = "playCardAs"): Decision => ({
  id: `d-${side}`,
  side,
  kind,
  options: {},
});
const base: PublicState = { ...withMap(baseFrame()).view.public, map: sixMap, era: sixMap.battlegrounds[0]!.era };
const pubWith = (pending: Decision[], over = false): PublicState => ({
  ...base,
  pending,
  status: over ? { kind: "over", winner: "lio", reason: "score" } : { kind: "active" },
});

function html(pub: PublicState, homePulse?: boolean): string {
  return renderToString(
    <DrawnMap
      pub={pub}
      layout={layoutFor(sixMap)}
      touched={new Set()}
      onRegion={() => {}}
      {...(homePulse === undefined ? {} : { homePulse })}
    />,
  );
}

/** The sides whose home box is marked to move, from the html. */
const pulsing = (out: string): string[] =>
  [...out.matchAll(/<li class="dm-home" data-home="(\w+)" data-to-move="true"/g)].map((m) => m[1]!);

describe("the side to move's home box pulses", () => {
  it("pulses SAE's home box while SAE alone has a pending decision", () => {
    expect(pulsing(html(pubWith([decision("sae")])))).toEqual(["sae"]);
  });
  it("pulses both home boxes during the opening pick", () => {
    expect(pulsing(html(pubWith([decision("lio", "chooseCard"), decision("sae", "chooseCard")])))).toEqual([
      "lio",
      "sae",
    ]);
  });
  it("stops with no pending decision, between turns and at game over", () => {
    expect(pulsing(html(pubWith([])))).toEqual([]);
    expect(pulsing(html(pubWith([decision("lio")], true)))).toEqual([]);
  });
  it("stops on a replay step, where the map is told not to pulse", () => {
    expect(pulsing(html(pubWith([decision("lio")]), false))).toEqual([]);
  });
  it("never pulses the countries next to a home box, only the home boxes", () => {
    const out = html(pubWith([decision("lio"), decision("sae")]));
    expect(sixMap.homeBox.sae.length).toBeGreaterThan(10);
    for (const side of ["lio", "sae"] as const)
      for (const country of sixMap.homeBox[side]) {
        const marker = new RegExp(`<li class="dm-marker" data-country="${country}"[^>]*>`).exec(out)?.[0];
        expect(marker, country).toBeDefined();
        expect(marker, country).not.toContain("data-to-move");
      }
    expect(out.match(/data-to-move/g)).toHaveLength(2);
  });
});
