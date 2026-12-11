// A map's Credibility (docs/design/map-and-points.md, "Escalation": Credibility; #1068): the intervention points each
// side must spend a turn, by Escalation band, and how far a credibility gap moves the score track. It has the shape of
// the engine's MapCredibility and refuses what the engine's credibilityError refuses, each problem at its path. The
// numbers wait on the owner (docs/proposals/credibility.md, "Numbers"): no shipped scenario carries them yet, and a map
// without `credibility` has Credibility off.
import "./zodSetup.ts";
import * as z from "zod";

/** Escalation's levels, 0 to 6 (the engine's escalation.ts). */
const LEVEL = z.int().min(0).max(6);

const band = z.strictObject({ from: LEVEL, required: z.int().min(0) });

/** At least one band; `gap` a whole number, 1 or more. */
export const credibilitySchema = z.strictObject({
  bands: z.array(band).min(1),
  gap: z.int().min(1),
});

type CredibilityMap = {
  scoring?: unknown;
  credibility?: { bands: readonly { from: number; required: number }[] };
};

/**
 * Credibility needs the map's score track; the first band starts at 0; each later band starts above the one before
 * and requires no more (the requirement falls as Escalation rises). A map with no Credibility has nothing to check.
 */
export function checkCredibility(map: CredibilityMap, ctx: z.RefinementCtx): void {
  if (map.credibility === undefined) return;
  const issue = (path: (string | number)[], message: string) =>
    ctx.addIssue({ code: "custom", path: ["credibility", ...path], message });
  if (map.scoring === undefined) issue([], "Credibility needs the map's score track: add scoring.");
  map.credibility.bands.forEach((b, i) => {
    const before = map.credibility!.bands[i - 1];
    if (before === undefined) {
      if (b.from !== 0) issue(["bands", 0, "from"], "The first Credibility band must start at 0.");
      return;
    }
    if (b.from <= before.from) issue(["bands", i, "from"], "Each Credibility band must start above the one before.");
    if (b.required > before.required) {
      issue(["bands", i, "required"], "A Credibility band must not require more than the band before it.");
    }
  });
}
