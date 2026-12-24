// Which side's lead card resolves first when both print the same action points (docs/design/core-loop.md, "A turn").
import type { PublicState, Side } from "./types.ts";

/**
 * The side whose lead card resolves first when both print the same ops (#1256): the side behind on the score track, or,
 * with the track level or no track, LIO on odd turns and SAE on even ones. Whose card it is never matters.
 */
export function leadTieFirst(pub: Pick<PublicState, "score" | "turn">): Side {
  const score = pub.score ?? 0;
  if (score !== 0) return score > 0 ? "lio" : "sae";
  return pub.turn % 2 === 1 ? "lio" : "sae";
}
