// Which lasting chips stand in their one row, and which are counted by "+N more" (Decision (architect) on #1106; the
// owner chose one row on 25 Dec 2026). Kept first: the chip of the event playing now, then the modifiers, the triggers
// and the lasting markers, the last made first in each. A chip that does not fit is passed over and the next is tried,
// so as many as can stay in sight. This only says which stay: the order on screen is chipsOf's and never changes.
// Pure: chipRow.tsx measures the widths.
import type { PublicState } from "@terminal-dusk/engine";
import type { Chip } from "./lastingChips.ts";

/** The indices of `chips`, the one to keep in the row first at the front. */
export function keepOrder(chips: readonly Chip[], pub: Pick<PublicState, "modifiers" | "triggers">): number[] {
  const made = (list: readonly { source: string }[], chip: Chip): number =>
    list.findLastIndex((lasting) => lasting.source === chip.card);
  // A place for each chip, compared number by number: its beat, its group, then how lately it was made.
  const places = chips.map((chip, at): number[] => {
    const beat = chip.beat === null ? 1 : 0;
    if (chip.marker !== undefined) return [beat, 2, -at];
    const modifier = made(pub.modifiers, chip);
    return modifier >= 0 ? [beat, 0, -modifier] : [beat, 1, -made(pub.triggers, chip)];
  });
  const compare = (a: readonly number[], b: readonly number[]): number =>
    a.map((n, i) => n - b[i]!).find((difference) => difference !== 0) ?? 0;
  return chips.map((_, i) => i).sort((a, b) => compare(places[a]!, places[b]!));
}

/** The room the row has and what stands in it, in CSS px: the gap between two chips, and "+N more" at its widest. */
export type RowRoom = { room: number; gap: number; more: number };

/** Half a pixel: widths are read in fractions of one, and their sum must not lose a chip to rounding. */
const ROUNDING = 0.5;

/** Which chips (by index) stay out of the row: none when they all fit, else those left once "+N more" has its place. */
export function outOfRow(widths: readonly number[], order: readonly number[], { room, gap, more }: RowRoom): number[] {
  const all = widths.reduce((sum, width) => sum + width, 0) + gap * Math.max(0, widths.length - 1);
  if (all <= room + ROUNDING) return [];
  let left = room + ROUNDING - more;
  const out: number[] = [];
  for (const i of order) {
    const takes = widths[i]! + gap;
    if (takes <= left) left -= takes;
    else out.push(i);
  }
  return out.sort((a, b) => a - b);
}
