// The test page behind cardFace.e2e.ts (#775): the real game-against-the-AI view (VsAiView) on a real frame of the
// six-region game (../vsAiPage.tsx), where the test puts any first-deck card in play, in the Discard or Removed pile,
// with the waiting decision it names, in that card's era's theme, and a log naming cards, through `window.cardsPage`. So every card of every
// era is opened whole at both sizes without playing a game to reach it. Each change draws at once (flushSync), so the
// test measures the screen straight after.
import type {
  AbilityState,
  ActiveModifier,
  AnswerValue,
  CardId,
  Decision,
  EraId,
  PointsAction,
  Side,
} from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { firstDeckCardName, firstDeckCardRules, firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { eraText, mapNames } from "../../src/displayText.ts";
import { logEntry } from "../../src/eventPresentation.ts";
import { mountVsAiPage } from "../vsAiPage.tsx";

/**
 * The waiting decision the test may set: the action menu with every action (its 3 points, or those `spend` gives), a
 * placing in every country, the order of
 * the rival's event, a realignment in every country (its "Stop realigning" in the banner above the hand), a yes/no, a
 * discard of two from the rival's shown hand, Hypersonics' extra play (#776), a placing in every country with 1 point
 * left (#916), a play of a card from the hand (#914), one side's half of a yes/no asked to both at once (#1106), or
 * none.
 */
export type CardsAsk =
  | "menu"
  | "place"
  | "placeOne"
  | "placeFew"
  | "order"
  | "realign"
  | "yesNo"
  | "bothLio"
  | "bothSae"
  | "rivalDiscard"
  | "extraPlay"
  | "play"
  | null;

/** What the test may change: the hand, the card in play, the piles, the waiting decision and the era (its theme). */
export type CardsChange = {
  hand?: CardId[];
  inPlay?: CardId[];
  discard?: CardId[];
  removed?: CardId[];
  ask?: CardsAsk;
  /** With `ask: "menu"`, the actions the menu offers; left out, all of them. */
  actions?: PointsAction[];
  /** "printed": the asked menu spends the points printed on the card in play, so its face gives no reason for them. */
  spend?: "printed";
  /** The side at the screen; left out, as it was (LIO). */
  human?: Side;
  /** The card whose effect asks the waiting decision (the resolution stack's program source), or none (#776). */
  asking?: CardId | null;
  /** The rival's cards this side has been shown (#776). */
  shown?: CardId[];
  era?: EraId;
  /** The era the game is in, whose theme the whole screen wears. */
  gameEra?: EraId;
  /** True: a game with no map (its map box shows only its one line); false: the six-region map again. */
  noMap?: boolean;
  /** The log: SAE's hidden draw, then LIO discarding these cards, each a card name that opens the card (#775). */
  logCards?: CardId[];
  /** The Escalation level, which closes regions from 3 (#916). */
  escalation?: number;
  /** A country SAE controls, with 9 influence there (#916). */
  saeHolds?: string;
  /** The modifiers in force (#914). */
  modifiers?: ActiveModifier[];
  /** Each side's ability as it stands (#914): a ready Unified command adds to LIO's next card played for points. */
  abilities?: Record<Side, AbilityState>;
};

export type CardsPage = {
  show: (change: CardsChange) => void;
  /** Every first-deck card, with its era, in the deck's order. */
  cards: { id: CardId; era: EraId }[];
  /** The card whose rules text is longest. */
  longest: CardId;
  /** Each era's card with the longest rules text. */
  longestOf: Partial<Record<EraId, CardId>>;
  /** Every answer the screen has sent. */
  answers: AnswerValue[];
};

const view = mountVsAiPage();
const start = view.start;
const countries = start.view.public.map?.countries.map((c) => c.id) ?? [];

const DECISIONS: Record<NonNullable<CardsAsk>, Decision> = {
  menu: {
    id: "ask-menu",
    side: "lio",
    kind: "chooseAction",
    options: { points: 3, actions: ["place", "intervene", "realign", "techRace", "pass"], targets: countries },
  },
  place: { id: "ask-place", side: "lio", kind: "placeInfluence", options: { points: 3, countries } },
  placeOne: { id: "ask-place-one", side: "lio", kind: "placeInfluence", options: { points: 1, countries } },
  // Only the first country in reach: the others with none of LIO's influence are out of reach.
  placeFew: {
    id: "ask-place-few",
    side: "lio",
    kind: "placeInfluence",
    options: { points: 3, countries: countries.slice(0, 1) },
  },
  order: { id: "ask-order", side: "lio", kind: "rivalEventOrder", options: {} },
  realign: { id: "ask-realign", side: "lio", kind: "realign", options: { attempts: 3, targets: countries } },
  yesNo: { id: "ask-yesno", side: "lio", kind: "yesNo", options: {} },
  bothLio: { id: "ask-both-lio", side: "lio", kind: "yesNo", options: {}, simultaneousGroup: "both" },
  bothSae: { id: "ask-both-sae", side: "sae", kind: "yesNo", options: {}, simultaneousGroup: "both" },
  rivalDiscard: { id: "ask-discard", side: "lio", kind: "discardCards", options: { from: "rivalHand", count: 2 } },
  extraPlay: { id: "ask-extra", side: "lio", kind: "extraPlay", options: {} },
  play: {
    id: "ask-play",
    side: "lio",
    kind: "playCardAs",
    options: { from: "hand", uses: { own: ["event", "points"], rival: ["points"], neutral: ["event", "points"] } },
  },
};

/** The decision `ask` names, its menu offering only `actions` when given. */
function decisionFor(ask: NonNullable<CardsAsk>, actions: PointsAction[] | undefined): Decision {
  const asked = DECISIONS[ask];
  return ask === "menu" && actions !== undefined && "actions" in asked.options
    ? ({ ...asked, options: { ...asked.options, actions } } as Decision)
    : asked;
}

/** LIO's own state with `hand` as its hand and `shown` as the rival's cards it knows, or as they were. */
const mineWith = (frame: Frame, hand: CardId[] | undefined, shown: CardId[] | undefined): Frame["view"]["mine"] => {
  const mine = frame.view.mine;
  if (mine === null) return mine;
  return { ...mine, hand: hand ?? mine.hand, knowledge: shown ?? mine.knowledge };
};

/** The public view as it was, with no map for a game without one, or with the six-region map again. */
function withMap(pub: Frame["view"]["public"], noMap: boolean | undefined): Frame["view"]["public"] {
  if (noMap === undefined) return pub;
  if (!noMap) return { ...pub, ...(start.view.public.map && { map: start.view.public.map }) };
  const mapless = { ...pub };
  delete mapless.map;
  return mapless;
}

/** SAE's hidden draw, then LIO discarding `cards`, as the game against the AI writes its log. */
const logOf = (pub: Frame["view"]["public"], cards: CardId[]) =>
  (
    [
      { kind: "cardDrawnHidden", visibility: "public", side: "sae" },
      { kind: "cardsDiscarded", visibility: "public", side: "lio", by: "lio", cards },
    ] as const
  ).map((event) => logEntry(event, { card: firstDeckCardName, era: eraText, ...mapNames(pub) }));

/** The resolution stack with `asking` as the card whose effect runs; none for null; as it was for undefined. */
function stackFor(asking: CardId | null | undefined, was: Frame["view"]["public"]["stack"]) {
  if (asking === undefined) return was;
  return asking === null ? [] : [{ kind: "program" as const, steps: [], next: 0, vars: [], source: asking }];
}

/** `influence` with SAE holding 9 and LIO 1 in `country`: SAE controls it, and LIO may still place there. */
const held = (influence: Frame["view"]["public"]["influence"], country: string) => [
  ...(influence ?? []).filter((e) => e.country !== country),
  { country, lio: 1, sae: 9 },
];

const rulesLength = (id: CardId): number => firstDeckCardRules(id)?.length ?? 0;

const longestOf: Partial<Record<EraId, CardId>> = {};
for (const { id, era } of firstDeckRuleset.cards) {
  const held = longestOf[era];
  if (held === undefined || rulesLength(id) > rulesLength(held)) longestOf[era] = id;
}

/** The action menu with the points printed on `card` to spend. */
const printedMenu = (card: CardId | undefined, actions: PointsAction[] | undefined): Decision => {
  const asked = decisionFor("menu", actions);
  const points = firstDeckRuleset.cards.find(({ id }) => id === card)!.ops;
  return { ...asked, options: { ...asked.options, points } } as Decision;
};

const page: CardsPage = {
  longestOf,
  cards: firstDeckRuleset.cards.map(({ id, era }) => ({ id, era })),
  longest: firstDeckRuleset.cards.reduce((a, b) => (rulesLength(b.id) > rulesLength(a.id) ? b : a)).id,
  answers: view.answers,
  show: (change) => {
    const { ask, asking, shown, era, hand, inPlay, discard, removed, noMap, logCards, escalation, saeHolds } = change;
    const snapshot = view.snapshot();
    const frame: Frame = snapshot.frame ?? start;
    let decision = frame.decision;
    if (ask !== undefined) decision = ask === null ? null : decisionFor(ask, change.actions);
    const was = frame.view.public;
    if (change.spend === "printed") decision = printedMenu((inPlay ?? was.inPlay)[0], change.actions);
    const pub = {
      ...withMap(was, noMap),
      inPlay: inPlay ?? was.inPlay,
      discard: discard ?? was.discard,
      removed: removed ?? was.removed,
      stack: stackFor(asking, was.stack),
      ...(change.gameEra === undefined ? {} : { era: change.gameEra }),
      ...(escalation === undefined ? {} : { escalation }),
      ...(saeHolds === undefined ? {} : { influence: held(was.influence, saeHolds) }),
      ...(change.modifiers === undefined ? {} : { modifiers: change.modifiers }),
      ...(change.abilities === undefined ? {} : { abilities: change.abilities }),
    };
    view.set(
      {
        ...snapshot,
        human: change.human ?? snapshot.human,
        era: era ?? snapshot.era,
        log: logCards === undefined ? snapshot.log : logOf(pub, logCards),
        frame: {
          ...frame,
          viewer: change.human ?? frame.viewer,
          decision,
          view: { ...frame.view, public: pub, mine: mineWith(frame, hand, shown) },
        },
      },
      true,
    );
  },
};

Object.assign(window, { cardsPage: page });
