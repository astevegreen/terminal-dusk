// Test helper: where in a card's effect a step stands, and whether a player text that names a side or a role ("each
// side", "that side", "the side that plays this") means that step (#1106). A role stands for two steps, one for each
// side, so it is only right when their branches are: "each side" for two that run together, "the side that plays this"
// for one under each side's play, "that side" for one under each side's own answer. A change one answer or one side's
// play brings must be said under it. Not read: a draw's result, a lasting marker and a trigger's timing; whether the text
// says those is for the reviewer of the card.
import type { Side, Step } from "@terminal-dusk/engine";

/** One condition on the way to a step: who played the card, an answer (`side` when both sides answer), or anything else. */
type Turn =
  | { kind: "played"; side: Side }
  | { kind: "answer"; var: string; side?: Side | undefined; yes: boolean }
  | { kind: "other"; when: string };
export type Path = readonly Turn[];
/** A step and the conditions it runs under. */
export type Placed<S> = { step: S; path: Path };

const other = (side: Side): Side => (side === "lio" ? "sae" : "lio");
/** The side a text calls "LIO" or "SAE". */
export const sideNamed = (name: string): Side => (name === "LIO" ? "lio" : "sae");

/** The condition of an `if`'s then, or of its else. */
function turnOf(cond: Extract<Step, { op: "if" }>["cond"], holds: boolean): Turn {
  if (cond.op === "playedBy") return { kind: "played", side: holds ? cond.side : other(cond.side) };
  if (cond.op === "yes") return { kind: "answer", var: cond.var, side: cond.side, yes: holds };
  return { kind: "other", when: `${String(holds)} ${JSON.stringify(cond)}` };
}

/** Every step in `value` (a card's effect) that `wanted` takes, in document order, with its conditions. */
export function placedIn<S extends Step>(
  value: readonly Step[],
  wanted: (step: Step) => step is S,
  path: Path = [],
): Placed<S>[] {
  return value.flatMap((step): Placed<S>[] => {
    if (wanted(step)) return [{ step, path }];
    if (step.op === "if") {
      const then = placedIn(step.then, wanted, [...path, turnOf(step.cond, true)]);
      return [...then, ...placedIn(step.else ?? [], wanted, [...path, turnOf(step.cond, false)])];
    }
    if (step.op !== "trigger" && step.op !== "forEach") return [];
    const when = step.op === "trigger" ? JSON.stringify({ ...step, do: null }) : JSON.stringify(step.over);
    return placedIn(step.do, wanted, [...path, { kind: "other", when }]);
  });
}

/** Whom a text says a change is for: a side by name, or a role that is each side in its own branch. */
export type Who = Side | "each" | "player" | "own" | "refused" | "backer" | "rival";
/** One change a player text says: whose, what (`what` is its kind, amount and place), and under which words. */
export type Said = {
  who: Who;
  what: string;
  /** Whether it stands under "Yes:" or "No:"; undefined before them or after "Either way". */
  yes: boolean | undefined;
  /** The side whose play it is for, as "When LIO plays this:" says; null when it says none. */
  player: Side | null;
};
/** The same change as the effect makes it. */
export type Made = { side: Side; what: string; path: Path };

const playedBy = (path: Path): Side | null => path.find((turn) => turn.kind === "played")?.side ?? null;
const answers = (path: Path) => path.filter((turn) => turn.kind === "answer");

/** Whose answer alone leads to `path`: of two different answers, the one who said yes ("Only one ratifies: ... it"). */
function owner(path: Path): Side | null {
  const given = answers(path).filter((turn) => turn.side !== undefined);
  const sides = new Set(given.map((turn) => turn.side!));
  if (sides.size === 1) return [...sides][0]!;
  const yes = given.filter((turn) => turn.yes);
  return sides.size === 2 && yes.length === 1 ? yes[0]!.side! : null;
}

/** `path` as text, whatever the order of its conditions; `mirrored` with the sides changed round. */
const keyOf = (path: Path, mirrored = false): string =>
  path
    .map((turn) => ("side" in turn && turn.side && mirrored ? { ...turn, side: other(turn.side) } : turn))
    .map((turn) => JSON.stringify(turn))
    .sort((a, b) => a.localeCompare(b))
    .join();

