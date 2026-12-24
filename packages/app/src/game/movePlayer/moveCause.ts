// What started a move whose first events name no card (#892): the recap (moveSummary.ts) reads events alone, and none
// names a card while a lead card resolves, while a reaction runs after the viewer's answer, or while the rival's side of
// a card the viewer played acts. The frames do: each says which cards are in play, who picked them and whose program
// runs. It reads the public view and works out no rule.
import type { CardId } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { MOVE_KINDS, actedBy } from "./moveActor.ts";
import type { MoveRecord } from "./moveQueue.ts";
import type { MoveCause } from "./moveSummary.ts";

/** The card in play first in `frame` when `viewer`, or with `rival` the other side, picked or played it. */
function cardInPlay({ view, viewer }: Frame, rival = false): CardId | null {
  const by = view.public.inPlayBy[0] ?? null;
  return by !== null && (by === viewer) !== rival ? (view.public.inPlay[0] ?? null) : null;
}

/** The rival's lead card, while it resolves in `frame`: a card picked face up is in play too, with nothing running. */
const leadIn = (frame: Frame): CardId | null =>
  frame.view.public.playsMade === 0 && frame.view.public.stack.length > 0 ? cardInPlay(frame, true) : null;

/** The card whose program runs in `frame` though it is not in play: a card's reaction. */
function reactionIn({ view }: Frame): CardId | null {
  const { stack, inPlay } = view.public;
  const running = stack.findLast((block) => block.kind === "program");
  const source = running?.kind === "program" ? running.source : undefined;
  return source === undefined || inPlay.includes(source) ? null : source;
}

/** The viewer's own card that the rival's first act in `first` came from, `before` being the frame before it. */
function ownCardIn(first: Frame, act: string, before: Frame): CardId | null {
  const [was, now] = [cardInPlay(before), cardInPlay(first)];
  // Points a side is given are spent on the card then in play. Anything else can be the end of the card before it.
  if (now !== null && (now === was || act === "pointsSpent")) return now;
  return cardInPlay(first, true) === null ? was : null;
}

/** What started `move`, or, on a screen that opened in the middle of one (null), what `shown` tells. */
export function causeOf(move: MoveRecord | null, shown: Frame): MoveCause {
  const { before, frames } = move ?? { before: shown, frames: [shown] };
  for (const frame of frames) {
    const act = frame.events.find((event) => MOVE_KINDS.has(event.kind) && actedBy(event) !== frame.viewer);
    if (act === undefined) continue;
    const reaction = reactionIn(frame);
    if (reaction !== null) return { kind: "reaction", card: reaction };
    const lead = move === null ? null : (frames.map(leadIn).find((card) => card !== null) ?? null);
    if (lead !== null) return { kind: "lead", card: lead };
    const own = ownCardIn(frame, act.kind, before);
    return own === null ? null : { kind: "ownCard", card: own };
  }
  return null;
}
