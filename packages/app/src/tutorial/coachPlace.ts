// Where the coach panel goes on screen (#781; docs/design/screen-layout.md, "Tutorial coach"; Decision (architect)
// on #781). Beside the piece the step explains: right of it, left of it, below it or above it, wholly inside the clear
// area between the bars, and never over the piece; capped to scroll when only a shorter panel fits there. When no side
// has room even then, or the step is about no one piece, the panel takes its fixed place at the top right. Plain
// geometry; coachLayout.ts reads the boxes from the page.

export type Box = { left: number; top: number; right: number; bottom: number };

export type Placing = {
  /** The room between the bars: the panel stays wholly inside it. */
  area: Box;
  /** What lies in that room and must stay uncovered, such as the map's tools. */
  keepOut: readonly Box[];
  /** The panel's width, and the height it would take uncapped. */
  width: number;
  height: number;
  /** The piece to sit beside, or null. */
  target: Box | null;
};

/** The panel's corner, the height it may take (it scrolls inside), and whether it sits beside the piece. */
export type Place = { left: number; top: number; height: number; beside: boolean };

/** The space left between the panel and what it sits beside or keeps clear of. */
export const GAP = 4;
/** The shortest a panel is capped to beside its piece: its buttons, the heading and about three lines, scrolling. */
export const MIN_BESIDE = 120;

export const overlaps = (a: Box, b: Box): boolean =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

const inside = (a: Box, b: Box): boolean =>
  a.left >= b.left && a.top >= b.top && a.right <= b.right && a.bottom <= b.bottom;

const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(value, high));

/** Places to try along one side, nearest to `preferred` first: it, both ends, and just past each thing in the way. */
function along(preferred: number, size: number, low: number, high: number, spans: readonly [number, number][]) {
  const wanted = clamp(preferred, low, high);
  const past = spans.flatMap(([start, end]) => [start - GAP - size, end + GAP]);
  return [wanted, low, high, ...past]
    .map((at) => clamp(at, low, high))
    .sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted));
}

/** The first spot beside `target` with room, or null. */
function besidePlace({ area, keepOut, width }: Placing, height: number, piece: Box) {
  const boxAt = (left: number, top: number): Box => ({ left, top, right: left + width, bottom: top + height });
  const free = (panel: Box) =>
    inside(panel, area) && !overlaps(panel, piece) && keepOut.every((other) => !overlaps(panel, other));

  const rows = along(
    (piece.top + piece.bottom - height) / 2,
    height,
    area.top,
    area.bottom - height,
    keepOut.map((o) => [o.top, o.bottom]),
  );
  for (const left of [piece.right + GAP, piece.left - GAP - width]) {
    const top = rows.find((at) => at < piece.bottom && at + height > piece.top && free(boxAt(left, at)));
    if (top !== undefined) return { left, top };
  }

  const columns = along(
    (piece.left + piece.right - width) / 2,
    width,
    area.left,
    area.right - width,
    keepOut.map((o) => [o.left, o.right]),
  );
  const below = Math.max(piece.bottom + GAP, area.top);
  const above = Math.min(piece.top - GAP, area.bottom) - height;
  // Right under or over the piece, else past what lies there, such as the region header under the thin banner.
  const lower = keepOut.map((o) => o.bottom + GAP).filter((top) => top > below);
  const higher = keepOut.map((o) => o.top - GAP - height).filter((top) => top < above);
  lower.sort((a, b) => a - b);
  higher.sort((a, b) => b - a);
  for (const top of [below, above, ...lower, ...higher]) {
    const left = columns.find((at) => at < piece.right && at + width > piece.left && free(boxAt(at, top)));
    if (left !== undefined) return { left, top };
  }
  return null;
}

/** The fixed place: the top right of the room, under a row of things across it, left of a tall one at its side. */
function fixedPlace({ area, keepOut, width, height }: Placing): Place {
  let right = area.right;
  let top = area.top;
  for (const other of [...keepOut].sort((a, b) => a.top - b.top)) {
    if (!overlaps({ left: right - width, top, right, bottom: area.bottom }, other)) continue;
    if (other.bottom - other.top > (area.bottom - area.top) / 2) right = other.left - GAP;
    else top = other.bottom + GAP;
  }
  const left = Math.max(area.left, right - width);
  return { left, top, height: Math.max(0, Math.min(height, area.bottom - top)), beside: false };
}

/** The tallest place beside `piece`: at the panel's full height, else shorter, down to MIN_BESIDE; or null. */
function tallestBeside(input: Placing, full: number, piece: Box): Place | null {
  const at = (height: number): Place | null => {
    const found = besidePlace(input, height, piece);
    return found && { ...found, height, beside: true };
  };
  const whole = at(full);
  if (whole || full <= MIN_BESIDE) return whole;
  let best = at(MIN_BESIDE);
  // Halve the gap between a height that fits and one that does not.
  for (let tooTall = full; best && tooTall - best.height > 1;) {
    const middle = Math.floor((best.height + tooTall) / 2);
    const found = at(middle);
    if (found) best = found;
    else tooTall = middle;
  }
  return best;
}

/** Where the panel goes. */
export function placeCoach(input: Placing): Place {
  const full = Math.max(0, Math.min(input.height, input.area.bottom - input.area.top));
  return (input.target && tallestBeside(input, full, input.target)) || fixedPlace(input);
}
