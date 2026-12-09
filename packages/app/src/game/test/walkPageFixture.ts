// The live pages an era's scoring walk is checked on (scoringWalkPage.dom.test.tsx, scoringWalkHeld.dom.test.tsx): the
// display data, a six-region game's opening frame, its scoring frame and the frame after, and an online snapshot.
import type { GameEvent, Viewer } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { firstDeckRuleset, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { pointsOf } from "../../displayText.ts";
import type { OnlineGameSnapshot } from "../../online/onlineGame.ts";
import { cardAffiliation, cardName, cardQuestion } from "../../testMode/fixture.ts";
import { createLocalMatch } from "../../transport/localMatch.ts";

export const display = {
  label: cardName,
  question: cardQuestion,
  affiliation: cardAffiliation,
  points: pointsOf(firstDeckRuleset),
};

/** The opening frame of a six-region game in Era 1, as `viewer` sees it. */
export function openingFrame(viewer: Viewer): Frame {
  const made = createLocalMatch(firstDeckRuleset, sixRegionMapConfig(), "walk-page", () => 0);
  if (!made.ok) throw new Error(made.error.code);
  let latest: Frame | null = null;
  made.value.transportFor(viewer).subscribe((frame) => (latest = frame));
  return latest!;
}

/** The next frame: Era 1 scores one region, and the engine is already in Era 2. */
export function scoringFrame(before: Frame): Frame {
  const pub = before.view.public;
  const events: GameEvent[] = [
    { kind: "regionScored", visibility: "public", region: pub.map!.regions[0]!.id, lio: 3, sae: 1 },
    { kind: "scoreChanged", visibility: "public", from: 0, to: -2 },
    { kind: "eraStarted", visibility: "public", era: "era-2", cardsAdded: 4 },
  ];
  return { ...before, seq: before.seq + 1, events, view: { ...before.view, public: { ...pub, era: "era-2" } } };
}
export const laterFrame = (before: Frame): Frame => ({ ...before, seq: before.seq + 1, events: [] });

export const online = (
  frame: Frame,
  turn: OnlineGameSnapshot["turn"],
  recent?: readonly Frame[],
): OnlineGameSnapshot => ({
  frame,
  ...(recent === undefined ? {} : { recent }),
  log: [],
  era: frame.view.public.era ?? null,
  turn,
  deadline: null,
  rings: { lio: { at: 48 * 3_600_000, days: 3 }, sae: { at: 48 * 3_600_000, days: 3 } },
  refusal: null,
  signedOut: false,
});
export const onlineGame = { answer: () => Promise.resolve(), close: () => undefined };
