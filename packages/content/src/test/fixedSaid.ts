// Test helper: reads the fixed changes of influence a card's player text says (#1106), in the forms of the Era 1 cards
// the owner approved on 24 Dec 2026: "LIO adds 2 influence in Ukraine and 1 in Kazakhstan", "1 each in Estonia and
// Georgia", "adds 3 there", "adds 1 more", "loses 2 influence in Serbia (or all it has)", and one change for both
// sides. Two forms are North Korean Nuclear Test's and Russia-Georgia War's (24 Dec 2026): "LIO adds 1 in each", for
// the two countries last named, and "in Georgia, and SAE adds 2", for the country just named. A change it can't read
// whole and for certain is `unread`, so the check that uses it fails rather than guesses.
import { SUBJECTS, whoIs, wordsBefore } from "./branches.ts";
import type { Said } from "./branches.ts";
import { COUNTRY_NAMES, REGION_NAMES } from "./spendWords.ts";

/** A pattern for any of `names`, which hold no character a pattern reads otherwise. */
const anyOf = (names: readonly string[]): string => {
  const longestFirst = [...names].sort((a, b) => b.length - a.length);
  return `(?:${longestFirst.join("|")})`;
};
const COUNTRY = anyOf(COUNTRY_NAMES);
const COUNTRIES = new RegExp(COUNTRY, "g");
const PLACE = anyOf([...COUNTRY_NAMES, ...REGION_NAMES]);
const PLACES = new RegExp(String.raw`\b${PLACE}\b`, "g");
/** Ends just before a place that is not the first of a list. */
const IN_A_LIST = new RegExp(`${COUNTRY}(?:,|,? and|,? or) $`);

/** Who changes something, not one of two ("LIO or SAE adds"), and the verb. */
const CHANGES = new RegExp(String.raw`(?<!\b(?:LIO|SAE),? (?:or|and|then) )\b(${SUBJECTS}) (adds|gains|loses) `, "g");
/** An amount and where: "2 influence in Poland", "1 each in Estonia and Georgia", "3 there", "1 more". */
const AMOUNT = new RegExp(
  String.raw`(?<amount>\d+)(?<more> more)?(?: influence)?(?<each> each)?` +
    `(?: in (?<listed>${COUNTRY}(?:, ${COUNTRY})*(?: and ${COUNTRY})?)|(?<there> there)|(?<pair> in each))?` +
    String.raw`(?<all> \(or all it has\))?(?=[.;,)]| and |$)`,
  "y",
);
const NEXT = /,? and |, /y;
/** What can't follow the last amount read: a further amount or place, which would then go unread. */
const GOES_ON = new RegExp(String.raw`,? (?:and |or )?(?:\d|(?:in|to|there)\b|${PLACE})`, "y");

/** What stands before an amount that names no place: one country, then the other change's subject and verb. */
const JUST_NAMED = new RegExp(`in (${COUNTRY}), and (?:LIO|SAE) adds $`);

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

/** The two countries "in each" means: those of the last sentence that names any, unless it names another number. */
function lastPair(before: string): string[] {
  const named = before.split(/(?<=\.) /).map((sentence) => [...sentence.matchAll(COUNTRIES)].map((match) => match[0]));
  const last = [...new Set(named.filter((countries) => countries.length > 0).at(-1))];
  return last.length === 2 ? last : [];
}

/** The countries one amount is for, or none when its words don't say them for certain. */
function countriesOf(groups: Record<string, string | undefined>, before: string, ends: boolean): string[] {
  const { listed, each, there, more, pair } = groups;
  if (listed !== undefined) {
    const countries = [...listed.matchAll(COUNTRIES)].map((country) => country[0]);
    // "1 in Estonia and Georgia" could be 1 in all.
    return countries.length > 1 === (each !== undefined) ? countries : [];
  }
  if (each !== undefined) return [];
  if (pair !== undefined) return lastPair(before);
  if (there === undefined && more === undefined) {
    const named = ends ? JUST_NAMED.exec(before) : null;
    return named === null ? [] : [named[1]!];
  }
  const country = lastNamed(before);
  return country === null ? [] : [country];
}

/** A change of `amount` in `country`, below 0 for influence lost, as the text and the effect are compared. */
export const changeOf = (country: string, amount: number): string => `${amount} in ${country}`;

/** The changes said from `start` on, "2 influence in Ukraine and 1 in Kazakhstan", and where they end; null when unread. */
function amountsAt(text: string, start: number, loses: boolean): { whats: string[]; end: number } | null {
  const whats: string[] = [];
  let end = start;
  let part = matchAt(AMOUNT, text, start);
  while (part !== null) {
    const groups: Record<string, string | undefined> = part.groups!;
    end = part.index + part[0].length;
    const countries = countriesOf(groups, text.slice(0, part.index), text.startsWith(".", end));
    // The word "influence" may be left out only once a change has said it ("for placing influence" is another step's),
    // and only a loss can be all a side has.
    const clear = /(?<!placing )influence/.test(text.slice(0, end)) && (groups["all"] === undefined || loses);
    if (countries.length === 0 || !clear) return null;
    const amount = Number(groups["amount"]);
    whats.push(...countries.map((country) => changeOf(country, loses ? -amount : amount)));
    const joined = matchAt(NEXT, text, end);
    part = joined === null ? null : matchAt(AMOUNT, text, end + joined[0].length);
  }
  return whats.length === 0 || matchAt(GOES_ON, text, end) !== null ? null : { whats, end };
}

/** What a change the reader could not read leaves: its verb, a number of influence, or influence in a place. */
const LEFT = new RegExp(
  String.raw`\b(?:adds?|gains?|loses?)\b|\b\d+ (?:more )?(?:influence\b|there\b|each in\b|in ${PLACE})` +
    String.raw`|(?<!placing )\binfluence (?:there\b|in ${PLACE})`,
);

/** The changes `text` says, in its order, and whether it says one that can't be read. */
export function changesSaid(text: string): { said: Said[]; unread: boolean } {
  const said: Said[] = [];
  let rest = "";
  let read = 0;
  for (const head of text.matchAll(CHANGES)) {
    const who = whoIs(head[1]!, text.slice(0, head.index));
    const amounts = amountsAt(text, head.index + head[0].length, head[2] === "loses");
    if (who === null || amounts === null) continue;
    said.push(...amounts.whats.map((what) => ({ who, what, ...wordsBefore(text, head.index) })));
    rest += text.slice(read, head.index);
    read = amounts.end;
  }
  return { said, unread: LEFT.test(rest + text.slice(read)) };
}
