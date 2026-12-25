// How each EventKind is presented. A new kind without an entry here fails the type check (hard rule 9).
import { SIDES } from "@terminal-dusk/engine";
import type {
  CardId,
  CountryId,
  DeckId,
  EventKind,
  GameEvent,
  HookId,
  ModifierSpec,
  Side,
  VarValue,
} from "@terminal-dusk/engine";
import { SIDE_NAME, markerName, scoreText } from "./displayText.ts";
import { firstDeckEraCardsOf, firstDeckEraTitle } from "@terminal-dusk/host/home";
import { actedBy } from "./game/movePlayer/moveActor.ts";
import type { GameNames } from "./displayText.ts";

/**
 * One game-log line per event, naming cards and eras by `names` and sides as LIO and SAE. `countries`, on the
 * kinds that act on the map, names the countries the event touched, which the drawn map highlights (L2, #465).
 * `beat` is how many beats the event gets when a move plays (#885; game/movePlayer/): 1 for each kind the player
 * watches happen, 0 for the card draws, a plain marker, the lead cards (their panel shows them) and the regions scored
 * (the scoring walk shows them); a kind whose events differ gives it per event (a lasting marker gets 1: its chip comes
 * in on it, #920). A beat lasts as long as the move speed says (moveSpeed.ts).
 */
export type EventPresentation = {
  [K in EventKind]: {
    beat: 0 | 1 | ((event: Extract<GameEvent, { kind: K }>) => 0 | 1);
    log: (event: Extract<GameEvent, { kind: K }>, names: GameNames) => string;
    countries?: (event: Extract<GameEvent, { kind: K }>) => CountryId[];
  };
};

/** The one country an event acts on. */
const itsCountry = (event: { country: CountryId }): CountryId[] => [event.country];

/** When a trigger's hook happens, in words. */
const HOOK_TEXT: Record<HookId, string> = {
  cardPlayed: "whenever a card is played this turn",
  turnEnd: "at the end of this turn",
};

/** A marker's value as text: both sides' answers read "LIO yes, SAE no", in SIDES order. */
const shown = (value: VarValue): string =>
  typeof value === "object"
    ? SIDES.map((side) => `${SIDE_NAME[side]} ${value[side] ? "yes" : "no"}`).join(", ")
    : String(value);

/** A Contingency deck in words: "the LIO Contingency deck", or "the World deck". */
const deckText = (deck: DeckId): string =>
  deck === "world" ? "the World deck" : `the ${SIDE_NAME[deck]} Contingency deck`;

/**
 * Why a draw came from the World deck when its card named a side's deck, or null for any other draw: the other side
 * played that side's card, and a rival's card's draws from its owner's deck use the World deck (#923).
 */
export function worldDrawReason(event: Extract<GameEvent, { kind: "contingencyDrawn" }>): string | null {
  const owner = event.insteadOf;
  if (owner === undefined) return null;
  const player = SIDES.find((side) => side !== owner)!;
  return `because ${SIDE_NAME[player]} played ${SIDE_NAME[owner]}'s card`;
}

/** A deck at the start of a sentence, a side's deck by its owner: "SAE's Contingency deck". */
const ownedDeckText = (deck: DeckId): string =>
  deck === "world" ? "The World deck" : SIDE_NAME[deck] + "'s Contingency deck";

/** The bid winner's choice of order (#1097), in words: "LIO chose to place second: SAE places first." */
const chosenOrder = (event: { side: Side; first: Side }): string =>
  `${SIDE_NAME[event.side]} chose to place ${event.first === event.side ? "first" : "second"}: ` +
  `${SIDE_NAME[event.first]} places first.`;

/** Cards by name, in order, or "no cards". */
const cardList = (cards: string[], names: GameNames): string => cards.map(names.card).join(", ") || "no cards";

