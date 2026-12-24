// What a tutorial coaching line can say beyond fixed words (#698; docs/design/tutorial.md, "Coaching words"): named
// slots for the live numbers and places a line quotes, and the conditions that choose a line's variant. The host
// (#699) picks a step's variant and fills its slots once, when the step starts showing, and keeps them for the rest of
// that step. Both this schema's check and the host's filler read a line with splitLine, so they agree on its slots.
import * as z from "zod";
import { ERA_1_CARDS } from "../src/era1Files.ts";

/** The longest coaching text one line may hold, in characters: a few short sentences. */
export const SAY_MAX = 700;

const ERA_1_IDS: ReadonlySet<string> = new Set(ERA_1_CARDS.map((card) => card.id));
export const era1Card = z
  .string()
  .min(1)
  .refine((id) => ERA_1_IDS.has(id), { message: "Only Era 1 cards can be named in a lesson." });
export const side = z.enum(["lio", "sae"]);

/**
 * Every slot a line may name, with what its argument names. A slot about a card names that card, since the card may
 * not be played yet when the line shows.
 * - cardPoints: the points the card gives played for points now (chapters 2, 4, 5 and 6).
 * - pointsBefore, pointsAfter: the points of a play with the named rival card's event before it, or after.
 * - modifierTakesOff: what the named card's modifier in force takes off spends.
 * - techRaceCost: the cost of the tech race step the side would try.
 * - eventPoints: the points the named rival card's event gives its side to spend.
 * - influenceIn: the countries where the side has influence, in map order.
 * - homeNeighbours: the countries next to the side's home box, in the map's homeBox order (chapter 1's "(Mexico,
 *   Cuba, Canada)").
 *   While the side spends points, influenceIn and homeNeighbours leave out the countries those points can't pay for
 *   (one the rival controls costs 2), and say "none you can pay for now" when that is all of them.
 * - belowDraw: how far below the draw an intervention's result falls in a stability-2 country, with the named card's
 *   points now: 4 minus those points (owner, 27 Nov 2026: "Approve both").
 * - aboveDraw: how far above the draw that result falls: those points minus 4 (chapter 4's "a result 1 above your
 *   draw" at 5 points; owner, 27 Nov 2026, #701).
 * - interveneExample: "a stability-2 country such as X" with X a stability-2 country the side may intervene in at this
 *   chooseAction, Crimea whenever it is open (#1080: Escalation can close Crimea's region, so a fixed "Crimea" could
 *   name a country no one can pick); "any stability-2 country" when none is open.
 * - inReachCountry: the battleground the learner's points can win now: the named country, else the first the map lists
 *   (box 6; owner, 24 Dec 2026).
 * - inReachNeeds: how much more influence wins that battleground.
 * - escalation: Escalation now. It has no argument.
 * - closedRegions: the regions Escalation has closed, in the map's closing order, joined with "and". No argument.
 * - credibilityOwed: the intervention points the side still owes this turn (Credibility).
 * A number slot followed by " point" or " points" is filled as "1 point" or "N points" (owner, 27 Nov 2026, #701).
 */
export const SLOTS = {
  cardPoints: "card",
  pointsBefore: "card",
  pointsAfter: "card",
  modifierTakesOff: "card",
  techRaceCost: "side",
  eventPoints: "card",
  influenceIn: "side",
  homeNeighbours: "side",
  belowDraw: "card",
  aboveDraw: "card",
  interveneExample: "side",
  inReachCountry: "country",
  inReachNeeds: "country",
  escalation: "none",
  closedRegions: "none",
  credibilityOwed: "side",
} as const satisfies Record<string, "card" | "side" | "country" | "none">;

export type SlotName = keyof typeof SLOTS;
/** A piece of a line: plain text, or a slot with the text after its colon. */
export type LinePiece = { text: string } | { slot: string; arg: string };

/** The slot written `name:arg` between two braces, or why it is none. */
function slotPiece(inside: string): LinePiece | { error: string } {
  if (inside.includes("{")) return { error: `"{" inside a slot` };
  const colon = inside.indexOf(":");
  const slot = colon < 0 ? inside : inside.slice(0, colon);
  if (slot === "") return { error: "a slot with no name" };
  return { slot, arg: colon < 0 ? "" : inside.slice(colon + 1) };
}

/**
 * A line cut into its plain text and its slots, written `{name:arg}` (or `{name}`, with no argument), in order.
 * A brace that does not open or close a
 * slot is returned as an error, as is a slot with no name. splitLine does not check the names: lineText does.
 */
export function splitLine(line: string): { pieces: LinePiece[] } | { error: string } {
  const pieces: LinePiece[] = [];
  let rest = line;
  while (rest.length > 0) {
    const open = rest.indexOf("{");
    const close = rest.indexOf("}");
    if (close >= 0 && (open < 0 || close < open)) return { error: `"}" closes no slot` };
    if (open < 0) {
      pieces.push({ text: rest });
      break;
    }
    if (open > 0) pieces.push({ text: rest.slice(0, open) });
    const end = rest.indexOf("}", open);
    if (end < 0) return { error: `"{" opens a slot that never closes` };
    const piece = slotPiece(rest.slice(open + 1, end));
    if ("error" in piece) return piece;
    pieces.push(piece);
    rest = rest.slice(end + 1);
  }
  return { pieces };
}

