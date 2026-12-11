// @vitest-environment happy-dom
// The move player on the game screen (#885): a frame's events play one beat each, with their line in the thin banner
// and their country lit on the map, while the screen keeps the frame before and the next decision waits; Skip, a tap
// or Escape jumps to the end; the viewer's own events play at Fast; Instant and reduced motion show the frame at once.
// The scoring walk, the replay, the menu's setting and the coach are in movePlayerModes.dom.test.tsx.
import type { AnswerValue } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testScreen } from "../../test/screen.ts";
import type { SpeedSettings } from "./moveSpeed.ts";
import {
  moved,
  placed,
  press,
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
const { line, skip, lit, lead, choices } = readers(page);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const DUNMOOR = "SAE placed 1 influence in Dunmoor for 1 point.";
const BIRCHMARK = "SAE placed 1 influence in Birchmark for 1 point.";
const after = [
  { country: "e2", lio: 0, sae: 1 },
  { country: "e1", lio: 1, sae: 3 },
];

/** The screen at `settings`, shown the frame before the rival's move and then the move, with its decision. */
async function rivalMoves(settings: SpeedSettings | null, onAnswer?: (value: AnswerValue) => void): Promise<Frame> {
  const start = quiet();
  await render(screenAt(settings, start, {}, onAnswer));
  const move = moved(start, [placed("sae", "e2"), placed("sae", "e1")], yesNo, after);
  await render(screenAt(settings, move, {}, onAnswer));
  return move;
}

describe("the rival's move plays one event at a time (#885)", () => {
  it("plays each placement in order for about 0.7 s at Normal, lighting its country, and ends on the new numbers", async () => {
    await rivalMoves(speedAt("normal"));
    expect(line()).toBe(DUNMOOR);
    expect(lit()).toEqual(["e2"]);
    // The placement's number lands on its country as its beat starts (#887); the real frame shows it again at the end.
    expect(lead("e2")).toBe("sae");
    await wait(699);
    expect(line()).toBe(DUNMOOR);
    await wait(1);
    expect(line()).toBe(BIRCHMARK);
    expect(lit()).toEqual(["e1"]);
    await wait(700);
    expect(line()).toBeNull();
    expect(lead("e2")).toBe("sae");
    expect(lit().sort()).toEqual(["e1", "e2"]);
  });

  it("keeps the next decision back until the move has played", async () => {
    const answers: AnswerValue[] = [];
    await rivalMoves(speedAt("normal"), (value) => answers.push(value));
    expect(choices()).toBe(0);
    await wait(700);
    expect(choices()).toBe(0);
    await wait(700);
    expect(choices()).toBeGreaterThan(0);
  });

  it("plays the slow speed's beats longer and the fast speed's shorter", async () => {
    await rivalMoves(speedAt("slow"));
    await wait(1199);
    expect(line()).toBe(DUNMOOR);
    await wait(1);
    expect(line()).toBe(BIRCHMARK);
    await render(screenAt(speedAt("fast"), quiet()));
    await rivalMoves(speedAt("fast"));
    await wait(350);
    expect(line()).toBe(BIRCHMARK);
  });

  it("plays the viewer's own events at Fast", async () => {
    const settings = speedAt("normal");
    const start = quiet();
    await render(screenAt(settings, start));
    await render(screenAt(settings, moved(start, [placed("lio", "e2"), placed("lio", "e1")])));
    expect(line()).toBe("LIO placed 1 influence in Dunmoor for 1 point.");
    await wait(350);
    expect(line()).toBe("LIO placed 1 influence in Birchmark for 1 point.");
    await wait(350);
    expect(line()).toBeNull();
  });

  it("plays a frame that arrives during a move after it, in turn", async () => {
    const settings = speedAt("normal");
    const start = quiet();
    await render(screenAt(settings, start));
    const first = moved(start, [placed("sae", "e2")]);
    await render(screenAt(settings, first));
    await render(screenAt(settings, moved(first, [placed("sae", "e1")], yesNo, after)));
    expect(line()).toBe(DUNMOOR);
    await wait(700);
    expect(line()).toBe(BIRCHMARK);
    expect(choices()).toBe(0);
    await wait(700);
    expect(line()).toBeNull();
    expect(choices()).toBeGreaterThan(0);
  });
});

describe("Skip, a tap anywhere or Escape jumps to the end of the move (#885)", () => {
  it("Skip beside the banner's line shows the end at once, with the decision", async () => {
    await rivalMoves(speedAt("normal"));
    expect(skip()?.textContent).toBe("Skip");
    await tap(skip());
    expect(line()).toBeNull();
    expect(skip()).toBeNull();
    expect(lead("e2")).toBe("sae");
    expect(choices()).toBeGreaterThan(0);
  });

  it("a tap anywhere on the page jumps to the end once the tap has done its own work", async () => {
    await rivalMoves(speedAt("normal"));
    await tap(page.querySelector('[data-country="w1"]'));
    expect(line()).toBe(DUNMOOR);
    await wait(0);
    expect(line()).toBeNull();
    expect(lead("e2")).toBe("sae");
  });

  it("a click the page cancelled, as the map cancels the one that ends a drag, is no tap: the move plays on", async () => {
    await rivalMoves(speedAt("normal"));
    const map = page.querySelector('[data-testid="map-area"]')!;
    const cancel = (event: Event): void => event.preventDefault();
    map.addEventListener("click", cancel, true);
    await tap(page.querySelector('[data-country="w1"]'));
    await wait(0);
    expect(line()).toBe(DUNMOOR);
    map.removeEventListener("click", cancel, true);
    // The next real tap still skips.
    await tap(page.querySelector('[data-country="w1"]'));
    await wait(0);
    expect(line()).toBeNull();
  });

  it("Escape jumps to the end", async () => {
    await rivalMoves(speedAt("normal"));
    await press("Escape");
    expect(line()).toBeNull();
    expect(choices()).toBeGreaterThan(0);
  });

  it("puts the keyboard on the decision's first choice when the move ends", async () => {
    await rivalMoves(speedAt("normal"));
    await wait(700);
    await wait(700);
    const first = page.querySelector('[data-testid="decision"] button, .game-banner button');
    expect(first).not.toBeNull();
    expect(document.activeElement).toBe(first);
  });
});

describe("Instant and reduced motion show each move at once (#885)", () => {
  it("shows the end of the move at once at Instant, with no line and no Skip", async () => {
    await rivalMoves(speedAt("instant"));
    expect(line()).toBeNull();
    expect(skip()).toBeNull();
    expect(lead("e2")).toBe("sae");
    expect(choices()).toBeGreaterThan(0);
    // The whole move's countries light at once, as before the move player.
    expect(lit().sort()).toEqual(["e1", "e2"]);
  });

  it("shows the end at once on a screen drawn with no speed setting", async () => {
    await rivalMoves(null);
    expect(line()).toBeNull();
    expect(choices()).toBeGreaterThan(0);
  });

  it("shows the end at once when the device asks for less motion, whatever speed is chosen", async () => {
    reducedMotion(true);
    await rivalMoves(speedAt("slow"));
    expect(line()).toBeNull();
    expect(lead("e2")).toBe("sae");
    expect(choices()).toBeGreaterThan(0);
  });

  it("plays at the chosen speed when the device does not ask for less motion", async () => {
    reducedMotion(false);
    await rivalMoves(speedAt("normal"));
    expect(line()).toBe(DUNMOOR);
  });
});