export const eventPresentation: EventPresentation = {
  cardDrawn: { beat: 0, log: (event, names) => `${SIDE_NAME[event.side]} drew ${names.card(event.card)}.` },
  cardDrawnHidden: { beat: 0, log: (event) => `${SIDE_NAME[event.side]} drew a card.` },
  marker: {
    beat: (event) => (event.lasting === true ? 1 : 0),
    // A lasting marker by its name, as its card's "Lasting: <Name>" (#919, #920); a plain one by its label.
    log: (event) => {
      const head = event.lasting === true ? `Lasting: ${markerName(event.label)}` : `Marker ${event.label}`;
      return event.value === undefined ? `${head}.` : `${head}: ${shown(event.value)}.`;
    },
  },
  pointsSpent: {
    beat: 1,
    log: (event) => `${SIDE_NAME[event.side]} spent ${event.amount} point${event.amount === 1 ? "" : "s"}.`,
  },
  influencePlaced: {
    beat: 1,
    countries: itsCountry,
    log: (event, names) =>
      `${SIDE_NAME[event.side]} placed 1 influence in ${names.country(event.country)} for ${event.cost} point${event.cost === 1 ? "" : "s"}.`,
  },
  influenceChanged: {
    beat: 1,
    countries: itsCountry,
    log: (event, names) =>
      `${SIDE_NAME[event.side]} ${event.change > 0 ? "gained" : "lost"} ${Math.abs(event.change)} influence in ${names.country(event.country)}.`,
  },
  realigned: {
    beat: 1,
    countries: itsCountry,
    log: (event, names) => {
      const total = (side: "lio" | "sae") =>
        `${SIDE_NAME[side]} ${event.totals[side]}` +
        (event.tech === 1 && event.side === side ? " (incl. + 1 tech)" : "");
      return (
        `${SIDE_NAME[event.side]} realigned in ${names.country(event.country)}: ${total("lio")}, ${total("sae")}. ` +
        (event.loser === null
          ? "A tie: nothing changed."
          : `${SIDE_NAME[event.loser]} lost ${event.removed} influence.`)
      );
    },
  },
  intervened: {
    beat: 1,
    countries: itsCountry,
    log: (event, names) =>
      `${SIDE_NAME[event.side]} intervened in ${names.country(event.country)}: draw ${event.draw} + ${event.points} point${event.points === 1 ? "" : "s"} - 2 x stability ` +
      `${event.stability}${event.tech === 1 ? " + 1 tech" : ""} = ${event.result}` +
      (event.result > 0 ? `; removed ${event.removed} rival influence, added ${event.added} own.` : "; no change."),
  },
  drawPileReshuffled: {
    beat: 1,
    log: (event) => `The draw pile ran out: ${event.cards} discarded cards were shuffled into a new one.`,
  },
  eraStarted: {
    beat: 1,
    log: (event, names) => {
      const added = `${event.cardsAdded} cards shuffled into the draw pile.`;
      // The older future cards join in a year of the era still in play (#1106): say whose cards, with no years.
      const cardsOf = firstDeckEraCardsOf(event.era);
      return cardsOf === undefined
        ? `${names.era(event.era)} started: ${added}`
        : `${firstDeckEraTitle(cardsOf)}: ${added}`;
    },
  },
  eraEventStarted: { beat: 1, log: (event, names) => `${names.card(event.event)} happens.` },
  // The opening's bid before turn 1 (#1073): both numbers at once; the winner then chooses its place (#1097).
  openingBid: {
    beat: 1,
    log: (event) =>
      `Opening bid: ${SIDE_NAME.lio} ${event.lio}, ${SIDE_NAME.sae} ${event.sae}. ` +
      (event.winner === null ? "A tie: both bid again." : `${SIDE_NAME[event.winner]} wins and chooses when to place.`),
  },
  openingOrderChosen: { beat: 1, log: chosenOrder },
  openingRevealed: {
    beat: 0,
    log: (event, names) =>
      "Lead cards: " + event.picks.map((p) => SIDE_NAME[p.by] + " picked " + names.card(p.card)).join(", then ") + ".",
  },
  // A card played from a hand (#890): the rival's card is named, for its event or its points; the points themselves are
  // the pointsSpent line's, since a modifier may change them.
  cardPlayed: {
    beat: 1,
    log: (event, names) =>
      `${SIDE_NAME[event.side]} played ${names.card(event.card)} for its ${event.as === "event" ? "event" : "points"}.`,
  },
  contingencyDrawn: {
    beat: 1,
    log: (event) => {
      const why = worldDrawReason(event);
      const from = why === null ? deckText(event.deck) : deckText(event.deck) + ", " + why;
      return `A contingency was drawn from ${from}: ${event.value}.`;
    },
  },
  abilityRedraw: {
    beat: 1,
    log: (event) =>
      `${SIDE_NAME[event.side]}'s Resilient institutions set the ${event.setAside} aside and drew again from ${deckText(event.deck)}.`,
  },
  abilityReady: {
    beat: 1,
    log: (event) =>
      `${SIDE_NAME[event.side]}'s Unified command is ready: its next card played for points this turn counts more.`,
  },
  abilityBonus: {
    beat: 1,
    log: (event) =>
      `${SIDE_NAME[event.side]}'s Unified command adds ${event.amount} point${event.amount === 1 ? "" : "s"}.`,
  },
  contingencyDeckReshuffled: { beat: 1, log: (event) => `${ownedDeckText(event.deck)} was shuffled back together.` },
  modifierStarted: {
    beat: 1,
    log: (event, names) => `${names.card(event.source)}: ${modifierText(event.mod)}, until the end of the turn.`,
  },
  modifierEnded: {
    beat: 1,
    log: (event, names) => `${names.card(event.source)}'s change ended: ${modifierText(event.mod)}.`,
  },
  triggerSet: {
    beat: 1,
    log: (event, names) => `${names.card(event.source)} set a reaction ${HOOK_TEXT[event.hook]}.`,
  },
  triggerFired: {
    beat: 1,
    log: (event, names) => `${names.card(event.source)}'s reaction ran (${HOOK_TEXT[event.hook]}).`,
  },
  triggerEnded: {
    beat: 1,
    log: (event, names) => `${names.card(event.source)}'s reaction ended (${HOOK_TEXT[event.hook]}).`,
  },
  handRevealed: {
    beat: 1,
    log: (event, names) => `${SIDE_NAME[event.side]}'s hand was shown to you: ${cardList(event.cards, names)}.`,
  },
  handRevealedHidden: {
    beat: 1,
    // To the side whose hand it was, the line speaks to them (the banner shows it, #886); to everyone else it is as before.
    log: (event, names) =>
      names.viewer === event.side
        ? `${SIDE_NAME[SIDES.find((side) => side !== event.side) ?? event.side]} has seen your hand.`
        : `${SIDE_NAME[event.side]}'s hand of ${event.cards} cards was shown to the other side.`,
  },
  cardsDiscarded: {
    beat: 1,
    log: (event, names) => `${SIDE_NAME[event.side]} discarded ${cardList(event.cards, names)}.`,
  },
  playPassed: { beat: 1, log: (event) => `${SIDE_NAME[event.side]} has no card left and passes.` },
  escalationChanged: {
    beat: 1,
    log: (event) => `Escalation ${event.to > event.from ? "rises" : "falls"} to ${event.to}.`,
  },
  escalationCrisis: {
    beat: 1,
    // Escalation drops to 3, or the game ends with it still at 6, depending on the score track: the lines after this one say which.
    log: (event) => `Crisis: ${SIDE_NAME[event.side]} draws ${event.value}. The lines that follow show the result.`,
  },
  regionScored: {
    beat: 0,
    log: (event, names) => `Era scoring, ${names.region(event.region)}: LIO ${event.lio}, SAE ${event.sae}.`,
  },
  scoreChanged: {
    beat: 1,
    log: (event) => `The score track moves from ${scoreText(event.from)} to ${scoreText(event.to)}.`,
  },
  // The cap on one era scoring's move held the track back (#1096): the region lines above show the points, this says
  // why the track moved less. No beat of its own: the scoring walk shows the cap.
  scoringCapped: {
    beat: 0,
    log: (event) =>
      `Era scoring capped at ${event.cap}: it was worth ${Math.abs(event.worth)} steps towards ${
        event.worth < 0 ? "LIO" : "SAE"
      }, and the score track moves at most ${event.cap} in one era's scoring.`,
  },
  // Placeholder wording for the owner (#1068); the score line after it shows the track's move.
  credibilityGap: {
    beat: 1,
    log: (event) =>
      `Credibility gap: ${SIDE_NAME[event.side]} spent ${event.spent} on interventions this turn, short of ${event.required}.`,
  },
  // A side short of Credibility's points that owed nothing (#1140): the log says why, and the track does not move.
  credibilityExcused: {
    beat: 0,
    log: (event) =>
      `Credibility: ${SIDE_NAME[event.side]} spent ${event.spent} on interventions this turn, short of ${event.required}, but owes nothing: ${
        event.reason === "standIn" ? "the game played its turn for it." : "it had no country to intervene in all turn."
      }`,
  },
  // The minimal line hard rule 9 needs; the tech race's full log and screen are R26.
  techRaceAttempted: {
    beat: 1,
    log: (event, names) => {
      const bonus = event.bonus > 0 ? " +" + event.bonus : "";
      const result = event.to === event.from ? "no move." : `the marker moves from ${event.from} to ${event.to}.`;
      return `${SIDE_NAME[event.side]}'s tech race attempt with ${names.card(event.card)} draws ${event.draw}${bonus}: ${result}`;
    },
  },
};

