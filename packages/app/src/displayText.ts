// The words the game screens share: side names and who each side is, era names, why a game ended, and what the log calls cards and
// eras. Display data only; era names come from the first deck through the host (the app may not import content).
import type {
  CardId,
  CountryId,
  EraId,
  GameStatus,
  PointsPart,
  PublicState,
  RegionId,
  Side,
  Viewer,
} from "@terminal-dusk/engine";
import { isVoided, RULES_CHANGED_REASON, VOID_REASON } from "@terminal-dusk/host";
import { credibilityRequired } from "@terminal-dusk/host/first-deck";
import { firstDeckEraName, firstDeckEraTitle } from "@terminal-dusk/host/home";
import { countryNames } from "./countryChoices.ts";
import { SIDE_NAME } from "./sideName.ts";

/** A card's shown name. */
export type Label = (card: CardId) => string;

/** What a log line calls a card and an era. */
export type GameNames = {
  card: Label;
  era: (era: EraId) => string;
  region: (region: RegionId) => string;
  /** A country's shown name from the frame's map (countryChoices.ts), so a log line never shows its id (L7, #487). */
  country: (country: CountryId) => string;
  /** Who reads the log, when it is one player's: a line may then speak to them ("SAE has seen your hand", #886). */
  viewer?: Viewer;
};

/** A region's shown name from the frame's map; an id the map lacks (or a game with no map) shows as it is. */
export const regionNamer =
  (pub: PublicState): GameNames["region"] =>
  (id) =>
    pub.map?.regions.find((r) => r.id === id)?.name ?? id;

/** The names a log line takes from the frame's own map: its regions' and its countries' (L7, #487). */
export type MapNames = Pick<GameNames, "region" | "country">;
export const mapNames = (pub: PublicState): MapNames => ({ region: regionNamer(pub), country: countryNames(pub.map) });

/** The score track's value in words: "LIO 3", "SAE 2" or "even". Negative leans LIO. */
export function scoreText(score: number): string {
  if (score === 0) return "even";
  return `${score < 0 ? "LIO" : "SAE"} ${Math.abs(score)}`;
}

/** Escalation's level names (docs/design/map-and-points.md), by level 0 to 6. */
export const ESCALATION_NAME: readonly string[] = [
  "Durable Peace",
  "Stable Peace",
  "Unstable Peace",
  "Confrontation",
  "Show of Force",
  "Brink",
  "Crisis",
];

/** A card's rules text, shown under its name in the hand; undefined when the game has none for it. */
export type CardRules = (card: CardId) => string | undefined;

/** A card's short player text (#917), shown on its face in place of the rules text (#918); undefined when none. */
export type CardPlayerText = (card: CardId) => string | undefined;

/** A card's points value, shown on it in the hand strip; undefined when the game has none for it. */
export type CardPoints = (card: CardId) => number | undefined;

export { pointsOf } from "./pointsOf.ts";

/** Why a card in the hand gives other points than printed, e.g. "2, +1 Unified command"; undefined when it doesn't. */
export type PointsWhy = (card: CardId) => string | undefined;

/**
 * What changed a card's `printed` points, in the engine's order (#914): "2, +1 Unified command", "2, -1 Desert Storm
 * Coalition", "1, -2 Some card, not below 0". A modifier is named by its card's `label`. Display words only: the
 * parts and their sum come from the engine through the host (handPointsIn).
 */
export function pointsReason(printed: number, parts: readonly PointsPart[], label: Label): string {
  const words = parts.map((part) => {
    if (part.kind === "floor") return "not below 0";
    const signed = part.add > 0 ? `+${part.add}` : `${part.add}`;
    return `${signed} ${part.kind === "unifiedCommand" ? "Unified command" : label(part.card)}`;
  });
  return [String(printed), ...words].join(", ");
}

export { SIDE_NAME };

/** The real names a home box shows: where each side stands on the map (#880). */
export const SIDE_HOME_NAME: Record<Side, string> = { lio: "United States", sae: "Russia · China" };

/** Each side spelled out and who it is, in the words of docs/design/sides.md. */
const SIDE_SPELLED: Record<Side, string> = {
  lio: "Liberal International Order",
  sae: "Strategic Authoritarian Entente",
};
export const SIDE_WHO: Record<Side, string> = {
  lio: "The US-led bloc of real states.",
  sae: "Russia and China as one unified side.",
};

/** "LIO (Liberal International Order)". */
export const sideFullName = (side: Side): string => `${SIDE_NAME[side]} (${SIDE_SPELLED[side]})`;

/** An era's shown name, such as "The Shock (Era 2, 2001–2008)"; an id with no name shows as it is. */
export const eraText = (era: EraId): string => firstDeckEraName(era);

/**
 * An era as the status strip shows it (#770): long, "Era 2: The Shock", and short, "Era 2". A title with no era
 * number, such as the future cards', is shown as it is.
 */
export function eraClock(era: EraId): { long: string; short: string } {
  const title = firstDeckEraTitle(era);
  const [, name, number] = /^(.+) \((Era \d+)\)$/.exec(title) ?? [];
  return name === undefined || number === undefined
    ? { long: title, short: title }
    : { long: `${number}: ${name}`, short: number };
}

/** The score as the status strip labels it (#770): "LIO +2", "SAE +3" or "Even". Negative leans LIO. */
export function scoreShort(score: number): string {
  if (score === 0) return "Even";
  return `${score < 0 ? "LIO" : "SAE"} +${Math.abs(score)}`;
}

