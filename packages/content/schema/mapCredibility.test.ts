// A scenario map's Credibility (#1068): the requirement per Escalation band, the band edges and the gap's move are
// scenario data, refused at their path when the engine's createGame would refuse them. The owner picked table B on
// 11 Dec 2026 (docs/proposals/credibility.md, "Numbers"), then, after playtest (c), approved 2 a turn at Escalation
// 0-4 and none at 5-6 the same day (#1099): the six-region scenario carries that table.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import raw from "../scenarios/six-region-map.json" with { type: "json" };
import { scenarioSetup } from "../src/scenario.ts";
import { scenarioSchema } from "./scenario.ts";

type Band = { from: number; required: number };
type Credibility = { bands: Band[]; gap: number };
type Data = { map: { credibility?: Credibility; scoring?: unknown; [key: string]: unknown }; [key: string]: unknown };

/** Made-up numbers for the checks only. */
const table = (): Credibility => ({
  bands: [
    { from: 0, required: 3 },
    { from: 3, required: 1 },
  ],
  gap: 2,
});

/** The paths of every problem the schema finds after `change` edits the six-region scenario with Credibility on. */
const paths = (change: (c: Credibility, s: Data) => void): unknown[][] => {
  const s = JSON.parse(JSON.stringify(raw)) as Data;
  s.map.credibility = table();
  change(s.map.credibility, s);
  const r = scenarioSchema.safeParse(s);
  return r.success ? [] : r.error.issues.map((i) => [...i.path]);
};

describe("a scenario map's Credibility", () => {
  it("accepts a table on the six-region map (so each refusal below is caused by its own change)", () => {
    expect(paths(() => {})).toEqual([]);
  });

  it("refuses no bands, at the list", () => {
    expect(paths((c) => (c.bands = []))).toEqual([["map", "credibility", "bands"]]);
  });

  it("refuses a first band not starting at 0", () => {
    expect(paths((c) => (c.bands[0]!.from = 1))).toEqual([["map", "credibility", "bands", 0, "from"]]);
  });

  it("refuses a band starting at or below the one before, or past Escalation's top", () => {
    expect(paths((c) => (c.bands[1]!.from = 0))).toEqual([["map", "credibility", "bands", 1, "from"]]);
    expect(paths((c) => (c.bands[1]!.from = 7))).toEqual([["map", "credibility", "bands", 1, "from"]]);
  });

  it("refuses a requirement that rises with Escalation, or one below 0 or not whole", () => {
    expect(paths((c) => (c.bands[1]!.required = 4))).toEqual([["map", "credibility", "bands", 1, "required"]]);
    expect(paths((c) => (c.bands[1]!.required = -1))).toEqual([["map", "credibility", "bands", 1, "required"]]);
    expect(paths((c) => (c.bands[1]!.required = 0.5))).toEqual([["map", "credibility", "bands", 1, "required"]]);
  });

  it("refuses a gap that moves nothing or is not whole", () => {
    expect(paths((c) => (c.gap = 0))).toEqual([["map", "credibility", "gap"]]);
    expect(paths((c) => (c.gap = 1.5))).toEqual([["map", "credibility", "gap"]]);
  });

  it("refuses Credibility on a map without scoring", () => {
    expect(paths((_, s) => delete s.map.scoring)).toEqual([["map", "credibility"]]);
  });

  it("is copied into the engine's setup", () => {
    const s = JSON.parse(JSON.stringify(raw)) as Data;
    s.map.credibility = table();
    expect(scenarioSetup(scenarioSchema.parse(s)).map?.credibility).toEqual(table());
  });
});

describe("Credibility is on, 2 / 0 by Escalation band, in every shipped scenario on the six-region map", () => {
  const dir = new URL("../scenarios/", import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
  const read = (file: string): Data => JSON.parse(readFileSync(new URL(file, dir), "utf8")) as Data;
  /** Owner, 11 Dec 2026, in chat: "Approve" (#1099): 2 intervention points a turn at Escalation 0-4, none at 5-6;
   * a gap still moves the track 1. */
  const shipped: Credibility = {
    bands: [
      { from: 0, required: 2 },
      { from: 5, required: 0 },
    ],
    gap: 1,
  };

  it('keeps table B, the first pick (owner, 11 Dec 2026: "Table B"), on record as 3 / 2 / 0, gap 1', () => {
    const tableB = (
      JSON.parse(
        readFileSync(new URL("../../../docs/proposals/credibility-numbers/b-middle.json", import.meta.url), "utf8"),
      ) as { credibility: Credibility }
    ).credibility;
    expect(tableB).toEqual({
      bands: [
        { from: 0, required: 3 },
        { from: 3, required: 2 },
        { from: 5, required: 0 },
      ],
      gap: 1,
    });
    expect(tableB).not.toEqual(shipped);
  });

  const sixRegion = files.filter((f) => read(f).id === "six-region-map");

  it("finds the six-region scenario", () => {
    expect(sixRegion).toEqual(["six-region-map.json"]);
  });

  it.each(sixRegion)("%s asks for 2 intervention points a turn at Escalation 0-4, none at 5-6, gap 1", (file) => {
    expect(read(file).map?.credibility).toEqual(shipped);
  });

  it.each(files.filter((f) => !sixRegion.includes(f)))("%s has no table: it is not on the six-region map", (file) => {
    expect(read(file).map?.credibility).toBeUndefined();
  });
});
