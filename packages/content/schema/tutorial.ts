// The tutorial lesson schema: what one lesson file in packages/content/tutorial/ must hold (#638;
// docs/design/tutorial.md; docs/architecture.md, Decision 4, "Tutorial"). A lesson coaches one real base game on the
// six-region map, the learner as LIO against the Easy AI, so it names no scenario, side or opponent: only the first
// cards drawn (`deckTop`, the engine's Setup.deckTop), chapters of steps, and the tips that follow them. The runner
// (host, #639) reads it.
// tutorial.types.test.ts checks the kind lists below against the engine's unions.
import "./zodSetup.ts";
import * as z from "zod";
import sixRegionMap from "../scenarios/six-region-map.json" with { type: "json" };
import { condition, era1Card, lineText, side } from "./tutorialLines.ts";

// Slots, conditions and the line check live in tutorialLines.ts; SAY_MAX is re-exported from here, as before.
export { SAY_MAX } from "./tutorialLines.ts";

/** Every Decision kind the engine has (the engine's DecisionKind). */
export const DECISION_KINDS = [
  "yesNo",
  "chooseCard",
  "playCardAs",
  "rivalEventOrder",
  "discardCards",
  "placeInfluence",
  "chooseAction",
  "realign",
  "extraPlay",
  "bidContingency",
  "openingOrder",
] as const;

/** Every event kind the engine emits (the engine's EventKind). */
export const EVENT_KINDS = [
  "abilityBonus",
  "abilityReady",
  "abilityRedraw",
  "cardDrawn",
  "cardDrawnHidden",
  "cardPlayed",
  "cardsDiscarded",
  "contingencyDeckReshuffled",
  "contingencyDrawn",
  "credibilityExcused",
  "credibilityGap",
  "drawPileReshuffled",
  "eraEventStarted",
  "eraStarted",
  "escalationChanged",
  "escalationCrisis",
  "handRevealed",
  "handRevealedHidden",
  "influenceChanged",
  "influencePlaced",
  "intervened",
  "marker",
  "modifierEnded",
  "modifierStarted",
  "openingBid",
  "openingOrderChosen",
  "openingRevealed",
  "playPassed",
  "pointsSpent",
  "realigned",
  "regionScored",
  "scoreChanged",
  "scoringCapped",
  "techRaceAttempted",
  "triggerEnded",
  "triggerFired",
  "triggerSet",
] as const;

/** Every answer kind (the engine's AnswerValue["kind"]). */
export const ANSWER_KINDS = [
  "yesNo",
  "chooseCard",
  "playCardAs",
  "rivalEventOrder",
  "discardCards",
  "placeInfluence",
  "chooseAction",
  "realign",
  "pass",
  "bidContingency",
  "openingOrder",
] as const;

/** The engine's PlayUse and PointsAction. */
export const PLAY_USES = ["event", "points"] as const;
export const POINTS_ACTIONS = ["place", "intervene", "realign", "techRace", "pass"] as const;

/** The last turn a step or tip may name: they fall inside Era 1, which is turns 1 to 3 (docs/design/tutorial.md). */
export const LAST_TUTORIAL_TURN = 3;

const name = z.string().min(1);
const turn = z.int().min(1).max(LAST_TUTORIAL_TURN);

/**
 * When a step starts or ends: the lesson's start, a Decision of that kind (for that side, on that turn), or an
 * event of that kind (by that side, on that turn). `won` is for the opening bid: only one with a winner, as a tie
 * asks for another bid.
 */
const eventTrigger = z
  .strictObject({
    event: z.enum(EVENT_KINDS),
    side: side.exactOptional(),
    turn: turn.exactOptional(),
    won: z.literal(true).exactOptional(),
  })
  .refine((t) => t.won === undefined || t.event === "openingBid", "only an openingBid is won");
const decisionTrigger = z.strictObject({
  decision: z.enum(DECISION_KINDS),
  side: side.exactOptional(),
  turn: turn.exactOptional(),
});
const trigger = z.union([z.strictObject({ start: z.literal(true) }), decisionTrigger, eventTrigger]);

/**
 * One answer the step allows. It limits only answers of its own `kind`; the fields it leaves out allow any value.
 * `as` is a PlayUse, `action` a PointsAction, and `event` where a rival card's event goes (rivalEventOrder).
 */
const matcher = z.strictObject({
  kind: z.enum(ANSWER_KINDS),
  card: era1Card.exactOptional(),
  as: z.enum(PLAY_USES).exactOptional(),
  action: z.enum(POINTS_ACTIONS).exactOptional(),
  country: name.exactOptional(),
  event: z.enum(["before", "after"]).exactOptional(),
});

/**
 * What a step or variant says: one approved line, or several shown together as paragraphs, each checked as a line
 * (Decision (architect), #701).
 */
const says = z.union([lineText, z.array(lineText).min(1)]);

/**
 * The words to show instead while the player has the List open, for words that speak of the drawn map (a glowing
 * country, the middle number). Its `why` left out, the step's or variant's own `why` serves both.
 */
const inList = z.strictObject({ say: says, why: says.exactOptional() });

/**
 * Another full text for a step, used when every condition in `if` holds in the live game. A coach step's variant may
 * carry its own `allow`, used instead of the step's; a hint's may not. Its own `why` replaces the step's too.
 */
const variant = z.strictObject({
  if: z.array(condition).min(1),
  say: says,
  why: says.exactOptional(),
  inList: inList.exactOptional(),
  allow: z.array(matcher).min(1).exactOptional(),
});

