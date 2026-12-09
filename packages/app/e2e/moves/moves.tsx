// The test page behind movePlayer.e2e.ts (#885): the real game-against-the-AI view on a real frame of the six-region
// game (../vsAiPage.tsx), inside the app's move speed setting, kept in the page's localStorage as appRoot.tsx keeps it.
// `window.movesPage.aiMove()` brings SAE's move as a game against the AI brings it: one frame for each placement, each
// drawn on its own, in three countries of three regions; the last frame carries LIO's next decision.
import type { ContingencyDeck, Decision, DeckId, GameEvent, InfluenceEntry, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import type { VsAiSnapshot } from "../../src/vsAi/session.ts";
import {
  firstDeckCardName,
  firstDeckCardPlayerText,
  firstDeckCardRules,
  firstDeckRuleset,
} from "@terminal-dusk/host/first-deck";
import { speedSettings } from "../../src/game/movePlayer/moveSpeed.ts";
import { MoveSpeedContext } from "../../src/game/movePlayer/SpeedControl.tsx";
import { webStore } from "../../src/platform/storage.ts";
import { mountVsAiPage } from "../vsAiPage.tsx";

/** A country the move places in. */
export type Placement = { country: string; name: string; region: string };

export type MovesPage = {
  /** The countries SAE's move places in, in order. */
  placements: Placement[];
  /** SAE's influence in each of them once the move has played. */
  after: Record<string, number>;
  /** Brings SAE's move. */
  aiMove: () => void;
  /** SAE's cards a card shows LIO (#886), in hand order, with the names the screen shows. */
  revealed: { id: string; name: string }[];
  /** A card shows LIO SAE's hand: one frame with the event, and LIO's next decision. */
  showHand: () => void;
  /** A card shows SAE LIO's hand: one frame with the notice, then SAE's placement. */
  handSeen: () => void;
  /** The cards left in `deck` on the frame the page shows, set at once (#888: a deck near its reshuffle). */
  setLeft: (deck: DeckId, left: number[]) => void;
  /** `deck` gives its card `value`, as a draw for SAE's tech race attempt (it succeeds): one frame, the deck one card
   *  down, or back to all its cards with a reshuffle when two would be left, and LIO's next decision. `insteadOf`: a
   *  World deck draw in place of that side's deck, the other side having played its card (#923). */
  draw: (deck: DeckId, value: number, insteadOf?: Side) => void;
  /** The card with the longest text a face shows (its player text, else its rules text), which SAE plays (#891). */
  longest: { id: string; name: string };
  /** SAE plays `longest` for its event, or for 3 points, then places in the first country: one frame, and LIO's next
   *  decision. */
  playCard: (as: "event" | "points") => void;
};

const revealed = firstDeckRuleset.cards
  .filter((card) => card.affiliation === "sae")
  .slice(0, 3)
  .map((card) => ({ id: card.id, name: firstDeckCardName(card.id) }));

const shownText = (id: string): number => (firstDeckCardPlayerText(id) ?? firstDeckCardRules(id) ?? "").length;
const longestCard = firstDeckRuleset.cards.reduce((a, b) => (shownText(b.id) > shownText(a.id) ? b : a));
const longest = { id: longestCard.id, name: firstDeckCardName(longestCard.id) };

const speed = speedSettings(webStore(localStorage));
const view = mountVsAiPage((game) => <MoveSpeedContext.Provider value={speed}>{game}</MoveSpeedContext.Provider>);
const map = view.start.view.public.map!;

// The first country of each of the first three regions, in the map's order.
const placements: Placement[] = [];
for (const country of map.countries) {
  if (placements.length === 3 || placements.some((p) => p.region === country.region)) continue;
  placements.push({ country: country.id, name: country.name, region: country.region });
}

const next: Decision = { id: "moves-next", side: "lio", kind: "yesNo", options: {} };

/** `influence` with one more of SAE's in `country`. */
function plusOne(influence: readonly InfluenceEntry[], country: string): InfluenceEntry[] {
  const known = influence.some((entry) => entry.country === country);
  const added = influence.map((entry) => (entry.country === country ? { ...entry, sae: entry.sae + 1 } : entry));
  return known ? added : [...added, { country, lio: 0, sae: 1 }];
}

const startInfluence = view.start.view.public.influence ?? [];
const after: Record<string, number> = {};
for (const { country } of placements) {
  after[country] = (startInfluence.find((entry) => entry.country === country)?.sae ?? 0) + 1;
}

/** The next frame, with `events`, as the page draws it. */
function bring(events: GameEvent[], withNext: boolean, extra: Partial<VsAiSnapshot> = {}): void {
  const from: Frame = view.snapshot().frame ?? view.start;
  const pub = from.view.public;
  const frame: Frame = {
    ...from,
    seq: from.seq + 1,
    events,
    decision: withNext ? next : null,
    view: { ...from.view, public: { ...pub, pending: withNext ? [next] : [] } },
  };
  view.set({ ...view.snapshot(), frame, ...extra }, true);
}

/** The frame the page shows, with `deck` holding `left`. */
function withDeck(from: Frame, deck: DeckId, left: number[]): Frame {
  const pub = from.view.public;
  const was: ContingencyDeck = pub.contingency[deck];
  const contingency = { ...pub.contingency, [deck]: { cards: was.cards, left } };
  return { ...from, view: { ...from.view, public: { ...pub, contingency } } };
}

const page: MovesPage = {
  placements,
  setLeft: (deck, left) => {
    const from: Frame = view.snapshot().frame ?? view.start;
    view.set({ ...view.snapshot(), frame: withDeck(from, deck, left) }, true);
  },
  draw: (deck, value, insteadOf) => {
    const from: Frame = view.snapshot().frame ?? view.start;
    const was = from.view.public.contingency[deck];
    const at = was.left.indexOf(value);
    const rest = was.left.filter((_, i) => i !== at);
    const reshuffle = rest.length === 2;
    const events: GameEvent[] = [
      insteadOf === undefined
        ? { kind: "contingencyDrawn", visibility: "public", deck, value }
        : { kind: "contingencyDrawn", visibility: "public", deck, value, insteadOf },
    ];
    if (reshuffle) events.push({ kind: "contingencyDeckReshuffled", visibility: "public", deck });
    events.push({
      kind: "techRaceAttempted",
      visibility: "public",
      side: "sae",
      card: "s2",
      points: 1,
      cost: 1,
      draw: value,
      bonus: 0,
      from: 0,
      to: 1,
      first: false,
    });
    const pub = from.view.public;
    const frame = withDeck(
      {
        ...from,
        seq: from.seq + 1,
        events,
        decision: next,
        view: { ...from.view, public: { ...pub, pending: [next] } },
      },
      deck,
      reshuffle ? [...was.cards] : rest,
    );
    view.set({ ...view.snapshot(), frame }, true);
  },
  after,
  revealed,
  longest,
  playCard: (as) => {
    const events: GameEvent[] = [{ kind: "cardPlayed", visibility: "public", side: "sae", card: longest.id, as }];
    if (as === "points") events.push({ kind: "pointsSpent", visibility: "public", side: "sae", amount: 3 });
    events.push({
      kind: "influencePlaced",
      visibility: "public",
      side: "sae",
      country: placements[0]!.country,
      cost: 1,
    });
    bring(events, true);
  },
  showHand: () => {
    const cards = revealed.map((card) => card.id);
    const event: GameEvent = {
      kind: "handRevealed",
      visibility: "lio",
      side: "sae",
      cards,
      publicForm: { kind: "handRevealedHidden", visibility: "public", side: "sae", cards: cards.length },
    };
    const from = view.snapshot().frame ?? view.start;
    const seen = [
      { seq: from.seq + 1, side: "sae" as const, cards, era: "era-1" as const, turn: from.view.public.turn },
    ];
    bring([event], true, { seenHands: [...view.snapshot().seenHands, ...seen] });
  },
  handSeen: () => {
    const hidden: GameEvent = { kind: "handRevealedHidden", visibility: "public", side: "lio", cards: 3 };
    const placed: GameEvent = {
      kind: "influencePlaced",
      visibility: "public",
      side: "sae",
      country: placements[0]!.country,
      cost: 1,
    };
    bring([hidden, placed], true);
  },
  aiMove: () => {
    let frame: Frame = view.snapshot().frame ?? view.start;
    placements.forEach(({ country }, i) => {
      const last = i === placements.length - 1;
      const event: GameEvent = { kind: "influencePlaced", visibility: "public", side: "sae", country, cost: 1 };
      const pub = frame.view.public;
      frame = {
        ...frame,
        seq: frame.seq + 1,
        events: [event],
        decision: last ? next : null,
        view: {
          ...frame.view,
          public: { ...pub, influence: plusOne(pub.influence ?? [], country), pending: last ? [next] : [] },
        },
      };
      // Each frame drawn before the next arrives, as the AI's answers come one at a time from its worker.
      view.set({ ...view.snapshot(), frame }, true);
    });
  },
};

Object.assign(window, { movesPage: page });
