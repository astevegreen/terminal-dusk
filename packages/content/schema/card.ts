// The card schema: what one card file in packages/content/cards/ must hold (docs/architecture.md, section 4).
// It accepts only what the engine can run; card.types.test.ts checks it against the engine's types.
import type { Step } from "@terminal-dusk/engine";
import "./zodSetup.ts";
import * as z from "zod";
import { countryId } from "./mapIds.ts";
import { sideQuestionIssues } from "./sideQuestions.ts";
import { spendPoints } from "./spendPoints.ts";

/**
 * A step a card's effect may hold: any engine step but a card choice, which only a turn's opening asks for. A
 * `choose` in an effect asks yes/no only; the one other way an effect asks a side to pick cards is a
 * `discardFromHand` with `chosenBy`, and only to discard them. A `spendPoints` never has `play` or `cardPoints`: only the engine's
 * own plays for points set it (the engine's cardChecks refuses it too).
 */
export type CardStep = WithoutPlay<Exclude<Step, { decision: { kind: "chooseCard" } }>>;
/** A spendPoints step without the engine-only `play` and `cardPoints` marks; every other step as it is. */
type WithoutPlay<S> = S extends { op: "spendPoints" } ? Omit<S, "play" | "cardPoints"> : S;

const side = z.enum(["lio", "sae"]);
const name = z.string().min(1);
const wholeNumber = z.int().min(0);

/** A list of steps. Lazy, because a step may hold lists of steps (stepSchema, below). */
const block = z.array(z.lazy((): z.ZodType<CardStep, CardStep> => stepSchema));

/**
 * A yes/no question, to one side or both at once. Never a card choice: that is only a turn's opening. An
 * effect picks cards only to discard them, with a discardFromHand's `chosenBy`.
 */
const choose = z.strictObject({
  op: z.literal("choose"),
  who: z.enum(["lio", "sae", "both"]),
  decision: z.strictObject({
    kind: z.literal("yesNo", {
      error:
        "A choose step may only ask yes/no; a card's effect picks cards only to discard them, with discardFromHand.",
    }),
  }),
  bind: name,
});
// True once some card has set a lasting marker with this label (the engine checks one can).
const has = z.strictObject({ op: z.literal("has"), marker: name });
// True when the side that picked or played the card is `side`: LIO or SAE, never "both" or "player".
// In a trigger's filter, the side that made the play that fired the hook.
const playedBy = z.strictObject({ op: z.literal("playedBy"), side });
// True when `side` goes first between equals: the side behind on the score, or on a level score the one that wins a
// tie between lead cards. Only an era's event asks it, so a card may not (eraEventOnly, below).
const goesFirst = z.strictObject({ op: z.literal("goesFirst"), side });
const condition = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("yes"), var: name, side: side.exactOptional() }),
  z.strictObject({ op: z.enum(["atLeast", "atMost", "equals"]), var: name, value: z.int() }),
  has,
  playedBy,
  goesFirst,
]);

/** A marker: a plain one says so in the game log; a lasting one (`lasting: true`) also stays, and needs a label. */
const marker = z
  .strictObject({
    op: z.literal("marker"),
    label: z.string(),
    var: name.exactOptional(),
    lasting: z.literal(true).exactOptional(),
  })
  .refine((step) => step.lasting !== true || step.label.length > 0, {
    error: "A lasting marker needs a label.",
    path: ["label"],
  });

/**
 * A rule change a `modifier` step makes. The one hook so far is a card's ops value: for cards whose points
 * `side` (or either side) spends, `add` more (a non-zero whole number), never below `min` (0 or more) if given.
 */
const modifierSpec = z.strictObject({
  hook: z.literal("opsValue"),
  side: z.enum(["lio", "sae", "both"]),
  add: z.int().refine((n) => n !== 0, { error: "A modifier's add must not be 0." }),
  min: wholeNumber.exactOptional(),
});

/** How long a modifier or trigger lasts. The one duration so far: until the end of the turn it was made in. */
const duration = z.strictObject({ kind: z.literal("turnEnd") });

/**
 * A reaction that runs each time `hook` happens until the duration ends: at least one step. Only when its
 * `filter` (a has, or a playedBy) holds then, if given; at most once with `once: true`. No play fires the
 * turnEnd hook, so a turnEnd trigger takes no playedBy filter, and it fires once already, so no `once`.
 */
const trigger = z
  .strictObject({
    op: z.literal("trigger"),
    hook: z.enum(["cardPlayed", "turnEnd"]),
    filter: z.discriminatedUnion("op", [has, playedBy]).exactOptional(),
    once: z.literal(true).exactOptional(),
    do: block.min(1, { error: "A trigger needs at least one step to run." }),
    duration,
  })
  .refine((step) => step.hook !== "turnEnd" || step.filter?.op !== "playedBy", {
    error: "A turnEnd trigger can't be filtered on playedBy: no play fires that hook.",
    path: ["filter"],
  })
  .refine((step) => step.hook !== "turnEnd" || step.once === undefined, {
    error: "A turnEnd trigger can't be once: it fires once already.",
    path: ["once"],
  });

