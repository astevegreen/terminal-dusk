// @vitest-environment happy-dom
// The card being played, large (#891): on the beat of the rival's card the whole card shows in the middle with how it
// is used, for a longer beat, and goes when the beat ends; a tap opens it whole and skips the move; the viewer's own
// card shows only at Slow; Skip, Instant and reduced motion never draw it. Sizes, the fold and the fit in a real
// browser are in e2e/playedCardLarge.e2e.ts.
import type { ActiveModifier, GameEvent } from "@terminal-dusk/engine";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pointsOf } from "../../displayText.ts";
import { fixtureRuleset } from "../../testMode/fixture.ts";
import { testScreen } from "../../test/screen.ts";
import { CARD_BEATS } from "./cardBeat.ts";
import { BEAT_MS } from "./moveSpeed.ts";
import type { MoveSpeed } from "./moveSpeed.ts";
import {
  moved,
  placed,
  quiet,
  readers,
  reducedMotion,
  screenAt,
  speedAt,
  tap,
  wait,
  yesNo,
} from "./test/moveFixture.tsx";

const { screen: page, render } = testScreen();
const { line } = readers(page);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const cardPlayed = (side: "lio" | "sae", as: "event" | "points", card = "t7"): GameEvent => ({
  kind: "cardPlayed",
  visibility: "public",
  side,
  card,
  as,
});
const spent = (amount: number, side: "sae" | "lio" = "sae"): GameEvent => ({
  kind: "pointsSpent",
  visibility: "public",
  side,
  amount,
});
const shown = (): HTMLElement | null => page.querySelector('[data-testid="card-shown"]');
const use = (): string | null => page.querySelector('[data-testid="card-shown-use"]')?.textContent ?? null;
const lifted = (): string | null =>
  page.querySelector(".game-lifted:not([hidden]) .hand-card-name")?.textContent ?? null;

/** The screen at `speed`, shown the quiet frame and then a move with `events`. */
async function played(events: GameEvent[], speed: MoveSpeed = "normal"): Promise<void> {
  const settings = speedAt(speed);
  const start = quiet();
  await render(screenAt(settings, start));
  await render(screenAt(settings, moved(start, events, yesNo)));
}

describe("the rival's card, shown large (#891)", () => {
  it("shows the whole card in the middle with who played it for its event, in its beat", async () => {
    await played([cardPlayed("sae", "event"), placed("sae", "e2")]);
    expect(shown()).not.toBeNull();
    expect(shown()?.querySelector(".hand-card-name")?.textContent).toBe("Test card 7");
    expect(shown()?.querySelector(".card-face")).not.toBeNull();
    expect(use()).toBe("SAE played it for its event");
    expect(line()).toBe("SAE played Test card 7 for its event.");
  });

  it("says the points the move spends with it, or else just 'for its points', as the log does", async () => {
    await played([cardPlayed("sae", "points"), spent(3)]);
    expect(use()).toBe("SAE played it for 3 points");
    await played([cardPlayed("sae", "points")]);
    expect(pointsOf(fixtureRuleset)("t7")).toBe(1);
    expect(use()).toBe("SAE played it for its points");
    expect(line()).toBe("SAE played Test card 7 for its points.");
  });

  it("holds for CARD_BEATS beats, then goes and the move plays on", async () => {
    await played([cardPlayed("sae", "event"), placed("sae", "e2")]);
    await wait(BEAT_MS.normal * CARD_BEATS - 1);
    expect(shown()).not.toBeNull();
    await wait(1);
    expect(shown()).toBeNull();
    expect(line()).toBe("SAE placed 1 influence in Dunmoor for 1 point.");
  });

  it("gives its fold the beat's length", async () => {
    await played([cardPlayed("sae", "event")]);
    expect(shown()?.style.getPropertyValue("--card-shown-ms")).toBe(`${BEAT_MS.normal * CARD_BEATS}ms`);
  });

  it("opens whole when tapped, and the tap skips the rest of the move", async () => {
    await played([cardPlayed("sae", "event"), placed("sae", "e2")]);
    await tap(page.querySelector('[data-testid="card-shown-open"]'));
    await wait(0);
    expect(shown()).toBeNull();
    expect(line()).toBeNull();
    expect(lifted()).toBe("Test card 7");
  });

  it("is never drawn after Skip, at Instant, or with reduced motion", async () => {
    await played([cardPlayed("sae", "event"), placed("sae", "e2")]);
    await tap(page.querySelector('[data-testid="move-skip"]'));
    await wait(0);
    expect(shown()).toBeNull();
    await played([cardPlayed("sae", "event")], "instant");
    expect(shown()).toBeNull();
    reducedMotion(true);
    await played([cardPlayed("sae", "event")], "normal");
    expect(shown()).toBeNull();
  });
});

describe("the viewer's own card (#891)", () => {
  it("skips the large step at Normal and Fast: its beat is an ordinary own beat", async () => {
    for (const speed of ["normal", "fast"] as const) {
      await played([cardPlayed("lio", "event"), placed("lio", "e2")], speed);
      expect(shown()).toBeNull();
      expect(line()).toBe("LIO played Test card 7 for its event.");
    }
  });

  it("shows the hand's points now, and why, as the hand does; the rival's card keeps its printed points", async () => {
    const printed = pointsOf(fixtureRuleset);
    const card = ["t1", "t2", "t3", "t4", "t5", "t13"].find((c) => (printed(c) ?? 0) >= 2)!;
    const minusOne: ActiveModifier = {
      source: "t9",
      mod: { hook: "opsValue", side: "lio", add: -1 },
      expires: { kind: "turnEnd", turn: 1 },
    };
    const base = quiet();
    const start = { ...base, view: { ...base.view, public: { ...base.view.public, modifiers: [minusOne] } } };
    const pointsShown = (): string | null =>
      shown()?.querySelector(".lifted-head .strip-chip-points")?.textContent ?? null;
    const why = (): string | null => shown()?.querySelector('[data-testid="points-why"]')?.textContent ?? null;
    for (const side of ["lio", "sae"] as const) {
      const settings = speedAt("slow");
      await render(screenAt(settings, start));
      await render(screenAt(settings, moved(start, [cardPlayed(side, "points", card)], yesNo)));
      expect(shown()).not.toBeNull();
      if (side === "lio") {
        expect(pointsShown()).toBe(String(printed(card)! - 1));
        expect(why()).toBe(`Points now ${printed(card)! - 1}: ${printed(card)}, -1 Test card 9`);
      } else {
        expect(pointsShown()).toBe(String(printed(card)));
        expect(why()).toBeNull();
      }
      await render(screenAt(null, quiet()));
    }
  });

  it("shows large at Slow", async () => {
    await played([cardPlayed("lio", "points"), placed("lio", "e2")], "slow");
    expect(shown()).not.toBeNull();
    expect(use()).toBe("LIO played it for its points");
    await wait(BEAT_MS.slow * CARD_BEATS);
    expect(shown()).toBeNull();
    await played([cardPlayed("lio", "points"), spent(3, "lio")], "slow");
    expect(use()).toBe("LIO played it for 3 points");
  });
});
