// The event of one kind that the move player's beat plays now, for a piece of the screen that moves with it (the score
// track, Escalation, the tech race track; #889). While the beat plays the screen still holds the frame before it, so the
// event says where the piece goes. The hook also remembers the event for as long as the same held frame stays on screen
// (the beats that follow in the same move), and flips `beat` for each new event so two in a row both move (the pulse's
// way, pulse.ts). Nothing compares two states: a piece with no event of its own beat starts nothing (Decision 6).
import type { GameEvent, PublicState } from "@terminal-dusk/engine";
import { useContext, useState } from "react";
import { MoveBeat } from "./movePlaying.ts";

type Of<K extends GameEvent["kind"]> = Extract<GameEvent, { kind: K }>;

export type BeatEvent<E> = {
  /** The event whose beat plays now; undefined between beats and when no move plays. */
  event: E | undefined;
  /** 0 or 1, flipped by each new event. */
  beat: 0 | 1;
  /** The latest event of its kind in this move, kept while the frame before it is still on screen. */
  held: E | undefined;
};

type Seen<E> = { event: E | null; beat: 0 | 1; pub: PublicState | null };

export function useBeatEvent<K extends GameEvent["kind"]>(kind: K, pub: PublicState): BeatEvent<Of<K>> {
  const event = useContext(MoveBeat)?.events.find((e): e is Of<K> => e.kind === kind);
  const [seen, setSeen] = useState<Seen<Of<K>>>({ event: null, beat: 0, pub: null });
  if (event !== undefined && seen.event !== event) setSeen({ event, beat: seen.beat === 0 ? 1 : 0, pub });
  const held = seen.event !== null && seen.pub === pub ? seen.event : undefined;
  return { event, beat: seen.beat, held };
}
