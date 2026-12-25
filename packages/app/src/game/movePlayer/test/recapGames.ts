// Whole games on the six-region map and what each of their changes came from, for the recap's tests (not a test file).
import type { GameEvent, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { firstDeckCardName, firstDeckRuleset, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { createLocalMatch } from "../../../transport/localMatch.ts";
import { createVsAiSession } from "../../../vsAi/session.ts";
import { playOut } from "../../../vsAi/test/scriptedHuman.ts";
import { standInAi } from "../../../vsAi/test/standInAi.ts";
import { actedBy, madeByCard } from "../moveActor.ts";
import { causeIn, causesOf, same } from "../moveCause.ts";
import { receive, start } from "../moveQueue.ts";
import type { MoveState } from "../moveQueue.ts";
import type { MoveCause } from "../moveSummary.ts";

/** Every frame `human`'s screen gets in one whole game against a scripted AI. */
export async function wholeGame(
  gameSeed: string,
  human: Side = "lio",
  ruleset = firstDeckRuleset,
  config = sixRegionMapConfig(),
): Promise<Frame[]> {
  const standIn = standInAi();
  const session = createVsAiSession({
    human,
    gameSeed,
    aiSeed: 7,
    clock: () => 1_700_000_000_000,
    makeAi: standIn.makeAi,
    ruleset,
    makeMatch: (seed, now) => createLocalMatch(ruleset, config, seed, now),
    label: firstDeckCardName,
  });
  const frames: Frame[] = [];
  session.subscribe(() => {
    const frame = session.getSnapshot().frame;
    if (frame && frames.at(-1)?.seq !== frame.seq) frames.push(frame);
  });
  await playOut(session, standIn);
  return frames;
}

/** What each change of influence, or a card's move of the score, came from: the last thing told before it is a lead card, a reaction, or the card
 *  played, whose own event names it. */
export const truthOfChanges = (events: readonly GameEvent[]): [GameEvent, MoveCause | null][] => {
  let acting: "lead" | "reaction" = "lead";
  let playing: string | null = null;
  return events.flatMap((event): [GameEvent, MoveCause | null][] => {
    if (event.kind === "openingRevealed") acting = "lead";
    if (event.kind === "triggerFired") acting = "reaction";
    if (event.kind === "cardPlayed") playing = event.card;
    if (event.kind === "openingRevealed" || event.kind === "triggerFired") playing = null;
    if (!madeByCard(event)) return [];
    return [[event, event.source === playing ? null : { kind: acting, card: event.source }]];
  });
};
/** What each placement and points came from, frame by frame: a placement answers the card that ran before
 *  its frame, and points are spent on the one running after it. */
export const truth = (frames: readonly Frame[]): Map<GameEvent, MoveCause | null> => {
  const from = new Map(truthOfChanges(frames.flatMap((frame) => frame.events)));
  for (const [at, frame] of frames.entries())
    for (const event of frame.events) {
      if (event.kind === "influencePlaced" && at > 0) from.set(event, causeIn(frames[at - 1]!));
      if (event.kind === "pointsSpent") from.set(event, causeIn(frame));
    }
  return from;
};
/** `frames` as an online game's polls bring them: `size` steps in one frame, ending at each decision of the player's. */
export const polled = (frames: readonly Frame[], size: number): Frame[] => {
  const polls: Frame[] = [];
  let events: GameEvent[] = [];
  let steps = 0;
  for (const frame of frames) {
    events = [...events, ...frame.events];
    // The game's last steps come in a last poll, however few they are.
    if (++steps < size && frame.decision === null && frame !== frames.at(-1)) continue;
    polls.push({ ...frame, events });
    [events, steps] = [[], 0];
  }
  return polls;
};

/** What is wrong with the causes given for the rival's part of a move: another card's name, or none where a card that
 *  no event of the move names did it. */
export const wrongIn = (state: MoveState, from: ReturnType<typeof truth>, rival: Side): string[] => {
  const causes = causesOf(state.move, state.shown);
  const events = [state.move?.before ?? state.shown, ...(state.move?.frames ?? [])].flatMap((f) => f.events);
  return events.flatMap((event, at) => {
    const real = from.get(event);
    const told = causes.get(event);
    if (real === undefined || actedBy(event) !== rival || told?.kind === "unsure") return [];
    const named = events.slice(0, at).some((e) => e.kind === "triggerFired" && e.source === real?.card);
    const right = told === undefined ? real === null || named : same(real, told);
    return right ? [] : [`${event.kind}: ${told?.card}, not ${real?.card}`];
  });
};
export const unsureIn = ({ move, shown }: MoveState, rival: Side): number => {
  const causes = causesOf(move, shown);
  const events = (move?.frames ?? []).flatMap((f) => f.events);
  return events.filter((e) => actedBy(e) === rival && causes.get(e)?.kind === "unsure").length;
};

/** The rival's changes told under the wrong card when `frames` come `size` steps in a frame, wherever the screen opened,
 *  each named by `game` and the frame; and how many were told as unsure. */
export function misattributed(game: string, frames: readonly Frame[], rival: Side, size: number) {
  const wrong: string[] = [];
  let unsure = 0;
  const from = truth(frames);
  const polls = polled(frames, size);
  const opts = { pace: "live", walks: false, instant: true } as const;
  let state = start(polls[0]!);
  for (const [at, poll] of polls.entries()) {
    const opened = start(poll);
    const next = polls[at + 1];
    const seen = next === undefined ? [opened] : [opened, receive(opened, next, opts)];
    if (at > 0) {
      state = receive(state, poll, opts);
      seen.push(state);
      unsure += unsureIn(state, rival);
    }
    wrong.push(...seen.flatMap((s) => wrongIn(s, from, rival).map((l) => `${game} ${poll.seq} ${l}`)));
  }
  return { wrong, unsure };
}