/** All the plays of a turn: the frame's `playsMade` counts both sides' together, and each makes `playsPerTurn` (#410). */
export const playsInTurn = ({ playsPerTurn }: { playsPerTurn: number }): number => 2 * playsPerTurn;

/** "Plays this turn: 2 of 2". */
export const playsText = (pub: { playsMade: number; playsPerTurn: number }): string =>
  `Plays this turn: ${pub.playsMade} of ${playsInTurn(pub)}`;

/**
 * This turn's intervention spend against the Credibility target (#1085), as the strip shows it: long, "Credibility 0
 * of 2", and short, "Cred 0/2". A spectator sees both sides' counts. Null when the map has no Credibility, or while
 * the opening runs (no turn yet). Points past the target add nothing, so the count stops at it: never "5 of 2".
 */
export function credibilityClock(pub: PublicState, viewer: Viewer): { long: string; short: string } | null {
  const credibility = pub.map?.credibility;
  const count = pub.credibility;
  if (credibility === undefined || count === undefined || pub.escalation === undefined) return null;
  if (pub.opening !== undefined) return null;
  // The requirement is read at the turn's highest Escalation, so a crisis that drops it mid-turn changes nothing (#1152).
  const required = credibilityRequired(credibility, Math.max(pub.credibilityTurn?.highest ?? 0, pub.escalation));
  // Only a side the game played for is known to owe nothing now: "no target all turn" is final at the turn's end.
  const excused = pub.credibilityTurn?.excused ?? [];
  const owes = (side: "lio" | "sae"): boolean => required > 0 && !excused.includes(side);
  const sides = viewer === "lio" || viewer === "sae" ? [viewer] : (["lio", "sae"] as const);
  if (!sides.some(owes)) return { long: "Credibility: nothing owed", short: "Cred: none owed" };
  const counted = (side: "lio" | "sae"): number => Math.min(count[side], required);
  if (viewer === "lio" || viewer === "sae") {
    return { long: `Credibility ${counted(viewer)} of ${required}`, short: `Cred ${counted(viewer)}/${required}` };
  }
  const shown = (side: "lio" | "sae"): string => (owes(side) ? String(counted(side)) : "excused");
  return {
    long: `Credibility LIO ${shown("lio")}, SAE ${shown("sae")} of ${required}`,
    short: `Cred ${shown("lio")}, ${shown("sae")}/${required}`,
  };
}

/** Why a game ended, in words, for each reason the engine gives (apply.ts, turn.ts). */
const REASON_TEXT: Record<string, string> = {
  turnLimitReached: "the last turn ended",
  trackEnd: "the score track reached its end",
  resigned: "the other side resigned",
  timeout: "time ran out",
  [VOID_REASON]: "a player's account was deleted",
  [RULES_CHANGED_REASON]: "the rules changed, so this game could not go on",
};

/**
 * Why a voided game ended, for whoever reads it (the owner's decision, 9 Dec 2026). Only the opponent of the player who
 * deleted their account still has the game, so a player hears it about their opponent; a watcher, about a player. A
 * rules change (#1106) reads the same to all.
 */
export const voidedText = (status: Extract<GameStatus, { kind: "over" }>, viewer?: Viewer): string =>
  status.reason === VOID_REASON && (viewer === "lio" || viewer === "sae")
    ? "your opponent's account was deleted"
    : reasonText(status.reason);

/** A track end that a crisis's point loss caused (#1092), naming the side that caused the crisis. */
export const crisisReasonText = (causer: Side): string =>
  `a crisis ${SIDE_NAME[causer]} caused pushed the score track to its end`;

/** A game-over reason in words; a reason with no words shows as it is. */
export const reasonText = (reason: string): string =>
  Object.hasOwn(REASON_TEXT, reason) ? (REASON_TEXT[reason] ?? reason) : reason;

/**
 * Why a finished game ended, in words: a track end caused by a crisis says so (#1092), and the player who resigned
 * reads "you resigned" (the winner reads "the other side resigned").
 */
export const statusReasonText = (status: Extract<GameStatus, { kind: "over" }>, viewer?: Viewer): string => {
  if (status.reason === "resigned" && status.winner !== null && (viewer === "lio" || viewer === "sae")) {
    return viewer === status.winner ? reasonText(status.reason) : "you resigned";
  }
  if (status.reason === "trackEnd" && status.crisis !== undefined) return crisisReasonText(status.crisis);
  return reasonText(status.reason);
};

/**
 * "Game over: LIO, the other side resigned", or "Game over: no winner, …"; for a voided game, "Game voided: your
 * opponent's account was deleted" to a player, or "… a player's account was deleted" to a watcher; or "Game voided: the
 * rules changed, so this game could not go on".
 */
export const gameOverText = (status: Extract<GameStatus, { kind: "over" }>, viewer?: Viewer): string => {
  if (isVoided(status)) return `Game voided: ${voidedText(status, viewer)}`;
  return `Game over: ${status.winner === null ? "no winner" : SIDE_NAME[status.winner]}, ${statusReasonText(status, viewer)}`;
};

/** A lasting marker's shown name: its label with a capital first letter, as "Lasting: <Name>" on its card (#919, #920). */
export const markerName = (label: string): string => label.charAt(0).toUpperCase() + label.slice(1);
