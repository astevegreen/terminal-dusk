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

/** Each piece (but those in `skip`) whose box in one of `seen` differs from its box in the first, and each piece
 *  showing in some of `seen` but not all, named. */
export function movedBetween(
  seen: Readonly<Record<string, Partial<Record<string, Box>>>>,
  skip: readonly string[] = [],
): string[] {
  const [first, ...rest] = Object.entries(seen);
  if (first === undefined) return [];
  const skipped = new Set(skip);
  const pieces = new Set(Object.values(seen).flatMap((boxes) => Object.keys(boxes)));
  return [...pieces]
    .filter((piece) => !skipped.has(piece))
    .flatMap((piece) =>
      rest.flatMap(([where, boxes]) => differs(piece, [first[0], first[1][piece]], [where, boxes[piece]])),
    );
}

/** How one piece differs between two places, if it does: shown in one only, or more than a pixel apart. */
function differs(piece: string, [a, boxA]: [string, Box | undefined], [b, boxB]: [string, Box | undefined]): string[] {
  if (boxA === undefined && boxB === undefined) return [];
  if (boxA === undefined || boxB === undefined)
    return [`${piece}: shows in ${boxA === undefined ? b : a} only of ${a}, ${b}`];
  return apart(boxA, boxB) ? [`${piece}: ${a} ${text(boxA)}, ${b} ${text(boxB)}`] : [];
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