/** One step of a card's effect. Every kind of engine step but a card choice, at any depth. */
export const stepSchema = z.discriminatedUnion("op", [
  choose,
  z.strictObject({ op: z.literal("if"), cond: condition, then: block, else: block.exactOptional() }),
  z.strictObject({ op: z.literal("forEach"), over: z.array(z.string()), bind: name, do: block }),
  marker,
  spendPoints,
  // "player" is the side that played the card: only a neutral card's draws name it (misplacedDraws, below).
  z.strictObject({
    op: z.literal("drawContingency"),
    side: z.enum(["lio", "sae", "player"]),
    bind: name.exactOptional(),
    // The side whose result or choice a "player" draw settles, when it is not the player (misplacedDraws, below).
    madeFor: z.enum(["lio", "sae"]).exactOptional(),
  }),
  z.strictObject({
    op: z.literal("addToNumber"),
    var: name,
    amount: z.int().refine((n) => n !== 0, { error: "An addToNumber amount must not be 0." }),
  }),
  z.strictObject({ op: z.literal("modifier"), mod: modifierSpec, duration }),
  trigger,
  // Shows LIO's or SAE's whole hand to the other side, never "both" or "player".
  z.strictObject({ op: z.literal("revealHand"), side }),
  // LIO or SAE discards `count` cards from its hand. The card must say how many: 1 or more. They are picked
  // at random, unless `chosenBy` says the hand's "owner" or the card's "player" picks them.
  z.strictObject({
    op: z.literal("discardFromHand"),
    side,
    count: z.int().min(1, { error: "A discardFromHand must discard at least 1 card." }),
    chosenBy: z
      .enum(["owner", "player"], {
        error: 'A discard is chosen by "owner" or "player"; leave chosenBy out for a random discard.',
      })
      .exactOptional(),
  }),
  // Raises Escalation by `by` (caused by the side that played the card) or, when negative, lowers it.
  z.strictObject({
    op: z.literal("escalate"),
    by: z
      .int({ error: "An escalate step's by must be a whole number, such as 1 or -1." })
      .refine((n) => n !== 0, { error: "An escalate step's by must not be 0." }),
  }),
  // Changes one side's influence in one country of the six-region map by a fixed amount, with no choice.
  z.strictObject({
    op: z.enum(["addInfluence", "removeInfluence"]),
    side,
    country: countryId,
    amount: z
      .int()
      .min(1, { error: "A fixed change of influence is 1 or more; use removeInfluence to take some away." }),
  }),
  // Moves the score track 1 or 2 steps towards one side (owner, 24 Dec 2026: usually 1, rarely 2).
  z.strictObject({
    op: z.literal("moveScore"),
    towards: side,
    by: z.union([z.literal(1), z.literal(2)], { error: "A card moves the score track 1 or 2 steps." }),
  }),
]);

/** What a platform changes about a card's text: its wording or art, never its rules. At least one of them. */
const variant = z
  .strictObject({ name: name.exactOptional(), rules: name.exactOptional(), art: name.exactOptional() })
  .refine((v) => Object.keys(v).length > 0, { error: "A variant must change at least one of name, rules or art." });

/** The longest answer label, in characters; the decision card shows it under a Yes or No button. */
export const ANSWER_LABEL_MAX = 200;

/** One answer's label: short, and only the placeholders {side} (who answers) and {rival} (the other side). */
const answerLabel = name
  .max(ANSWER_LABEL_MAX, { error: `An answer label must be at most ${ANSWER_LABEL_MAX} characters.` })
  .refine((s) => s.replaceAll("{side}", "").replaceAll("{rival}", "").search(/[{}]/) < 0, {
    error: "An answer label may only use the placeholders {side} and {rival}.",
  });

/** One side's Yes and No lines. */
const answerPair = z.strictObject({ yes: answerLabel, no: answerLabel });

/** The longest player text, in characters: it must fit CardFace's short layout (LONG_TEXT = 320) at 844x390. */
export const PLAYER_TEXT_MAX = 280;

/** A card's text, and an era event's (eraEvent.ts): name, rules text, history note and art, with optional changes for each platform. */
export const cardText = z.strictObject({
  name,
  rules: name,
  // The card face's short text for players (#917): what the effect does, in plain words, beside the exact rules
  // text, which stays the authority. Display data only, like `answers`; deck-plan.md's "Player-text guidelines".
  playerText: name
    .max(PLAYER_TEXT_MAX, { error: `A player text must be at most ${PLAYER_TEXT_MAX} characters.` })
    .exactOptional(),
  // The decision card's labels under Yes and No for a yes/no card whose rules text has no "If yes, ...; if no, ..."
  // pair (#821). Each restates what the rules text says happens on that answer. Display data only.
  answers: answerPair.exactOptional(),
  // Each side's own Yes and No lines, for a card that asks both sides a question each, or one shared question where
  // a Yes or No does something else for each side (#1106; sideQuestions.ts).
  sideAnswers: z.strictObject({ lio: answerPair, sae: answerPair }).exactOptional(),
  history: name,
  art: name,
  variants: z.partialRecord(z.enum(["web", "steam", "ios", "android"]), variant).exactOptional(),
});

