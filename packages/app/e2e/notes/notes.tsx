// The test page behind lastingNotes.e2e.ts (#892): the real game-against-the-AI view on a real frame of the six-region
// game, from the first frame with one change in force (a modifier of the hand's first card) and one reaction waiting (of
// its second), inside the app's move speed setting. `window.notesPage` brings, each as a frame of its own with its log
// lines: SAE's move (3 points, two placements), the reaction firing, the modifier ending, and a card setting a lasting
// marker (#920); and it puts any set of lasting changes in force at once (#1106).
import type { Decision, GameEvent, InfluenceEntry } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { firstDeckCardName } from "@terminal-dusk/host/first-deck";
import { eraText, mapNames } from "../../src/displayText.ts";
import { logEntry } from "../../src/eventPresentation.ts";
import type { LogLine } from "../../src/eventPresentation.ts";
import { speedSettings } from "../../src/game/movePlayer/moveSpeed.ts";
import { MoveSpeedContext } from "../../src/game/movePlayer/SpeedControl.tsx";
import { webStore } from "../../src/platform/storage.ts";
import { mountVsAiPage } from "../vsAiPage.tsx";

export type NotesPage = {
  /** The cards of the modifier and of the reaction. */
  modifier: string;
  reaction: string;
  /** The countries SAE's move places in, with their names. */
  countries: { id: string; name: string }[];
  aiMove: () => void;
  fire: () => void;
  endModifier: () => void;
  setMarker: () => void;
  /** A chip for each of these lasting markers and no other, with no move before them (chipsLong.e2e.ts). */
  setLasting: (markers: string[]) => void;
  /** Exactly these changes in force, with no move before them, in this era's theme (chipsRow.e2e.ts). */
  setInForce: (inForce: InForce) => void;
  /** A placing that offers every country, SAE in control of each, so each box carries a mark (plaqueRows.e2e.ts). */
  setPicking: () => void;
  /** One point placed in the last country, and the same placing asked again (listView.e2e.ts). */
  placeAgain: () => void;
};

/** The cards of the modifiers and of the waiting reactions, the lasting markers, and the era. */
export type InForce = { modifiers: string[]; triggers: string[]; markers: string[]; era: string };

const speed = speedSettings(webStore(localStorage));
const view = mountVsAiPage((game) => <MoveSpeedContext.Provider value={speed}>{game}</MoveSpeedContext.Provider>);
const hand = view.start.view.mine?.hand ?? [];
const [modifier, reaction] = [hand[0]!, hand[1]!];
const expires = { kind: "turnEnd", turn: 1 } as const;
const mod = { hook: "opsValue", side: "both", add: -1 } as const;

const map = view.start.view.public.map!;
const countries = map.countries.slice(0, 2).map(({ id, name }) => ({ id, name }));
const next: Decision = { id: "notes-next", side: "lio", kind: "yesNo", options: {} };

/** The page's first frame: the changes in force, as a reload would show them. */
const first: Frame = {
  ...view.start,
  decision: null,
  view: {
    ...view.start.view,
    public: {
      ...view.start.view.public,
      modifiers: [{ source: modifier, mod, expires }],
      triggers: [{ source: reaction, hook: "cardPlayed", do: [], expires }],
    },
  },
};
view.set({ ...view.snapshot(), frame: first }, true);

const plusOne = (influence: readonly InfluenceEntry[], country: string): InfluenceEntry[] => {
  const known = influence.some((entry) => entry.country === country);
  const added = influence.map((entry) => (entry.country === country ? { ...entry, sae: entry.sae + 1 } : entry));
  return known ? added : [...added, { country, lio: 0, sae: 1 }];
};

/** A placing in any country: 2 points an influence where the rival controls it, so every box says "×2". */
const picking: Decision = {
  id: "notes-place",
  side: "lio",
  kind: "placeInfluence",
  options: { points: 4, countries: map.countries.map((c) => c.id) },
};

/** Draws the frame after the current one, with `events` and their log lines; `ask` is what it then waits for. */
function bring(
  events: GameEvent[],
  change: (pub: Frame["view"]["public"]) => Frame["view"]["public"],
  ask: Decision | null,
): void {
  const { frame, log } = view.snapshot();
  const now = frame ?? first;
  const pub = change(now.view.public);
  const names = { card: firstDeckCardName, era: eraText, ...mapNames(pub) };
  const lines: LogLine[] = events.map((event) => logEntry(event, names));
  view.set(
    {
      ...view.snapshot(),
      frame: {
        ...now,
        seq: now.seq + 1,
        events,
        decision: ask,
        view: { ...now.view, public: { ...pub, pending: ask === null ? [] : [ask] } },
      },
      log: [...log, ...lines],
    },
    true,
  );
}

const page: NotesPage = {
  modifier,
  reaction,
  countries,
  aiMove: () =>
    bring(
      [
        { kind: "pointsSpent", visibility: "public", side: "sae", amount: 3 },
        ...countries.map((c): GameEvent => ({
          kind: "influencePlaced",
          visibility: "public",
          side: "sae",
          country: c.id,
          cost: 1,
        })),
      ],
      (pub) => ({ ...pub, influence: countries.reduce((all, c) => plusOne(all, c.id), pub.influence ?? []) }),
      next,
    ),
  fire: () =>
    bring([{ kind: "triggerFired", visibility: "public", source: reaction, hook: "cardPlayed" }], (pub) => pub, null),
  endModifier: () =>
    bring(
      [{ kind: "modifierEnded", visibility: "public", source: modifier, mod }],
      (pub) => ({ ...pub, modifiers: [] }),
      null,
    ),
  setMarker: () =>
    bring(
      [{ kind: "marker", visibility: "public", label: "union founded", lasting: true }],
      (pub) => ({ ...pub, markers: [...pub.markers, "union founded"] }),
      null,
    ),
  setLasting: (markers) => bring([], (pub) => ({ ...pub, modifiers: [], triggers: [], markers }), null),
  setInForce: ({ modifiers, triggers, markers, era }) =>
    bring(
      [],
      (pub) => ({
        ...pub,
        era,
        modifiers: modifiers.map((source) => ({ source, mod, expires })),
        triggers: triggers.map((source) => ({ source, hook: "cardPlayed" as const, do: [], expires })),
        markers,
      }),
      null,
    ),
  setPicking: () =>
    bring(
      [],
      (pub) => ({
        ...pub,
        // LIO's 1 lets it place in every country; SAE's 9 controls each, whatever its stability.
        influence: map.countries.map((c) => ({ country: c.id, lio: 1, sae: 9 })),
      }),
      picking,
    ),
  placeAgain: () =>
    bring(
      [{ kind: "influencePlaced", visibility: "public", side: "lio", country: map.countries.at(-1)!.id, cost: 2 }],
      (pub) => pub,
      { ...picking, id: "notes-place-2" },
    ),
};

Object.assign(window, { notesPage: page });
