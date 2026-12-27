// Following the coach through turn 1 never costs a step of Credibility (27 Dec 2026 playtest, number 2): a country open
// to interventions counts as a chance only at an answer where the coach left an intervention to choose. The games are
// the real first lesson's; one fixture changes its last box to ask for placing while countries are open.
import { TUTORIAL_LESSONS, type Frame, type Lesson } from "@terminal-dusk/host";
import type { AnswerValue, GameEvent, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { firstOrBid } from "../test/openingBid.ts";
import { createTutorialMatch, type TutorialMatch } from "./tutorialMatch.ts";

const real = TUTORIAL_LESSONS.find((l) => l.id === "first-game")!;

/** The real lesson, its last box of turn 1 asking for placing influence whatever is open. */
function placingLast(): Lesson {
  const lesson = structuredClone(real);
  const step = lesson.chapters.find((c) => c.id === "intervene")!.steps[0]!;
  delete step.variants;
  step.allow = [{ kind: "chooseAction", action: "place" }];
  return lesson;
}

type Game = { match: TutorialMatch; lio: () => Frame; events: GameEvent[] };
/** LIO's pick among the answers the coach allows; the first when it returns undefined. */
type Pick = (allowed: AnswerValue[], game: Game) => AnswerValue | undefined;

/** Plays the lesson from its start, SAE by its first legal answers, until `done`. */
async function play(lesson: Lesson, done: (game: Game) => boolean, pick: Pick = () => undefined): Promise<Game> {
  const made = createTutorialMatch(lesson, "full", "tutorial-match-1", () => 1_700_000_000_000);
  if (!made.ok) throw new Error(made.error.code);
  const match = made.value;
  const latest = {} as Record<Side, Frame>;
  const game: Game = { match, lio: () => latest.lio, events: [] };
  match.transportFor("lio").subscribe((f) => {
    latest.lio = f;
    game.events.push(...f.events);
  });
  match.transportFor("sae").subscribe((f) => (latest.sae = f));
  for (let n = 0; n < 200; n++) {
    if (done(game)) return game;
    const side: Side = latest.lio.decision ? "lio" : "sae";
    const frame = latest[side];
    const allowed = match.legalAnswers(side).filter((a) => side === "sae" || match.coaching().allows(a));
    const value = (side === "lio" ? pick(allowed, game) : undefined) ?? firstOrBid(side, allowed)!;
    const sent = await match
      .transportFor(side)
      .submit({ decisionId: frame.decision!.id, expectedSeq: frame.seq, value });
    if (!sent.ok) throw new Error(sent.error.code);
  }
  throw new Error("the game never got there");
}

const turnOf = (game: Game): number => game.lio().view.public.turn;
const turnTwo = (game: Game): boolean => turnOf(game) === 2;
const lioIn = (game: Game, kind: "credibilityGap" | "credibilityExcused") =>
  game.events.filter((e) => e.kind === kind && e.side === "lio");
/** Whether the coach shows the last of turn 1's nine boxes. */
const atLastBox = (game: Game): boolean => game.match.coaching().box?.number === 9;
const lastMenu = (game: Game): boolean => atLastBox(game) && game.lio().decision?.kind === "chooseAction";
const placing = (allowed: AnswerValue[]): AnswerValue | undefined =>
  allowed.find((a) => a.kind === "chooseAction" && a.action === "place");
const intervenes = (a: AnswerValue): boolean => a.kind === "chooseAction" && a.action === "intervene";

describe("Credibility in the tutorial's turn 1", () => {
  it("owes nothing when the coach asked for placing while countries were open, and the log says why", async () => {
    const menu = await play(placingLast(), lastMenu);
    expect(menu.match.legalAnswers("lio").some(intervenes), "a country is open").toBe(true);
    const game = await play(placingLast(), turnTwo);
    expect(lioIn(game, "credibilityGap")).toEqual([]);
    expect(lioIn(game, "credibilityExcused")).toMatchObject([{ reason: "noTarget", spent: 0, required: 2 }]);
  });

  it("is upheld by the intervention the real lesson asks for", async () => {
    const game = await play(real, turnTwo);
    expect(game.events.some((e) => e.kind === "credibilityGap" && e.side === "lio")).toBe(false);
  });

  it("is owed as usual once the learner ends the coaching and then passes up an open country", async () => {
    const game = await play(real, turnTwo, (allowed, g) => {
      if (!lastMenu(g)) return placing(allowed);
      g.match.skip();
      return placing(g.match.legalAnswers("lio"));
    });
    expect(lioIn(game, "credibilityGap")).toMatchObject([{ spent: 0, required: 2 }]);
  });

  it("is not owed for a point already being placed when the learner ends the coaching", async () => {
    let menu = false;
    let ended = false;
    const game = await play(placingLast(), turnTwo, (_, g) => {
      if (menu && !ended && g.lio().decision?.kind === "placeInfluence") {
        g.match.skip();
        ended = true;
      }
      menu ||= lastMenu(g);
      return undefined;
    });
    expect(ended).toBe(true);
    expect(lioIn(game, "credibilityGap")).toEqual([]);
  });

  it("is counted as usual from turn 2", async () => {
    const game = await play(
      placingLast(),
      (g) => turnTwo(g) && (g.lio().view.public.credibilityTurn?.target.includes("lio") ?? false),
    );
    expect(turnOf(game)).toBe(2);
  });
});
