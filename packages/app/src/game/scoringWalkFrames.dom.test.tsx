// @vitest-environment happy-dom
// The scoring walk (#777) and the frames round it: a newer frame, a second scoring, a decision or the game's end waits
// for the walk to close, and none of them shows before it. Split from scoringWalk.dom.test.tsx.
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { flushSync } from "react-dom";
import { describe, expect, it } from "vitest";
import { ERA, after, first, gameScreen, moved, scored, walkScreen } from "./test/scoringWalkKit.tsx";

const { page, draw, render, show, card, total, click } = walkScreen();

describe("what waits for an era's scoring walk (#777)", () => {
  it("keeps the walk on its own region when a newer frame arrives, and does not walk the newer frame's moves", async () => {
    const start = first();
    await show(start);
    const scoringFrame = after(start, ERA);
    await show(scoringFrame);
    await click("Next region");
    const newer = after(scoringFrame, [{ kind: "playPassed", visibility: "public", side: "sae" }]);
    const later = { ...newer, view: { ...newer.view, public: { ...newer.view.public, turn: 7 } } };
    await show(later, ["SAE passed its turn."]);
    expect(card()!.textContent).toContain("Eastern Reach");
    // Its log line is held back too, from the log drawer and the thin banner.
    expect(page.textContent).not.toContain("SAE passed its turn.");
    // The newer frame's board is not on screen yet: the strip still shows the scoring frame's turn.
    expect(page.querySelector(".strip-turn")!.textContent).not.toContain("7");
    await click("Show the total");
    expect(total()!.textContent).toContain("Western Shore");
    await click("Continue");
    expect(page.querySelector(".strip-turn")!.textContent).toContain("7");
    expect(page.textContent).toContain("SAE passed its turn.");
  });

  // The scoring frame's own decision was answerable here until #785 (owner, 2 Dec): it waits for Continue too.
  it("answers nothing until the walk ends, neither from the scoring frame nor from a newer one", async () => {
    const start = first();
    await show(start);
    const asking: Frame = {
      ...after(start, ERA),
      decision: { id: "d", side: "lio", kind: "yesNo", options: {} },
    };
    const answers: unknown[] = [];
    const ask = (frame: Frame): Promise<void> =>
      render(gameScreen(frame, [], { onAnswer: (value) => answers.push(value) }));
    await ask(asking);
    const hasAnswers = (): boolean =>
      page.querySelector('[data-testid="decision"] button, .game-banner button') !== null;
    expect(hasAnswers()).toBe(false);
    await ask(after(asking, []));
    expect(hasAnswers()).toBe(false);
    await click("Skip to the end");
    expect(hasAnswers()).toBe(false);
    await click("Continue");
    expect(hasAnswers()).toBe(true);
    expect(answers).toEqual([]);
  });

  it("walks a second scoring after the first one's total is closed", async () => {
    const start = first();
    await show(start);
    const one = after(start, ERA);
    await show(one);
    await show(after(one, [scored("east", 0, 3)]));
    await click("Skip to the end");
    expect(total()!.textContent).toContain("Western Shore");
    await click("Continue");
    expect(card()!.textContent).toContain("Eastern Reach");
    expect(card()!.querySelector('[data-side="sae"]')!.textContent).toContain("3 points");
  });

  it("shows the total of a scoring that ended the game, with nothing else in its way", async () => {
    const start = first();
    await show(start);
    const over = {
      ...after(start, [scored("west", 0, 9), moved(0, 9)]),
    };
    over.view = {
      ...over.view,
      public: { ...over.view.public, status: { kind: "over", winner: "sae", reason: "trackEnd" } },
    };
    await show(over);
    const gameOver = (): Element | null => page.querySelector('[data-testid="game-over-panel"]');
    expect(card()).not.toBeNull();
    expect(gameOver()).toBeNull();
    await click("Show the total");
    expect(total()!.textContent).toContain("The score track moved from");
    expect(gameOver()).toBeNull();
    await click("Continue");
    expect(gameOver()).not.toBeNull();
  });

  it("holds a newer frame that follows the scoring frame within one act: the walk still starts on the scoring", async () => {
    const start = first();
    await show(start);
    const scoringFrame = after(start, ERA);
    const newer = after(scoringFrame, [{ kind: "playPassed", visibility: "public", side: "sae" }]);
    await act(async () => {
      // flushSync draws the scoring frame at once: two plain renders would batch, and the screen would only be given
      // the newer frame (nothing upstream of the walk keeps a frame that was never drawn).
      flushSync(() => draw(gameScreen(scoringFrame)));
      draw(gameScreen(newer, ["SAE passed its turn."]));
    });
    expect(card()).not.toBeNull();
    expect(page.textContent).not.toContain("SAE passed its turn.");
  });

  it("never draws the scoring frame's own end of game before the walk: no game over panel in any commit", async () => {
    const start = first();
    await show(start);
    const over = after(start, [scored("west", 0, 9), moved(0, 9)]);
    over.view = {
      ...over.view,
      public: { ...over.view.public, status: { kind: "over", winner: "sae", reason: "trackEnd" } },
    };
    // Every node a commit added, whether or not a later commit removed it again.
    const added: string[] = [];
    const note = (records: MutationRecord[]): void => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element) added.push(node.outerHTML);
        }
      }
    };
    const watch = new MutationObserver(note);
    watch.observe(page, { childList: true, subtree: true });
    await show(over);
    note(watch.takeRecords());
    watch.disconnect();
    expect(added.length).toBeGreaterThan(0);
    expect(added.filter((html) => html.includes("game-over-panel"))).toEqual([]);
    expect(card()).not.toBeNull();
  });
});