/** A modifier in the cards' own words (#921), such as "each spend by either side is worth 1 less (never below 1)". */
function modifierText(mod: ModifierSpec): string {
  const who = mod.side === "both" ? "either side" : SIDE_NAME[mod.side];
  const change = `${Math.abs(mod.add)} ${mod.add > 0 ? "more" : "less"}`;
  const floor = mod.min === undefined ? "" : ` (never below ${mod.min})`;
  return `each spend by ${who} is worth ${change}${floor}`;
}

/** One log line for an event, naming cards and eras by `names`. */
export function logLine(event: GameEvent, names: GameNames): string {
  return (eventPresentation[event.kind].log as (e: GameEvent, n: GameNames) => string)(event, names);
}

/** How many beats `event` gets when a move plays (the `beat` of its kind's entry). */
export function beatOf(event: GameEvent): 0 | 1 {
  const beat = eventPresentation[event.kind].beat as 0 | 1 | ((e: GameEvent) => 0 | 1);
  return typeof beat === "function" ? beat(event) : beat;
}

/** A piece of a log line: plain words, or a card's name, which the log draws as a button that opens the card. */
export type LogPart = string | { card: CardId; name: string };
/** A log line in parts (#775): `text` is the whole line, as logLine reads it; `parts` read the same, in order. */
export type LogEntry = {
  text: string;
  parts: readonly LogPart[];
  /** The side the event names (#892): the log groups a move's lines by it (gameLog.tsx). Left out when it names none. */
  side?: Side;
  /** The countries the event touched, which tapping the line outlines on the map (#892). Left out when it has none. */
  countries?: readonly CountryId[];
  /** The card a card's play put in play, by its name (#891): the log starts a new group there, headed by it. Left out
   *  for every other event. */
  played?: string;
  /** The name of an era's event as it starts (#1106): the log starts a group headed by it, which is neither side's. */
  heading?: string;
};
/** A line of the game log: plain words naming no card, or an entry whose card names open the card. */
export type LogLine = string | LogEntry;

