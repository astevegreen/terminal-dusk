// Changing era moves nothing (#785; not a test file: only *.e2e.ts files are tests): the boxes a run recorded for the
// same state in each era's theme are compared, piece by piece, to within a pixel.
import type { Box, FixedBoxes, StateRun } from "./stateChecks.ts";
import { inTheme } from "./laterEraStates.ts";

/** More than a pixel apart in position or size. */
export const apart = (a: Box, b: Box): boolean =>
  Math.abs(a.x - b.x) > 1 ||
  Math.abs(a.y - b.y) > 1 ||
  Math.abs(a.width - b.width) > 1 ||
  Math.abs(a.height - b.height) > 1;

const text = (b: Box): string => `${b.x},${b.y} ${b.width}x${b.height}`;

/** Each piece showing in every one of `seen` (but those in `skip`) whose box in one differs from its box in the
 *  first, named. */
export function movedBetween(
  seen: Readonly<Record<string, Partial<Record<string, Box>>>>,
  skip: readonly string[] = [],
): string[] {
  const [first, ...rest] = Object.entries(seen);
  if (first === undefined) return [];
  const skipped = new Set(skip);
  const moved: string[] = [];
  for (const [piece, box] of Object.entries(first[1]) as [string, Box][]) {
    if (skipped.has(piece)) continue;
    for (const [where, boxes] of rest) {
      const other = (boxes as Record<string, Box | undefined>)[piece];
      if (other !== undefined && apart(box, other))
        moved.push(`${piece}: ${first[0]} ${text(box)}, ${where} ${text(other)}`);
    }
  }
  return moved;
}

/** For each of `states`, the pieces (but those in `skip`) that moved between the themes `themes` in `run`, and the
 *  states not recorded in every theme. */
export function movedAcrossThemes(
  run: StateRun,
  states: readonly string[],
  themes: readonly string[],
  skip: readonly string[] = [],
): string[] {
  const problems: string[] = [];
  for (const state of states) {
    const seen: Record<string, FixedBoxes> = {};
    for (const theme of themes) {
      const boxes = run.boxes[inTheme(theme, state)];
      if (boxes === undefined) problems.push(`${state}: not recorded in ${theme}`);
      else seen[theme] = boxes;
    }
    problems.push(...movedBetween(seen, skip).map((m) => `${state}: ${m}`));
  }
  return problems;
}