/** Whether the role `who` is `side` at the end of `path`. */
function isRole(who: Exclude<Who, Side | "each">, side: Side, path: Path): boolean {
  if (who === "player") return playedBy(path) === side;
  if (who === "own") return owner(path) === side && answers(path).some((turn) => turn.side === side && turn.yes);
  if (who === "refused") return answers(path).some((turn) => turn.side === side && !turn.yes);
  if (who === "backer") return answers(path).some((turn) => turn.side === side && turn.yes);
  return new Set(answers(path).map((turn) => turn.side)).size === 1 && owner(path) === other(side);
}

/**
 * Whether the words around `said` fit the branch of `made`: "Yes:" or "No:" when the one side that chooses decides it,
 * a role when each side's own answer does, and who plays the card when that does.
 */
function fits(said: Said, { path }: Made): boolean {
  const single = answers(path).find((turn) => turn.side === undefined);
  if (single?.yes !== said.yes) return false;
  const byName = said.who === "lio" || said.who === "sae";
  if (byName && answers(path).some((turn) => turn.side !== undefined)) return false;
  return said.who === "player" ? said.player === null : playedBy(path) === said.player;
}

/** The changes of `made` that `said` says: one for a named side, one for each side for a role; none when it is wrong. */
function meant(said: Said, made: readonly Made[]): readonly Made[] {
  const fitting = made.filter((m) => m.what === said.what && fits(said, m));
  const { who } = said;
  if (who === "lio" || who === "sae") return fitting.filter((m) => m.side === who).slice(0, 1);
  const role = (m: Made): boolean => who === "each" || isRole(who, m.side, m.path);
  for (const lio of fitting.filter((m) => m.side === "lio" && role(m))) {
    const sae = fitting.find((m) => m.side === "sae" && role(m) && keyOf(m.path) === keyOf(lio.path, who !== "each"));
    if (sae !== undefined) return [lio, sae];
  }
  return [];
}

/**
 * What is wrong with a player text that says `said` of a card that makes `made`: "missing" for each change it leaves out,
 * and "false" once when it says one the card doesn't make, or when it could not be read whole (`unread`).
 */
export function wrongClaims(said: readonly Said[], made: readonly Made[], unread: boolean): string[] {
  let left = [...made];
  let wrong = unread;
  for (const claim of said) {
    const taken = meant(claim, left);
    if (taken.length === 0) wrong = true;
    left = left.filter((m) => !taken.includes(m));
  }
  return [...left.map(() => "missing"), ...(wrong ? ["false"] : [])];
}

/** The words `text` puts what stands at `index` under: an answer, and a play by one side in the same sentence. */
export function wordsBefore(text: string, index: number): Pick<Said, "yes" | "player"> {
  const before = text.slice(0, index);
  const label = [...before.matchAll(/\b(Yes|No): |\bEither way\b/g)].at(-1)?.[1];
  const sentence = before.slice(before.lastIndexOf(". ") + 1);
  const player = /\b[Ww]hen (LIO|SAE) plays this: /.exec(sentence)?.[1];
  return {
    yes: label === undefined ? undefined : label === "Yes",
    player: player === undefined ? null : sideNamed(player),
  };
}

const NAMED = "LIO|SAE|[Ee]ach side|[Tt]hat side|[Ii]ts rival|[Tt]he other(?: side)?|[Aa] backer";
/** The words for whoever a sentence speaks of, as a pattern's source. */
export const SUBJECTS = `${NAMED}|[Tt]he side that [a-z ]+?|[Ii]t`;
const ANTECEDENT = new RegExp(
  String.raw`\b(?:${NAMED}|[Tt]he side that (?:plays this|[a-z]+)|[Oo]nly one [a-z]+)\b`,
  "g",
);

/**
 * Who `subject` is, `before` being the text before it, or null when that isn't clear. "It" is the last its sentence
 * named, and "that side" the one that said yes, but after "Refuse:" or "Hold back:" the one that said no.
 */
export function whoIs(subject: string, before: string): Who | null {
  let who = subject.toLowerCase();
  const sentence = before.slice(before.lastIndexOf(". ") + 1);
  if (who === "it") {
    who = [...sentence.matchAll(ANTECEDENT)].at(-1)?.[0].toLowerCase() ?? "";
  }
  if (who === "lio" || who === "sae") return who;
  if (who === "each side") return "each";
  if (who === "the side that plays this") return "player";
  if (who === "a backer") return "backer";
  if (who === "its rival" || who.startsWith("the other")) return "rival";
  if (/^(?:the side that|only one) refuse/.test(who)) return "refused";
  if (who === "that side" && /\b(?:Refuse|Hold back): /.test(sentence)) return "refused";
  return who === "that side" || who.startsWith("the side that") || who.startsWith("only one") ? "own" : null;
}
