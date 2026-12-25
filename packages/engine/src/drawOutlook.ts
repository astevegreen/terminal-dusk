// Whether a card's draw shows its side's best number when it shows a 1 (docs/design/sides.md, "Resilient
// institutions"; #1201). Resilient institutions does not redraw a 1 that is at least as good for its side as any other
// number the draw could show, as it never redraws the crisis draw (owner, plan decision 8: "I approve all
// recommendations"). The answer comes from the steps left after the draw in its own block: only they can read the
// number it binds (stackVars.ts, findBinding). For each number the deck holds, the steps it reaches are collected; a 1
// is best when, against every other number, each step only the other number reaches is bad or neutral for the side,
// and each step only a 1 reaches is good or neutral. Anything it cannot weigh makes the answer no, so the redraw
// happens as before. It only reads: no events, no edits, and never the deck's secret order.
import { testCondition } from "./conditions.ts";
import type { Condition, DeckId, GameState, Side, Step, VarName, VarValue } from "./types.ts";

type Worth = "good" | "bad" | "neutral" | "unknown";
const NUMBER_TESTS: ReadonlySet<Condition["op"]> = new Set(["atLeast", "atMost", "equals"]);

/** True when `x`, a step or any part of one, names `name` as a variable it reads or binds. */
function names(x: unknown, name: VarName): boolean {
  if (Array.isArray(x)) return x.some((item) => names(item, name));
  if (typeof x !== "object" || x === null) return false;
  const record = x as Record<string, unknown>;
  if (record.var === name || record.bind === name) return true;
  return Object.values(record).some((value) => names(value, name));
}

/** The names the steps bind, at any depth: a condition on one of them cannot be decided before the steps run. */
function boundLater(steps: readonly Step[], into: Set<VarName> = new Set()): Set<VarName> {
  for (const step of steps) {
    if ("bind" in step && step.bind !== undefined) into.add(step.bind);
    if (step.op === "if") boundLater([...step.then, ...(step.else ?? [])], into);
    if (step.op === "forEach" || step.op === "trigger") boundLater(step.do, into);
  }
  return into;
}

type Walk = {
  state: GameState;
  bind: VarName;
  lookup: (name: VarName) => VarValue | undefined;
  later: Set<VarName>;
  lasting: boolean;
};

/** Which branches of an `if` a draw of `value` reaches: one, both (not decided yet), or null when it can't tell. */
function branches(walk: Walk, step: Extract<Step, { op: "if" }>, value: number): Step[][] | null {
  const { cond } = step;
  const otherwise = step.else ?? [];
  if ("var" in cond && cond.var === walk.bind) {
    if (!NUMBER_TESTS.has(cond.op)) return null;
    const yes = testCondition(walk.state, cond, () => value, undefined);
    return typeof yes === "boolean" ? [yes ? step.then : otherwise] : null;
  }
  const open = ("var" in cond && walk.later.has(cond.var)) || (cond.op === "has" && walk.lasting);
  if (open) return [step.then, otherwise];
  const yes = testCondition(walk.state, cond, walk.lookup, undefined);
  return typeof yes === "boolean" ? [yes ? step.then : otherwise] : [step.then, otherwise];
}

/** The steps, other than `if`s, that a draw of `value` reaches in `steps`; null when the number is read otherwise. */
function reach(walk: Walk, steps: readonly Step[], value: number, into: Step[] = []): Step[] | null {
  for (const step of steps) {
    if (step.op !== "if") {
      if (names(step, walk.bind)) return null;
      into.push(step);
      continue;
    }
    const picked = branches(walk, step, value);
    if (picked === null) return null;
    for (const branch of picked) if (reach(walk, branch, value, into) === null) return null;
  }
  return into;
}

/** Combines the worth of several steps: all one way (neutral ones aside) is that way, mixed is unknown. */
function together(worths: readonly Worth[]): Worth {
  const [first, ...others] = worths.filter((w) => w !== "neutral");
  if (first === undefined) return "neutral";
  return others.every((w) => w === first) ? first : "unknown";
}

/** What `step` does for `side`: points spent, influence added and a score move are good for their side, influence removed
 *  is bad for its side, and a cheaper or dearer spend goes by its sign. */
function worth(step: Step, side: Side): Worth {
  const forSide = (who: Side, good: boolean): Worth => ((who === side) === good ? "good" : "bad");
  switch (step.op) {
    case "spendPoints":
    case "addInfluence":
      return forSide(step.side, true);
    case "removeInfluence":
      return forSide(step.side, false);
    case "moveScore":
      return forSide(step.towards, true);
    case "modifier": {
      const { side: who, add } = step.mod;
      if (who === "both") return "unknown";
      return add === 0 ? "neutral" : forSide(who, add > 0);
    }
    case "trigger":
      return together(step.do.map((inner) => (inner.op === "if" ? "unknown" : worth(inner, side))));
    case "marker":
      return step.lasting === true ? "unknown" : "neutral";
    default:
      return "unknown";
  }
}

/** The steps in `a` and not in `b`, counting repeats (steps compare as JSON, as card data writes them). */
function only(a: readonly Step[], b: readonly Step[]): Step[] {
  const left = new Map<string, number>();
  for (const step of b) left.set(JSON.stringify(step), (left.get(JSON.stringify(step)) ?? 0) + 1);
  return a.filter((step) => {
    const key = JSON.stringify(step);
    const n = left.get(key) ?? 0;
    if (n === 0) return true;
    left.set(key, n - 1);
    return false;
  });
}

/**
 * True when a 1 drawn from `deck` and bound to `bind` is at least as good for `side` as any other number the deck
 * holds, judged by `rest`, the steps after the draw in its block. `lookup` reads the variables bound before the
 * draw (the answers already given). No `bind`, a number read other than by a number test, or a step it cannot
 * weigh: false.
 */
export function oneIsBest(
  state: GameState,
  side: Side,
  deck: DeckId,
  bind: VarName | undefined,
  rest: readonly Step[],
  lookup: (name: VarName) => VarValue | undefined,
): boolean {
  if (bind === undefined) return false;
  const later = boundLater(rest);
  if (later.has(bind)) return false;
  // A lasting marker the steps set could change a `has` test on the way, so such a test is not decided now.
  const walk: Walk = { state, bind, lookup, later, lasting: JSON.stringify(rest).includes('"lasting":true') };
  const atOne = reach(walk, rest, 1);
  if (atOne === null) return false;
  for (const value of new Set(state.public.contingency[deck].cards)) {
    if (value === 1) continue;
    const atValue = reach(walk, rest, value);
    if (atValue === null) return false;
    // What only the other number brings must not help the side; what only a 1 brings must not hurt it.
    if (only(atValue, atOne).some((step) => !["bad", "neutral"].includes(worth(step, side)))) return false;
    if (only(atOne, atValue).some((step) => !["good", "neutral"].includes(worth(step, side)))) return false;
  }
  return true;
}