/** Why the slot `{slot:arg}` is wrong, or null when its name is known and its argument fits. */
function slotProblem(slot: string, arg: string): string | null {
  if (!Object.hasOwn(SLOTS, slot)) return `unknown slot "${slot}"`;
  const wants = SLOTS[slot as SlotName];
  if (wants === "side" && !side.safeParse(arg).success) return `slot "${slot}" needs a side, lio or sae`;
  if (wants === "card" && !ERA_1_IDS.has(arg)) return `slot "${slot}" needs an Era 1 card`;
  if (wants === "country" && arg === "") return `slot "${slot}" needs a country`;
  if (wants === "none" && arg !== "") return `slot "${slot}" takes nothing after its name`;
  return null;
}

/** What a step, variant or tip says: some text, at most SAY_MAX characters, with only known slots. */
export const lineText = z
  .string()
  .min(1)
  .max(SAY_MAX)
  .superRefine((line, ctx) => {
    const split = splitLine(line);
    if ("error" in split) {
      ctx.addIssue({ code: "custom", message: `The line has ${split.error}.` });
      return;
    }
    for (const piece of split.pieces) {
      const problem = "slot" in piece ? slotProblem(piece.slot, piece.arg) : null;
      if (problem !== null) ctx.addIssue({ code: "custom", message: `The line has ${problem}.` });
    }
  });

/** Every condition kind a variant or a tip may test. */
export const CONDITIONS = [
  "noInfluence",
  "noOpenTarget",
  "modifierInForce",
  "pointsBeforeEqualsAfter",
  "pointsBelowTechRaceCost",
  "resultBelowDraw",
  "resultAboveDraw",
  "onePoint",
  "gameOver",
  "oneEraGame",
  "nothingInReach",
  "offers",
  "regionClosed",
  "crisisNext",
  "lastPlay",
  "credibilityOwed",
] as const;

/**
 * One thing a variant or a tip tests, from the live game when its words start showing:
 * - noInfluence: the side has no influence anywhere.
 * - noOpenTarget: no country is open to the side for an intervention or a realignment: its rival has no influence, or
 *   only in regions Escalation has closed (chapters 3, 4 and 5; owner, 23 Dec 2026).
 * - modifierInForce: the named card's modifier is in force this turn.
 * - pointsBeforeEqualsAfter: the named rival card's play gives the same points with its event before and after.
 * - pointsBelowTechRaceCost: the named card's points now are below the cost of the tech race step the side would try.
 * - resultBelowDraw: with the named card's points now, an intervention in a stability-2 country gives a result below
 *   the draw, that is the points are below 4.
 * - resultAboveDraw: the same result falls above the draw, that is the points are above 4 (chapter 4 at 5 points).
 * - onePoint: the named card gives the learner exactly 1 point now (chapter 6's "Your 1 point goes to this one try.").
 * - gameOver: the game is over, as a free game is once Era 1 scores (chapter 7's last line).
 * - oneEraGame: the game ends when Era 1 does, as a free game does (the first box's "this game ends after Era 1").
 * - nothingInReach: the points being spent win no battleground, neither the named country nor another (box 6).
 * - offers: the decision offers the action, so a tip never names one the learner can't take.
 * - regionClosed: Escalation has closed at least one region.
 * - crisisNext: one more step of Escalation is a crisis.
 * - lastPlay: this is the side's last card play of the turn.
 * - credibilityOwed: the side still owes intervention points this turn, and has a country open to intervene in.
 */
export const condition = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("noInfluence"), side }),
  z.strictObject({ kind: z.literal("noOpenTarget"), side }),
  z.strictObject({ kind: z.literal("modifierInForce"), card: era1Card }),
  z.strictObject({ kind: z.literal("pointsBeforeEqualsAfter"), card: era1Card }),
  z.strictObject({ kind: z.literal("pointsBelowTechRaceCost"), card: era1Card, side }),
  z.strictObject({ kind: z.literal("resultBelowDraw"), card: era1Card }),
  z.strictObject({ kind: z.literal("resultAboveDraw"), card: era1Card }),
  z.strictObject({ kind: z.literal("onePoint"), card: era1Card }),
  z.strictObject({ kind: z.literal("gameOver") }),
  z.strictObject({ kind: z.literal("oneEraGame") }),
  z.strictObject({ kind: z.literal("nothingInReach"), country: z.string().min(1) }),
  z.strictObject({ kind: z.literal("offers"), action: z.enum(["place", "intervene", "realign", "techRace"]) }),
  z.strictObject({ kind: z.literal("regionClosed") }),
  z.strictObject({ kind: z.literal("crisisNext") }),
  z.strictObject({ kind: z.literal("lastPlay"), side }),
  z.strictObject({ kind: z.literal("credibilityOwed"), side }),
]);

export type Condition = z.output<typeof condition>;
