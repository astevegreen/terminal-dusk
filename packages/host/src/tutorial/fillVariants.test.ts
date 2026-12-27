// Which of a tutorial line's variants the live game picks, and the words it then fills (docs/design/tutorial.md,
// "When the game differs"). The slots are in fill.test.ts. Every frame is from a real first-deck tutorial game.
import { techRaceCost, type InfluenceEntry } from "@terminal-dusk/engine";
import { describe, expect, it, vi } from "vitest";
import { era1FreeConfig, firstDeckRuleset } from "../firstDeck.ts";
import { sixRegionMap } from "../homeData.ts";
import { hostCreate } from "../hostCreate.ts";
import { deepFreeze } from "../test/deepFreeze.ts";
import { eventsFirst, inForce, learnerFrames, learnerFrameWhere, racingLio } from "../test/tutorialGame.ts";
import type { Frame } from "../types.ts";
import { fillLine } from "./fill.ts";

// One known game, played on the frozen deck (content/src/test/frozenDeck.ts), so a card change does not move it (#1106).
vi.mock("@terminal-dusk/content/first-deck", () => import("@terminal-dusk/content/test/frozen-deck"));
// The lessons too: their decks name cards, and the frozen deck holds the ones of its day.
vi.mock("@terminal-dusk/content", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@terminal-dusk/content")>()),
  TUTORIAL_LESSONS: (await import("@terminal-dusk/content/test/frozen-lessons")).FROZEN_LESSONS,
}));

/** The game's first frame: LIO holds Taiwan, nothing is in force, and the tech race starts at its first step. */
const start = deepFreeze(learnerFrames().next().value!);
/** LIO's second play of turn 1, with Maastricht's +1 for LIO and Handover of Hong Kong's -1 for SAE in force. */
const maastricht = deepFreeze(learnerFrameWhere((f) => inForce(f, "e1-lio-001") && f.decision?.kind === "playCardAs"));
/**
 * A turn-4 frame with only Rwandan Genocide's -2 for LIO and -1 for SAE in force, from the game seed "s3": in seed
 * "s", First Crew on the ISS is in force at the same time since the deck gained the new Era 1 cards (#1106).
 */
const rwanda = deepFreeze(
  [...learnerFrames(eventsFirst, 400, undefined, "s3")].find(
    (f) => inForce(f, "e1-neu-001") && f.view.public.modifiers.every((m) => m.source === "e1-neu-001"),
  )!,
);
/** A frame after LIO took the tech race's first step, with nothing in force: the next step costs LIO 2. */
const raced = deepFreeze(
  learnerFrameWhere((f) => techRaceCost(f.view.public, "lio") === 2 && f.view.public.modifiers.length === 0, racingLio),
);
/** The start frame with Taiwan's LIO influence set to 0 by hand (no seeded game reaches it): LIO holds nothing. */
const noInfluence: Frame = deepFreeze({
  ...start,
  view: {
    ...start.view,
    public: {
      ...start.view.public,
      influence: start.view.public.influence!.map((e: InfluenceEntry) =>
        e.country === "taiwan" ? { ...e, lio: 0 } : e,
      ),
    },
  },
});

