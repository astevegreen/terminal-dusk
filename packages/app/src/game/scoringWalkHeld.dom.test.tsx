// @vitest-environment happy-dom
// What the online and watch menus and the deadline rings show while the screen holds an earlier step (#785 follow-up):
// during an era's scoring walk and while a rival's move plays, the menu's turn and deadline lines and the Details
// deadline keep the step on screen, and no ring shows the next decision's side until the screen catches up. Split from
// scoringWalkPage.dom.test.tsx.
import type { GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import type { OnlineGameSnapshot } from "../online/onlineGame.ts";
import { OnlineGameView } from "../online/OnlineGameView.tsx";
import { WatchView } from "../online/watch/WatchView.tsx";
import { testScreen } from "../test/screen.ts";
import { MoveSpeedContext } from "./movePlayer/SpeedControl.tsx";
import { speedAt } from "./movePlayer/test/moveFixture.tsx";
import { display, laterFrame, online, onlineGame, openingFrame, scoringFrame } from "./test/walkPageFixture.ts";

const { screen, render, press } = testScreen();
const card = (): Element | null => screen.querySelector('[data-testid="scoring-card"]');

describe("what the online and watch menus say during an era's scoring walk (#785 follow-up)", () => {
  const HOUR = 3_600_000;
  /** `frame` with `side`'s decision the only one pending. */
  const waitingOn = (frame: Frame, side: "lio" | "sae"): Frame => {
    const pub = frame.view.public;
    const decision = { ...(pub.pending[0] ?? frame.decision!), side };
    return { ...frame, view: { ...frame.view, public: { ...pub, pending: [decision] } } };
  };
  const deadline = (side: "lio" | "sae", hours: number) =>
    ({ side, at: hours * HOUR, rule: "graceThenLoss", days: 3, graceLeft: true, now: 0 }) as const;
  const menuText = (): string => screen.querySelector(".game-menu-body")?.textContent ?? "";
  const detail = (): string | null => screen.querySelector('[data-testid="deadline-detail"]')?.textContent ?? null;

  it("online: the turn, the deadline and the Details deadline keep the step before the scoring until Continue", async () => {
    const before = openingFrame("lio");
    const draw = (snapshot: OnlineGameSnapshot) => (
      <OnlineGameView snapshot={snapshot} game={onlineGame} onBack={() => undefined} {...display} />
    );
    await render(draw({ ...online(before, "mine"), deadline: deadline("lio", 5) }));
    expect(menuText()).toContain("Your move");
    expect(menuText()).toContain("5 hours left");
    const scored = waitingOn(scoringFrame(before), "sae");
    await render(draw({ ...online(scored, "rival"), deadline: { ...deadline("sae", 9), now: HOUR } }));
    expect(card()).not.toBeNull();
    expect(menuText()).toContain("Your move");
    expect(menuText()).not.toContain("Waiting for SAE");
    // The time left still counts from the newest read.
    expect(menuText()).toContain("4 hours left");
    expect(detail()).toContain("Your deadline");
    await press("Show the total");
    await press("Continue");
    expect(menuText()).toContain("Waiting for SAE");
    expect(menuText()).toContain("8 hours left");
    expect(detail()).toContain("SAE's deadline");
  });

  /** The online page inside the app's speed setting, so moves play. */
  const playing = (settings: ReturnType<typeof speedAt>) => (snapshot: OnlineGameSnapshot) => (
    <MoveSpeedContext.Provider value={settings}>
      <OnlineGameView snapshot={snapshot} game={onlineGame} onBack={() => undefined} {...display} />
    </MoveSpeedContext.Provider>
  );
  /** The sides whose emblem wears a deadline ring. */
  const ringed = (): string[] =>
    [...screen.querySelectorAll(".side-mark")]
      .filter((mark) => mark.querySelector(".side-ring") !== null)
      .map((mark) => mark.getAttribute("data-side") ?? "");

  it("online: no deadline ring shows the next decision's side until Continue", async () => {
    const before = waitingOn(openingFrame("lio"), "lio");
    const draw = (snapshot: OnlineGameSnapshot) => (
      <OnlineGameView snapshot={snapshot} game={onlineGame} onBack={() => undefined} {...display} />
    );
    await render(draw(online(before, "mine")));
    expect(ringed()).toEqual(["lio"]);
    const scored = waitingOn(scoringFrame(before), "sae");
    await render(draw(online(scored, "rival")));
    expect(card()).not.toBeNull();
    expect(ringed()).not.toContain("sae");
    await press("Show the total");
    expect(ringed()).not.toContain("sae");
    await press("Continue");
    expect(ringed()).toEqual(["sae"]);
  });

  it("online: while SAE's move plays the menu keeps the step before it, then catches up", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const before = openingFrame("lio");
      const settings = speedAt("normal");
      const draw = playing(settings);
      await render(draw({ ...online(before, "rival"), deadline: deadline("sae", 5) }));
      const country = before.view.public.map!.countries[0]!.id;
      const moved: Frame = {
        ...laterFrame(before),
        events: [{ kind: "influencePlaced", visibility: "public", side: "sae", country, cost: 1 }],
      };
      await render(draw({ ...online(moved, "mine"), deadline: deadline("lio", 9) }));
      expect(screen.querySelector('[data-testid="beat-line"]')).not.toBeNull();
      expect(menuText()).not.toContain("Your move");
      expect(detail()).toContain("SAE's deadline");
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5_000);
      });
      expect(screen.querySelector('[data-testid="beat-line"]')).toBeNull();
      expect(menuText()).toContain("Your move");
      expect(detail()).toContain("Your deadline");
    } finally {
      vi.useRealTimers();
    }
  });

  it("online: while SAE's move plays no deadline ring shows the next decision's side, then it does", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const settings = speedAt("normal");
      const draw = playing(settings);
      const before = waitingOn(openingFrame("lio"), "sae");
      await render(draw(online(before, "rival")));
      expect(ringed()).toEqual(["sae"]);
      const country = before.view.public.map!.countries[0]!.id;
      const placing: GameEvent = { kind: "influencePlaced", visibility: "public", side: "sae", country, cost: 1 };
      const moved = waitingOn({ ...laterFrame(before), events: [placing] }, "lio");
      await render(draw(online(moved, "mine")));
      expect(screen.querySelector('[data-testid="beat-line"]')).not.toBeNull();
      expect(ringed()).not.toContain("lio");
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5_000);
      });
      expect(screen.querySelector('[data-testid="beat-line"]')).toBeNull();
      expect(ringed()).toEqual(["lio"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("watching: the waiting line keeps the step before the scoring until Continue", async () => {
    const before = waitingOn(openingFrame("spectator"), "lio");
    const draw = (frame: Frame) => (
      <WatchView snapshot={online(frame, "rival")} replay={null} onBack={() => undefined} {...display} />
    );
    await render(draw(before));
    expect(menuText()).toContain("Waiting for LIO");
    await render(draw(waitingOn(scoringFrame(before), "sae")));
    expect(card()).not.toBeNull();
    expect(menuText()).toContain("Waiting for LIO");
    await press("Show the total");
    await press("Continue");
    expect(menuText()).toContain("Waiting for SAE");
  });
});
