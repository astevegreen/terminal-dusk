// What the recap told of the rival's moves in a whole game, counted against the game's own events (not a test file). A
// screen is driven as the app drives it, and the recap is read wherever it stands still, as a player could.
import type { GameEvent, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { firstDeckCardName } from "@terminal-dusk/host/first-deck";
import { eraText, mapNames, SIDE_NAME } from "../../../displayText.ts";
import type { GameNames } from "../../../displayText.ts";
import { logLine } from "../../../eventPresentation.ts";
import { actedBy, madeByCard } from "../moveActor.ts";
import { causeIn } from "../moveCause.ts";
import { recapLines } from "../moveNotes.ts";
import { advance, playing, receive, replayMove, skip, start, walkClosed } from "../moveQueue.ts";
import type { MoveOptions, MoveState } from "../moveQueue.ts";
import { polled } from "./recapGames.ts";

/**
 * How the frames reach the screen: one at a time at Instant (also what reduced motion does); every frame up to the
 * player's next decision before the first one has played, at a playing speed, watched or skipped; the same at Instant;
 * or as an online game's polls bring them, several steps in a frame.
 */
export type Screening = "each" | "watched" | "skipped" | "atOnce" | "polled";

const options = (how: Screening): MoveOptions => ({
  pace: "live",
  walks: how === "watched",
  instant: how === "each" || how === "atOnce" || how === "polled",
});

/** The screen once everything waiting has played. */
function settled(state: MoveState, how: Screening): MoveState {
  let next = state;
  const opts = options(how);
  for (;;) {
    if (next.walk) next = walkClosed(next, opts);
    else if (!playing(next)) return next;
    else next = how === "watched" ? advance(next, opts) : skip(next, opts);
  }
}

/** The recaps a screen stood still on, one for each telling: the last and fullest lines of each. */
export function recapsOn(frames: readonly Frame[], how: Screening): string[][] {
  const taken = how === "polled" ? polled(frames, 3) : frames;
  const told = new Map<number, string[]>();
  let state = start(taken[0]!);
  for (const [at, frame] of taken.entries()) {
    if (at === 0) continue;
    state = receive(state, frame, options(how));
    const stands = how === "each" || how === "polled" || frame.decision !== null || at === taken.length - 1;
    if (!stands) continue;
    state = settled(state, how);
    const lines = recapLines(state, firstDeckCardName);
    if (lines !== null) told.set(state.telling, lines);
  }
  return [...told.values()];
}

/** Where "Show again" told other lines than the recap it was tapped on, on a screen that opened on `frames[0]`. */
export function changedShownAgain(frames: readonly Frame[]): string[] {
  const changed: string[] = [];
  let state = start(frames[0]!);
  for (const [at, frame] of frames.entries()) {
    if (at === 0) continue;
    state = receive(state, frame, options("watched"));
    if (frame.decision === null && at !== frames.length - 1) continue;
    state = settled(state, "watched");
    const lines = recapLines(state, firstDeckCardName);
    if (lines === null) continue;
    state = settled(replayMove(state, options("watched")), "watched");
    const again = recapLines(state, firstDeckCardName);
    if (again?.join(" ") !== lines.join(" "))
      changed.push(`step ${frame.seq}: ${lines.join(" ")} became ${again?.join(" ") ?? "nothing"}`);
  }
  return changed;
}

/** Countries and how much each got. */
type Sums = Map<string, number>;
const add = (sums: Sums, key: string, amount = 1): Sums => sums.set(key, (sums.get(key) ?? 0) + amount);

/** "…: Poland +1, Ukraine +2." at the end of a recap's line that names what was placed. */
const PLACED = /: ((?:[^:+]+ \+\d+)(?:, [^:+]+ \+\d+)*)\.$/;

const placedIn = (line: string): [string, number][] => {
  if (/^(Intervened|Realigned) /.test(line)) return [];
  const found = PLACED.exec(line);
  if (found === null) return [];
  return found[1]!.split(", ").map((part) => {
    const at = part.lastIndexOf(" +");
    return [part.slice(0, at), Number(part.slice(at + 2))];
  });
};

/** What must be told (`must`), and all the rival did, which bounds what may be (`may`): the same keys in both. */
export type Tally = { must: Sums; may: Sums };

const LINE_KINDS: ReadonlySet<GameEvent["kind"]> = new Set(["cardsDiscarded", "techRaceAttempted"]);

/** The keys one of the rival's events is counted under; `through` a card the player played it is no move of the rival's
 *  (owner, 24 Dec 2026), unless the event names it as who played that card. */
function keysOf(event: GameEvent, names: GameNames, through: boolean): [key: string, needed: boolean][] {
  if (event.kind === "influencePlaced") return [[`placed in ${names.country(event.country)}`, !through]];
  if (event.kind === "cardPlayed") return [[`played ${names.card(event.card)}`, true]];
  if (event.kind === "playPassed") return [["passed", true]];
  if (event.kind === "intervened" || event.kind === "realigned") return [["intervened or realigned", !through]];
  if (madeByCard(event)) return [[logLine(event, names), true]];
  return LINE_KINDS.has(event.kind) ? [[logLine(event, names), !through]] : [];
}

const namesIn = ({ view }: Frame): GameNames => ({ ...mapNames(view.public), card: firstDeckCardName, era: eraText });

/** What of the rival's the recaps have to tell of the game `frames` shows, after the frame a screen opened on. */
export function owed(frames: readonly Frame[], rival: Side): Tally {
  const must: Sums = new Map();
  const may: Sums = new Map();
  for (const [at, frame] of frames.entries()) {
    if (at === 0) continue;
    const through = causeIn(frames[at - 1]!)?.kind === "ownCard";
    for (const event of frame.events.filter((e) => actedBy(e) === rival))
      for (const [key, needed] of keysOf(event, namesIn(frame), through)) {
        add(may, key);
        if (needed) add(must, key);
      }
  }
  return { must, may };
}

/** The card `event` places the rival's influence for: the one running before its frame, or else the rival's card played
 *  last; null when `event` is no placement of the rival's. */
function cardOfPlacement(event: GameEvent, rival: Side, running: string | null, played: string | null): string | null {
  return event.kind === "influencePlaced" && event.side === rival ? (running ?? played) : null;
}

/** How much each card placed for the rival in each country, as a recap's first line would name the card: the reaction,
 *  lead card or card of the player's running in the frame before, or else the rival's card played last. */
function placedBy(frames: readonly Frame[], rival: Side): Sums {
  const placed: Sums = new Map();
  let played: string | null = null;
  let running: string | null = null;
  for (const frame of frames) {
    const names = namesIn(frame);
    for (const event of frame.events) {
      if (event.kind === "cardPlayed") played = event.side === rival ? event.card : null;
      const card = cardOfPlacement(event, rival, running, played);
      if (card !== null && event.kind === "influencePlaced")
        add(placed, `${names.card(card)}: ${names.country(event.country)}`);
    }
    running = causeIn(frame)?.card ?? null;
  }
  return placed;
}

/** The cards that a recap's first line credits with the influence it lists; none for a line that names no card. */
function creditedIn(line: string, name: string): string[] {
  const card =
    new RegExp(String.raw`^${name} played (.+?) for (?:its event|\d+ points?):`).exec(line) ??
    new RegExp(`^${name}'s lead card, (.+?):`).exec(line) ??
    /^(.+?)'s? (?:reaction|event):/.exec(line);
  if (card !== null) return [card[1]!];
  return /^Reactions \((.+?)\):/.exec(line)?.[1]!.split(", ") ?? [];
}

/** The lines of `recaps` that list more influence in a country than the cards they name placed there. */
export function miscredited(recaps: readonly (readonly string[])[], frames: readonly Frame[], rival: Side): string[] {
  const placed = placedBy(frames, rival);
  return recaps.flat().flatMap((line) => {
    const cards = creditedIn(line, SIDE_NAME[rival]);
    if (cards.length === 0) return [];
    const most = (country: string): number =>
      [...new Set(cards)].reduce((sum, card) => sum + (placed.get(`${card}: ${country}`) ?? 0), 0);
    return placedIn(line).some(([country, amount]) => amount > most(country)) ? [line] : [];
  });
}

/** What `recaps` told, under the keys of `owed`. */
export function toldBy(recaps: readonly (readonly string[])[], rival: Side, keys: ReadonlySet<string>): Sums {
  const told: Sums = new Map();
  const name = SIDE_NAME[rival];
  for (const line of recaps.flat()) {
    for (const [country, amount] of placedIn(line)) add(told, `placed in ${country}`, amount);
    const played = new RegExp(String.raw`^${name} played (.+?) for (?:its|\d)`).exec(line);
    if (played !== null) add(told, `played ${played[1]!}`);
    if (/^(Intervened|Realigned) /.test(line)) add(told, "intervened or realigned");
    if (line === `${name} passed.`) add(told, "passed");
    if (keys.has(line)) add(told, line);
  }
  return told;
}

/** Each thing told fewer times than it must be, or more often than it happened. */
export function miscounted({ must, may }: Tally, told: Sums): string[] {
  const keys = new Set([...may.keys(), ...told.keys()]);
  return [...keys].flatMap((key) => {
    const n = told.get(key) ?? 0;
    const [least, most] = [must.get(key) ?? 0, may.get(key) ?? 0];
    return n >= least && n <= most ? [] : [`${key}: told ${n}, owed ${least} to ${most}`];
  });
}