describe("each condition, picking its variant from a real game frame", () => {
  const chapter1 = {
    say:
      "You can place where you already have influence ({influenceIn:lio}), next to it, or next to the United States " +
      "({homeNeighbours:lio}).",
    variants: [
      {
        if: [{ kind: "noInfluence" as const, side: "lio" as const }],
        say: "You can place next to the United States ({homeNeighbours:lio}).",
      },
    ],
  };

  it("gameOver: the last line's shorter ending shows only once the game is over (owner, #701)", () => {
    const scoring = {
      say: "That's the coaching. From here it's a normal game.",
      variants: [{ if: [{ kind: "gameOver" as const }], say: "That's the coaching." }],
    };
    const over: Frame = deepFreeze({
      ...start,
      view: {
        ...start.view,
        public: { ...start.view.public, status: { kind: "over", winner: "lio", reason: "score" } },
      },
    });
    expect(fillLine(scoring, over, firstDeckRuleset)).toEqual({ variant: 0, text: "That's the coaching.", why: null });
    expect(fillLine(scoring, start, firstDeckRuleset)).toEqual({
      variant: null,
      text: "That's the coaching. From here it's a normal game.",
      why: null,
    });
  });

  it("oneEraGame: holds in a game that ends after Era 1, from its first frame, and not in the full game", () => {
    const line = { say: "Full.", variants: [{ if: [{ kind: "oneEraGame" as const }], say: "Short." }] };
    const config = era1FreeConfig();
    const onMap = { ...config, setup: { ...config.setup, map: sixRegionMap() } };
    const short = hostCreate(firstDeckRuleset, onMap, "s", 0);
    if (!short.ok) throw new Error(short.error.code);
    expect(fillLine(line, short.value.frames.lio, firstDeckRuleset).text).toBe("Short.");
    expect(fillLine(line, start, firstDeckRuleset).text).toBe("Full.");
  });

  it("noInfluence: chapter 1 drops its own-influence part when LIO holds nothing", () => {
    expect(fillLine(chapter1, noInfluence, firstDeckRuleset)).toEqual({
      variant: 0,
      text: "You can place next to the United States (Mexico, Cuba, Canada).",
      why: null,
    });
    expect(fillLine(chapter1, start, firstDeckRuleset)).toEqual({
      variant: null,
      text: "You can place where you already have influence (Taiwan), next to it, or next to the United States (Mexico, Cuba, Canada).",
      why: null,
    });
  });

  it("inList: a line's words for the open List are the variant's own, and keep the line's Why? unless they have one", () => {
    const line = {
      say: "Map.",
      why: "Reason.",
      inList: { say: "List: {homeNeighbours:lio}." },
      variants: [
        {
          if: [{ kind: "noInfluence" as const, side: "lio" as const }],
          say: "Map, none.",
          inList: { say: "List, none.", why: "Its own reason." },
        },
        { if: [{ kind: "modifierInForce" as const, card: "e1-neu-001" }], say: "Map, smaller." },
      ],
    };
    expect(fillLine(line, start, firstDeckRuleset).inList).toEqual({
      text: "List: Mexico, Cuba, Canada.",
      why: "Reason.",
    });
    expect(fillLine(line, noInfluence, firstDeckRuleset).inList).toEqual({
      text: "List, none.",
      why: "Its own reason.",
    });
    // A variant without its own List words never falls back on words meant for another case.
    expect(fillLine(line, rwanda, firstDeckRuleset).inList).toBeUndefined();
  });

  it("modifierInForce: a variant for a turn with the named card's modifier in force", () => {
    const line = {
      say: "Plain.",
      variants: [{ if: [{ kind: "modifierInForce" as const, card: "e1-neu-001" }], say: "Smaller." }],
    };
    expect(fillLine(line, rwanda, firstDeckRuleset).text).toBe("Smaller.");
    expect(fillLine(line, maastricht, firstDeckRuleset).text).toBe("Plain.");
  });

  it("pointsBeforeEqualsAfter: a variant for when the rival card's event changes nothing", () => {
    const line = {
      say: "Event first: {pointsBefore:e1-sae-008}. Points first: {pointsAfter:e1-sae-008}.",
      variants: [{ if: [{ kind: "pointsBeforeEqualsAfter" as const, card: "e1-sae-008" }], say: "Same either way." }],
    };
    expect(fillLine(line, start, firstDeckRuleset).text).toBe("Same either way.");
    expect(fillLine(line, maastricht, firstDeckRuleset).text).toBe("Event first: 1. Points first: 2.");
  });

  it("pointsBelowTechRaceCost: a variant for a card that can't pay the next step", () => {
    const below = (card: string) => ({ kind: "pointsBelowTechRaceCost" as const, card, side: "lio" as const });
    const line = (card: string) => ({ say: "Race.", variants: [{ if: [below(card)], say: "Too few points." }] });
    // After the first step the next costs 2: a 1-point card can't pay it, Second Chechen War's 3 can.
    expect(fillLine(line("e1-lio-012"), raced, firstDeckRuleset).text).toBe("Too few points.");
    expect(fillLine(line("e1-sae-004"), raced, firstDeckRuleset).text).toBe("Race.");
    expect(fillLine(line("e1-lio-012"), start, firstDeckRuleset).text).toBe("Race.");
  });

  it("resultBelowDraw: a variant for a card with fewer than 4 points, whose result falls below the draw", () => {
    const below = { kind: "resultBelowDraw" as const, card: "e1-lio-006" };
    const line = {
      say: "With {cardPoints:e1-lio-006} points, the result equals your draw.",
      variants: [{ if: [below], say: "With {cardPoints:e1-lio-006} points, a result {belowDraw:e1-lio-006} below." }],
    };
    // Desert Storm Coalition has its printed 4 at the start, and 2 under Rwandan Genocide.
    expect(fillLine(line, start, firstDeckRuleset)).toEqual({
      variant: null,
      text: "With 4 points, the result equals your draw.",
      why: null,
    });
    expect(fillLine(line, rwanda, firstDeckRuleset)).toEqual({
      variant: 0,
      text: "With 2 points, a result 2 below.",
      why: null,
    });
  });

  it("picks the first variant whose conditions all hold, and keeps that variant's own allow", () => {
    const allow = [{ kind: "placeInfluence" as const }];
    const line = {
      say: "Plain.",
      variants: [
        {
          if: [
            { kind: "modifierInForce" as const, card: "e1-neu-001" },
            { kind: "noInfluence" as const, side: "lio" as const },
          ],
          say: "Both.",
        },
        { if: [{ kind: "modifierInForce" as const, card: "e1-neu-001" }], say: "One.", allow },
      ],
    };
    expect(fillLine(line, rwanda, firstDeckRuleset)).toEqual({ variant: 1, text: "One.", why: null, allow });
  });
});