/**
 * The piece of the game screen a step explains, where the coach panel sits with a ring around it (#781;
 * docs/design/screen-layout.md, "Tutorial coach"): the hand strip, the status strip, the thin banner, the Log button,
 * a region or a country. tutorialPieces.test.ts checks the ids against the six-region map.
 */
const piece = z.union([
  z.enum(["hand", "status", "banner", "log"]),
  z.strictObject({ region: name }),
  z.strictObject({ country: name }),
]);

export type TutorialPiece = z.output<typeof piece>;

/** A step's piece as a lesson gives it: one of those, or the battleground in reach (the slot inReachCountry). */
const stepPiece = z.union([...piece.options, z.strictObject({ inReach: name })]);

/**
 * One coaching step. `style` "coach" (the default) may limit the answers with `allow`; a "hint" never does.
 * `until` is the trigger that moves on to the next step. The host shows the first variant whose conditions all hold,
 * else the step's own `say` and `allow`. A step about the whole map, or about no one piece, has no `piece`.
 * `why` is the fuller explanation behind the coach's "Why?" button. With `okGoesOn`, the learner's OK moves on to the
 * next step at once. A `live` step's words are filled again at each frame while it shows, as the board changes.
 */
const step = z
  .strictObject({
    when: trigger,
    say: says,
    why: says.exactOptional(),
    inList: inList.exactOptional(),
    okGoesOn: z.literal(true).exactOptional(),
    live: z.literal(true).exactOptional(),
    style: z.enum(["coach", "hint"]).default("coach"),
    allow: z.array(matcher).min(1).exactOptional(),
    variants: z.array(variant).min(1).exactOptional(),
    until: trigger.exactOptional(),
    piece: stepPiece.exactOptional(),
  })
  .superRefine((s, ctx) => {
    if (s.style !== "hint") return;
    if (s.allow !== undefined) {
      ctx.addIssue({ code: "custom", path: ["allow"], message: "A hint step never limits answers: remove allow." });
    }
    s.variants?.forEach((v, i) => {
      if (v.allow === undefined) return;
      const message = "A hint step's variant never limits answers: remove allow.";
      ctx.addIssue({ code: "custom", path: ["variants", i, "allow"], message });
    });
  });

const chapter = z.strictObject({ id: name, title: name, steps: z.array(step).min(1) });

/**
 * A tip: words that show once, the first time `when` is in a frame and every condition in `if` holds. It never limits
 * answers. It stays until the learner's OK, until its `until`, or until a newer tip takes its place
 * (docs/design/tutorial.md, "Tips"). One with a `while` speaks of the board as it is now: its words are filled again at
 * each frame, and it goes once a condition in `while` no longer holds.
 */
const tip = z.strictObject({
  id: name,
  when: trigger,
  if: z.array(condition).min(1).exactOptional(),
  while: z.array(condition).min(1).exactOptional(),
  say: lineText,
  why: says.exactOptional(),
  piece: piece.exactOptional(),
  until: trigger.exactOptional(),
});

/**
 * What follows the chapters: from the frame `from` is in, whatever step was showing, every answer is open and the tips
 * show. The coaching ends when `ends.when` is in a frame; `ends.say` shows while the screen plays that frame.
 */
const after = z.strictObject({
  from: trigger,
  tips: z.array(tip).min(1),
  ends: z.strictObject({ when: trigger, say: lineText }),
});

/** The tutorial game's hand: the first this many cards drawn are LIO's first hand, the next this many SAE's. */
const HAND = sixRegionMap.handSize;

/** One lesson: its first cards drawn, in order, its chapters, which run in order, then its tips. */
export const lessonSchema = z
  .strictObject({
    id: name,
    title: name,
    placeholder: z.boolean(),
    deckTop: z.array(era1Card),
    /** The card SAE leads on turn 1, from its first hand; left out, the AI picks (#1106). */
    rivalLead: era1Card.exactOptional(),
    chapters: z.array(chapter).min(1),
    after: after.exactOptional(),
  })
  .superRefine((lesson, ctx) => {
    const seen = new Set<string>();
    lesson.deckTop.forEach((card, i) => {
      if (seen.has(card))
        ctx.addIssue({ code: "custom", path: ["deckTop", i], message: `Card ${card} is listed twice.` });
      seen.add(card);
    });
    const lead = lesson.rivalLead;
    if (lead !== undefined && !lesson.deckTop.slice(HAND, 2 * HAND).includes(lead)) {
      const message = `Card ${lead} is not in SAE's first hand, so SAE cannot lead it.`;
      ctx.addIssue({ code: "custom", path: ["rivalLead"], message });
    }
    const chapters = new Set<string>();
    lesson.chapters.forEach((c, i) => {
      if (chapters.has(c.id))
        ctx.addIssue({ code: "custom", path: ["chapters", i, "id"], message: `Chapter ${c.id} is listed twice.` });
      chapters.add(c.id);
    });
    // The runner remembers a tip by its id, so two may not share one.
    const tips = new Set<string>();
    lesson.after?.tips.forEach((t, i) => {
      if (tips.has(t.id))
        ctx.addIssue({ code: "custom", path: ["after", "tips", i, "id"], message: `Tip ${t.id} is listed twice.` });
      tips.add(t.id);
    });
  });

export type Lesson = z.output<typeof lessonSchema>;
