// Test helper: reads the fixed changes of influence a card's player text says (#1106), in the forms of the Era 1 cards
// the owner approved on 24 Dec 2026: "LIO adds 2 influence in Ukraine and 1 in Kazakhstan", "1 each in Estonia and
// Georgia", "adds 3 there", "adds 1 more", "loses 2 influence in Serbia (or all it has)", and one change for both
// sides. A change it can't read for certain stays in `rest`, so the check that uses it fails rather than guesses.
import type { Side } from "@terminal-dusk/engine";
import { COUNTRY_NAMES, REGION_NAMES } from "./spendWords.ts";

/** One side's change in one country, by the country's name; `change` is below 0 for influence lost. */
export type SaidChange = { side: Side; country: string; change: number };
/** Which roles stand for both sides: any on a card that asks both, "the side that plays this" on one that asks who did. */
export type Roles = { asksBoth: boolean; byPlayer: boolean };

const BOTH: readonly Side[] = ["lio", "sae"];
const PLAYER = "the side that plays this";

/** A pattern for any of `names`, which hold no character a pattern reads otherwise. */
const anyOf = (names: readonly string[]): string => {
  const longestFirst = [...names].sort((a, b) => b.length - a.length);
  return `(?:${longestFirst.join("|")})`;
};
const COUNTRY = anyOf(COUNTRY_NAMES);
const COUNTRIES = new RegExp(COUNTRY, "g");
const PLACES = new RegExp(String.raw`\b${anyOf([...COUNTRY_NAMES, ...REGION_NAMES])}\b`, "g");
/** Ends just before a place that is not the first of a list. */
const IN_A_LIST = new RegExp(String.raw`${COUNTRY}(?:,|,? and|,? or) $`);

const NAMED = "LIO|SAE|[Ee]ach side|[Tt]hat side|[Ii]ts rival|[Tt]he other(?: side)?|[Aa] backer";
const SIDES_NAMED = new RegExp(String.raw`\b(?:${NAMED}|[Tt]he side that (?:plays this|[a-z]+))\b`, "g");
const SUBJECT = new RegExp(String.raw`\b(${NAMED}|[Tt]he side that [a-z ]+?|[Ii]t) (adds|gains|loses) `, "g");
/** An amount and where: "2 influence in Poland", "1 each in Estonia and Georgia", "3 there", "1 more". */
const AMOUNT = new RegExp(
  String.raw`(?<amount>\d+)(?<more> more)?(?: influence)?(?<each> each)?` +
    String.raw`(?: in (?<listed>${COUNTRY}(?:, ${COUNTRY})*(?: and ${COUNTRY})?)|(?<there> there))?` +
    String.raw`(?<all> \(or all it has\))?(?=[.;,)]| and |$)`,
  "y",
);
const NEXT = /,? and |, /y;

/** `pattern`, a sticky one, matched exactly at `at`. */
function matchAt(pattern: RegExp, text: string, at: number): RegExpExecArray | null {
  pattern.lastIndex = at;
  return pattern.exec(text);
}

/** The one country "there" or a bare "1 more" means: the last place named, unless that is a region or one of a list. */
function lastNamed(before: string): string | null {
  const last = [...before.matchAll(PLACES)].at(-1);
  if (last === undefined || !COUNTRY_NAMES.includes(last[0])) return null;
  return IN_A_LIST.test(before.slice(0, last.index)) ? null : last[0];
}

/** The sides `subject` names, or none when the text can't mean one there. "It" is the last side its sentence named. */
function sidesOf(subject: string, before: string, { asksBoth, byPlayer }: Roles): readonly Side[] {
  let who = subject.toLowerCase();
  if (who === "it") {
    const sentence = before.slice(before.lastIndexOf(". ") + 1);
    who = [...sentence.matchAll(SIDES_NAMED)].at(-1)?.[0].toLowerCase() ?? "";
  }
  if (who === "lio" || who === "sae") return [who];
  if (who === "each side") return BOTH;
  if (who === PLAYER) return byPlayer ? BOTH : [];
  return asksBoth && who !== "" ? BOTH : [];
}

/** The countries one amount is for, or none when its words don't say them for certain. */
function countriesOf({ listed, each, there, more }: Record<string, string | undefined>, before: string): string[] {
  if (listed !== undefined) {
    const countries = listed.match(COUNTRIES)!;
    // "1 in Estonia and Georgia" could be 1 in all.
    return countries.length > 1 === (each !== undefined) ? countries : [];
  }
  if (each !== undefined || (there === undefined && more === undefined)) return [];
  const country = lastNamed(before);
  return country === null ? [] : [country];
}

/** The amounts said from `start` on, "2 influence in Ukraine and 1 in Kazakhstan", and where they end; null for none. */
function amountsAt(text: string, start: number, loses: boolean): { said: [string, number][]; end: number } | null {
  const said: [string, number][] = [];
  let end = -1;
  let next: number | null = start;
  while (next !== null) {
    const part = matchAt(AMOUNT, text, next);
    if (part === null) break;
    const groups: Record<string, string | undefined> = part.groups!;
    const countries = countriesOf(groups, text.slice(0, next));
    const stop = next + part[0].length;
    // The word "influence" may be left out only once the text has said it, and only a loss can be all a side has.
    const clear = text.slice(0, stop).includes("influence") && (groups["all"] === undefined || loses);
    if (countries.length === 0 || !clear) break;
    for (const country of countries) said.push([country, loses ? -Number(part[1]) : Number(part[1])]);
    end = stop;
    const joined = matchAt(NEXT, text, end);
    next = joined === null ? null : end + joined[0].length;
  }
  return end < 0 ? null : { said, end };
}

/** The changes `text` says, in its order, and the text without them. */
export function changesSaid(text: string, roles: Roles): { said: SaidChange[]; rest: string } {
  const said: SaidChange[] = [];
  let rest = "";
  let read = 0;
  for (const head of text.matchAll(SUBJECT)) {
    const sides = sidesOf(head[1]!, text.slice(0, head.index), roles);
    const amounts = amountsAt(text, head.index + head[0].length, head[2] === "loses");
    if (sides.length === 0 || amounts === null) continue;
    for (const side of sides) said.push(...amounts.said.map(([country, change]) => ({ side, country, change })));
    rest += text.slice(read, head.index);
    read = amounts.end;
  }
  return { said, rest: rest + text.slice(read) };
}

/** What a change the reader could not read leaves: its verb, or a number of influence or in a country. */
export const UNREAD = new RegExp(
  String.raw`\b(?:adds?|gains?|loses?)\b|\b\d+ (?:more )?(?:influence\b|there\b|each in\b|in ${COUNTRY}\b)`,
);