const SIDE_NAMES = { lio: "LIO", sae: "SAE" } as const;

/** Why a card of `affiliation` may not draw from `drawn`: a deck it may not name. */
function misplacedDrawMessage(affiliation: "lio" | "sae" | "neutral", drawn: "lio" | "sae" | "player"): string {
  if (affiliation === "neutral") {
    return `This is a neutral card, so its event can only draw from the deck of the side that played it ("side": "player"), not ${SIDE_NAMES[drawn as "lio" | "sae"]}'s.`;
  }
  return `This is an ${SIDE_NAMES[affiliation]} card, so its event names the deck it draws from, "lio" or "sae"; only a neutral card draws from the deck of the side that played it ("player").`;
}

const MADE_FOR_MESSAGE = `Only a draw from the deck of the side that played the card ("side": "player") says whom it is made for.`;

/**
 * Every contingency draw in `steps`, at any depth, that this card may not make: the path to its `side`
 * and the message. An LIO or SAE card may draw from either deck, the rival's included, and from both
 * (owner 19 Oct); a neutral card only from the deck of the side that played it, "player" (decision 17).
 * Both are in docs/design/contingency-deck.md. A missing or invalid side is left to the step's own check.
 * Only a "player" draw says whom it is made for (`madeFor`): a draw named for LIO's or SAE's deck may not.
 */
function misplacedDraws(
  steps: readonly Step[],
  affiliation: "lio" | "sae" | "neutral",
  path: (string | number)[],
): { path: (string | number)[]; message: string }[] {
  return steps.flatMap((step, i) => {
    const here = [...path, i];
    if (step.op === "drawContingency") {
      if (step.side !== "lio" && step.side !== "sae" && step.side !== "player") return [];
      if ((step.side === "player") !== (affiliation === "neutral")) {
        return [{ path: [...here, "side"], message: misplacedDrawMessage(affiliation, step.side) }];
      }
      if (step.madeFor === undefined || step.side === "player") return [];
      return [{ path: [...here, "madeFor"], message: MADE_FOR_MESSAGE }];
    }
    if (step.op === "if") {
      return [
        ...misplacedDraws(step.then, affiliation, [...here, "then"]),
        ...misplacedDraws(step.else ?? [], affiliation, [...here, "else"]),
      ];
    }
    if (step.op === "forEach" || step.op === "trigger") return misplacedDraws(step.do, affiliation, [...here, "do"]);
    return [];
  });
}

const FIRST_MESSAGE = "Only an era's event may ask which side goes first; a card's effect may not.";

/** The path to the condition of every `if`, at any depth in `steps`, that asks which side goes first. */
const eraEventOnly = (steps: readonly Step[], path: (string | number)[]): (string | number)[][] =>
  steps.flatMap((step, i) => {
    const here = [...path, i];
    if (step.op === "forEach" || step.op === "trigger") return eraEventOnly(step.do, [...here, "do"]);
    if (step.op !== "if") return [];
    return [
      ...(step.cond.op === "goesFirst" ? [[...here, "cond"]] : []),
      ...eraEventOnly(step.then, [...here, "then"]),
      ...eraEventOnly(step.else ?? [], [...here, "else"]),
    ];
  });

/**
 * A card's flags. The one flag so far: `removeAfterEvent: true`, the card leaves the game once its event
 * happens. Left out for a card that stays; `scoring` arrives with scoring.
 */
const flags = z.strictObject({
  removeAfterEvent: z
    .literal(true, { error: "removeAfterEvent can only be true; leave it out for a card that stays." })
    .exactOptional(),
});

/** One card file. */
export const cardSchema = z
  .strictObject({
    id: name,
    era: name,
    ops: wholeNumber,
    affiliation: z.enum(["lio", "sae", "neutral"]),
    effect: block,
    text: cardText,
    flags: flags.exactOptional(),
  })
  .check((ctx) => {
    for (const { path, message } of misplacedDraws(ctx.value.effect, ctx.value.affiliation, ["effect"])) {
      ctx.issues.push({ code: "custom", input: ctx.value, path, message });
    }
    for (const path of eraEventOnly(ctx.value.effect, ["effect"])) {
      ctx.issues.push({ code: "custom", input: ctx.value, path, message: FIRST_MESSAGE });
    }
    for (const { path, message } of sideQuestionIssues(ctx.value.effect, ctx.value.text, { sharedToo: true })) {
      ctx.issues.push({ code: "custom", input: ctx.value, path, message });
    }
  });
