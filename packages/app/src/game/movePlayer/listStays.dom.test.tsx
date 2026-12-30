// @vitest-environment happy-dom
// The List while a point the player placed is shown (27 Dec 2026 playtest): its Place buttons stay where they are,
// switched off, so the List keeps its height and its scroll, and the keyboard stays on the country just used. The
// rival's move takes them away, as before.
import type { AnswerValue, Decision, InfluenceEntry } from "@terminal-dusk/engine";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Frame } from "@terminal-dusk/host";
import { cardAffiliation, cardName, cardQuestion } from "../../testMode/fixture.ts";
import { testScreen } from "../../test/screen.ts";
import { FocusingGameScreen } from "../decisionFocus.tsx";
import { MoveSpeedContext } from "./SpeedControl.tsx";
import { moved, placed, quiet, screenAt, speedAt, tap } from "./test/moveFixture.tsx";

const { screen: page, render, press } = testScreen();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
});
afterEach(() => {
  vi.useRealTimers();
});

const place = (id: string, countries: string[]): Decision => ({
  id,
  side: "lio",
  kind: "placeInfluence",
  options: { points: 3, countries },
});
const all = ["w1", "e1", "e2", "w3"];
const picks = () => [...page.querySelectorAll<HTMLButtonElement>(".map-pick")];
const pick = (country: string) => page.querySelector<HTMLButtonElement>(`[data-country="${country}"] .map-pick`);
const off = () => picks().filter((b) => b.getAttribute("aria-disabled") === "true");
const skip = () => tap(page.querySelector('[data-testid="move-skip"]'));

/** The List open on a placing in `all`, and what its buttons send. */
async function listOpen(speed: "normal" | "instant" = "normal") {
  const settings = speedAt(speed);
  const sent: AnswerValue[] = [];
  const answer = (value: AnswerValue): void => void sent.push(value);
  const start = moved(quiet(), [], place("p1", all));
  await render(screenAt(settings, start, {}, answer));
  await press("List");
  return { settings, sent, answer, start };
}

const noneInFirst: InfluenceEntry[] = [
  { country: "e1", lio: 0, sae: 2 },
  { country: "w1", lio: 3, sae: 0 },
  { country: "w3", lio: 1, sae: 1 },
];

/** The List open on a placing in Alderland (w1) and Elmhaven (w3), its first country out of reach. */
async function outOfReachFirst() {
  const opened = await listOpen();
  const start = moved(opened.start, [], place("p1b", ["w1", "w3"]), noneInFirst);
  await render(screenAt(opened.settings, start, {}, opened.answer));
  expect(picks()[0]).toBe(pick("e1"));
  expect(pick("e1")!.textContent).toContain("Out of reach");
  return { ...opened, start };
}

describe("the List with a country out of reach first", () => {
  it("puts the keyboard of a new placing on the first country that can be picked", async () => {
    const { settings, start } = await outOfReachFirst();
    const at = (frame: Frame) => (
      <MoveSpeedContext.Provider value={settings}>
        <FocusingGameScreen
          frame={frame}
          log={[]}
          era={null}
          label={cardName}
          question={cardQuestion}
          affiliation={cardAffiliation}
          onAnswer={() => {}}
        />
      </MoveSpeedContext.Provider>
    );
    await render(at(moved(start, [])));
    await press("List");
    await render(at(moved(moved(start, []), [], place("p2", ["w1", "w3"]))));
    expect(pick("e1")!.textContent).toContain("Out of reach");
    expect(document.activeElement).toBe(pick("w1"));
  });

  it("keeps the ones that can't be picked out of the Tab order, their rows and reasons still there", async () => {
    await outOfReachFirst();
    const stops = picks().filter((b) => b.tabIndex === 0);
    expect(stops).toEqual([pick("w1"), pick("w3")]);
    expect(pick("e1")!.getAttribute("aria-disabled")).toBe("true");
    expect(pick("e1")!.closest("[aria-hidden], [hidden]")).toBeNull();
  });
});

describe("the List while the player's own point is shown", () => {
  it("keeps every button, switched off, and sends nothing until the point has landed", async () => {
    const { settings, sent, answer, start } = await listOpen();
    expect(picks()).toHaveLength(4);
    expect(off()).toHaveLength(0);
    const before = picks();
    pick("w3")!.focus();
    const next = moved(start, [placed("lio", "w3")], place("p2", all));
    await render(screenAt(settings, next, {}, answer));
    expect(picks()).toEqual(before);
    expect(off()).toHaveLength(4);
    expect(document.activeElement).toBe(pick("w3"));
    await tap(pick("e1"));
    expect(sent).toEqual([]);
    await skip();
    expect(off()).toHaveLength(0);
    expect(document.activeElement).toBe(pick("w3"));
    await tap(pick("e1"));
    expect(sent).toHaveLength(1);
  });

  it("puts the keyboard on the first choice when the country can't be chosen again", async () => {
    const { settings, answer, start } = await listOpen();
    pick("w3")!.focus();
    const next = moved(start, [placed("lio", "w3")], place("p2", ["w1", "e1"]));
    await render(screenAt(settings, next, {}, answer));
    await skip();
    expect(pick("w3")).toBeNull();
    expect(document.activeElement).toBe(picks()[0]);
  });

  it("keeps the keyboard on the country at Instant too", async () => {
    const { settings, answer, start } = await listOpen("instant");
    pick("w3")!.focus();
    await render(screenAt(settings, moved(start, [placed("lio", "w3")], place("p2", all)), {}, answer));
    expect(document.activeElement).toBe(pick("w3"));
  });

  it("keeps the buttons, switched off, while an answer is being sent", async () => {
    const { settings, start } = await listOpen();
    await render(screenAt(settings, start, { sending: true, onAnswer: undefined }));
    expect(picks()).toHaveLength(4);
    expect(off()).toHaveLength(4);
  });

  it("puts the keyboard past a country with a reason it can't be picked, when it can't stay where it was", async () => {
    // Birchmark (e1), the List's first country, has none of LIO's influence: out of reach.
    const { settings, answer, start } = await outOfReachFirst();
    pick("w3")!.focus();
    // SAE now controls Elmhaven (w3), so the 1 point left does not pay for it: its button stays, with its reason.
    const held = noneInFirst.map((e) => (e.country === "w3" ? { ...e, lio: 2, sae: 9 } : e));
    const p2: Decision = { ...place("p2", ["w1", "w3"]), options: { points: 1, countries: ["w1", "w3"] } } as Decision;
    await render(screenAt(settings, moved(start, [placed("lio", "w3")], p2, held), {}, answer));
    await skip();
    expect(pick("w3")!.textContent).toContain("Not enough points");
    expect(document.activeElement).toBe(pick("w1"));
  });

  it("has no buttons while the rival's move plays, nor once nothing waits", async () => {
    const { settings, answer, start } = await listOpen();
    const rival = moved(start, [placed("sae", "e2")]);
    await render(screenAt(settings, rival, {}, answer));
    expect(picks()).toHaveLength(0);
    await skip();
    expect(picks()).toHaveLength(0);
  });
});
