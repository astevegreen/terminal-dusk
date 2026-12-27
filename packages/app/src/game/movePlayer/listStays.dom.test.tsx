// @vitest-environment happy-dom
// The List while a point the player placed is shown (27 Dec 2026 playtest): its Place buttons stay where they are,
// switched off, so the List keeps its height and its scroll, and the keyboard stays on the country just used. The
// rival's move takes them away, as before.
import type { AnswerValue, Decision } from "@terminal-dusk/engine";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testScreen } from "../../test/screen.ts";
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

  it("has no buttons while the rival's move plays, nor once nothing waits", async () => {
    const { settings, answer, start } = await listOpen();
    const rival = moved(start, [placed("sae", "e2")]);
    await render(screenAt(settings, rival, {}, answer));
    expect(picks()).toHaveLength(0);
    await skip();
    expect(picks()).toHaveLength(0);
  });
});