/** The words of a log line. */
export const lineText = (line: LogLine): string => (typeof line === "string" ? line : line.text);

// Private-use characters around a card's id while a line is split: no card name or log text uses them.
const CARD_START = "";
const CARD_END = "";

/**
 * logLine's line in parts, naming exactly the cards its text names (#775): the same presenter runs with a card namer
 * that marks each card, and the marks split it. A hidden draw's line names no card, so it has none.
 * Decision (architect) on #775.
 */
export function logEntry(event: GameEvent, names: GameNames): LogEntry {
  const marked = logLine(event, { ...names, card: (card) => CARD_START + card + CARD_END });
  const [head = "", ...rest] = marked.split(CARD_START);
  const parts: LogPart[] = head === "" ? [] : [head];
  for (const piece of rest) {
    const end = piece.indexOf(CARD_END);
    const card = piece.slice(0, end);
    parts.push({ card, name: names.card(card) });
    if (end < piece.length - 1) parts.push(piece.slice(end + 1));
  }
  const countries = touchedCountries([event]);
  const by = actedBy(event);
  return {
    text: logLine(event, names),
    parts,
    ...(by === undefined ? {} : { side: by }),
    ...(countries.length > 0 ? { countries } : {}),
    ...(event.kind === "cardPlayed" ? { played: names.card(event.card) } : {}),
    ...(event.kind === "eraEventStarted" ? { heading: names.card(event.event) } : {}),
  };
}

/**
 * The countries a frame's events touched, each once, in the order first touched: what the drawn map highlights
 * while that frame is on screen (L2, #465).
 */
export function touchedCountries(events: readonly GameEvent[]): CountryId[] {
  const touched = new Set<CountryId>();
  for (const event of events) {
    const countries = eventPresentation[event.kind].countries as ((e: GameEvent) => CountryId[]) | undefined;
    for (const country of countries?.(event) ?? []) touched.add(country);
  }
  return [...touched];
}
