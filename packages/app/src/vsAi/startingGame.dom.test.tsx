// @vitest-environment happy-dom
// B21 (#1041): between the side pick and the first frame the keyboard has a place, not the page.
import { describe, expect, it } from "vitest";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { settle, testScreen } from "../test/screen.ts";
import { appGames } from "../appGames.ts";
import { fixtureConfig, fixtureRuleset } from "../testMode/fixture.ts";
import { createLocalMatch } from "../transport/localMatch.ts";
import type { LocalMatch } from "../transport/localMatch.ts";
import { createVsAiSession } from "./session.ts";
import { standInAi } from "./test/standInAi.ts";
import { StartingGame } from "./startingGame.tsx";
import { Game, VsAiScreen } from "./VsAiScreen.tsx";

const { render, press } = testScreen();

/** A session whose first frames reach it only when `release` is called, as on a slow device. */
function slowFirstFrame() {
  const held: (() => void)[] = [];
  const makeMatch = (seed: string, clock: () => number) => {
    const made = createLocalMatch(fixtureRuleset, fixtureConfig, seed, clock);
    if (!made.ok) return made;
    const real = made.value;
    const transportFor: LocalMatch["transportFor"] = (viewer) => {
      const transport = real.transportFor(viewer);
      return {
        ...transport,
        subscribe(onFrame, onStatus) {
          let open = false;
          const waiting: Frame[] = [];
          const stop = transport.subscribe((frame) => (open ? onFrame(frame) : waiting.push(frame)), onStatus);
          held.push(() => {
            open = true;
            for (const frame of waiting.splice(0)) onFrame(frame);
          });
          return stop;
        },
      };
    };
    return { ok: true as const, value: { ...real, transportFor } };
  };
  const session = createVsAiSession({
    human: "lio",
    gameSeed: "slow-seed-1",
    aiSeed: 5,
    clock: () => 1_700_000_000_000,
    makeAi: standInAi({ hold: true }).makeAi,
    makeMatch,
  });
  return { session, release: () => held.splice(0).forEach((open) => open()) };
}

describe("the screen while a game starts", () => {
  it("holds keyboard focus without joining the Tab order", async () => {
    await render(<StartingGame />);
    const main = document.querySelector("main");
    expect(main).not.toBeNull();
    expect(document.activeElement).toBe(main);
    expect(main?.getAttribute("tabindex")).toBe("-1");
    expect(main?.getAttribute("aria-label")).toBe("Starting the game");
  });

  it("is what VsAiScreen shows, with focus on it, when the session opens after a side is picked", async () => {
    const inner = standInAi({ hold: true });
    // The session is made in the effect that follows the first commit of the starting screen: look at focus then.
    let focusedWhenStarted: Element | null = null;
    const makeAi: typeof inner.makeAi = (...args) => {
      focusedWhenStarted ??= document.activeElement;
      return inner.makeAi(...args);
    };
    await render(
      <VsAiScreen
        clock={() => 1_700_000_000_000}
        newSeed={() => "start-seed-c3"}
        newAiSeed={() => 5}
        makeAi={makeAi}
        game={appGames.mapGame}
      />,
    );
    await press("Play as LIO");
    const starting = focusedWhenStarted as Element | null;
    expect(starting?.getAttribute("aria-label")).toBe("Starting the game");
  });

  it("still holds the keyboard once the session is made, while its first frame is slow, and says nothing failed", async () => {
    const { session, release } = slowFirstFrame();
    expect(session.getSnapshot().frame).toBeNull();
    await render(<Game session={session} onNewGame={() => undefined} />);
    const main = document.querySelector("main");
    expect(main?.getAttribute("aria-label")).toBe("Starting the game");
    expect(document.activeElement).toBe(main);
    expect(document.body.textContent).not.toContain("Could not start the game");
    // The first frame then shows the game, as ever.
    await act(async () => release());
    await settle();
    expect(session.getSnapshot().frame).not.toBeNull();
    expect(document.querySelector('main[aria-label="Starting the game"]')).toBeNull();
    session.stop();
  });

  it("still says the game could not start when the session says why", async () => {
    const session = createVsAiSession({
      human: "lio",
      gameSeed: "failing-seed",
      aiSeed: 5,
      clock: () => 1_700_000_000_000,
      makeAi: standInAi().makeAi,
      makeMatch: () => ({ ok: false, error: { code: "invalidConfig", message: "no match" } }),
    });
    await render(<Game session={session} onNewGame={() => undefined} />);
    expect(document.body.textContent).toContain("Could not start the game");
    expect(document.querySelector('main[aria-label="Starting the game"]')).toBeNull();
  });
});
