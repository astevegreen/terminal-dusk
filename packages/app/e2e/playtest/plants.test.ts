// Planted problems (plants.ts): each builds a page script (checked live on the built app by playtestSmoke.e2e.ts),
// and a round's recall is read from the testers' words, the findings' titles and the perception check.
import { describe, expect, it } from "vitest";
import type { Dossier } from "./dossier.ts";
import { PLANTS, getPlant, plantRecall, plantScript } from "./plants.ts";

const dossier = {
  runs: 3,
  arc: null,
  agreement: null,
  testers: [
    {
      folder: "a",
      perception: { fields: { escalation: { match: false } } },
      complaints: [{ text: "I never worked out what the escalation bar meant." }],
    },
    {
      folder: "b",
      perception: { fields: { escalation: { match: true } } },
      complaints: [{ text: "The map looks great." }],
    },
    { folder: "c", perception: null, complaints: [] },
  ],
} as unknown as Dossier;

describe("planted problems", () => {
  it("has two to four plants, each a page script that counts what it changed, and refuses an unknown one", () => {
    const ids = Object.keys(PLANTS);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    expect(ids.length).toBeLessThanOrEqual(4);
    for (const id of ids) {
      const script = plantScript(id);
      expect(script).toMatch(/^\(\(\) => \{[\s\S]*\}\)\(\);$/);
      expect(script).toContain("__playtestPlanted");
    }
    expect(() => getPlant("nope")).toThrow(/Unknown plant: nope \(have: hide-escalation/);
  });

  it("measures recall from the testers' words, the findings' titles and the perception check", () => {
    const findings = [
      { id: "F1", title: "Nobody knows what Escalation does" },
      { id: "F2", title: "The map is busy" },
    ];
    const r = plantRecall("hide-escalation", dossier, findings, { planted: 1 });
    expect(r).toMatchObject({
      id: "hide-escalation",
      planted: 1,
      raised: { runs: 1, of: 3, testers: ["a"] },
      inFindings: ["F1"],
      found: true,
      misread: { field: "escalation", wrong: 1, answered: 2 },
    });
    const missed = plantRecall("swap-play-labels", dossier, [findings[1]!]);
    expect(missed).toMatchObject({ found: false, inFindings: [], raised: { runs: 0 }, misread: null, planted: null });
  });
});
