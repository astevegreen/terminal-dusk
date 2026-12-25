// @vitest-environment happy-dom
// The move's notes' observer on a real `.game > .dm-area + .move-notes` tree (#1028): it finds the notes by the real
// selector, and it ignores a tap on a note for a moment after that note was added, so a note that lands under a finger already
// on its way to a country does not take that tap, and leaves a control that was already there alone. No animation: only
// the time a note appeared.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MapControl } from "./mapControlTypes.ts";
import { NOTES_TAP_GUARD_MS, watchNotes } from "./notesWatch.ts";

let report: ((entries: { contentRect: { height: number } }[]) => void) | undefined;
class FakeResizeObserver {
  constructor(fn: typeof report) {
    report = fn;
  }
  observe(): void {}
  disconnect(): void {}
}

let now = 1000;
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.spyOn(performance, "now").mockImplementation(() => now);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  report = undefined;
  now = 1000;
  document.body.innerHTML = "";
});

/** A game with its map area and its notes (one chip button inside), the notes over the area's one marker. */
function build() {
  document.body.innerHTML =
    '<div class="game"><div class="dm-area"><span class="dm-marker"></span></div><div class="move-notes"><button>chip</button></div></div>';
  const area = document.querySelector<HTMLElement>(".dm-area")!;
  const notes = document.querySelector<HTMLElement>(".move-notes")!;
  const chip = notes.querySelector("button")!;
  const rect = (left: number, right: number): DOMRect =>
    ({ left, right, top: 0, bottom: 50, width: right - left }) as DOMRect;
  area.querySelector(".dm-marker")!.getBoundingClientRect = () => rect(150, 250);
  notes.getBoundingClientRect = () => rect(100, 200);
  const made = { resize: vi.fn(), aimed: () => "east", isWhole: () => false } as unknown as MapControl;
  const shown = vi.fn();
  const stop = watchNotes(area, made, { current: shown });
  const taps = vi.fn();
  chip.addEventListener("click", taps);
  chip.addEventListener("pointerdown", taps);
  return { area, notes, chip, made, shown, stop, taps };
}

/** Puts a new note into the notes, counting the taps it gets, and lets the observer see it. */
async function addNote(notes: HTMLElement, taps: () => void, wrap = false): Promise<HTMLElement> {
  const note = document.createElement("button");
  note.textContent = "new note";
  note.addEventListener("click", taps);
  note.addEventListener("pointerdown", taps);
  if (wrap) {
    const box = document.createElement("div");
    box.append(note);
    notes.append(box);
  } else notes.append(note);
  await Promise.resolve();
  return note;
}

const tap = (el: Element): void => {
  el.dispatchEvent(new Event("pointerdown", { bubbles: true, cancelable: true }));
  el.dispatchEvent(new Event("click", { bubbles: true, cancelable: true }));
};

describe("watching the move's notes in a real tree", () => {
  it("finds the notes beside the map by the real selector and frames the aimed region when they grow over a country", () => {
    const { made, shown } = build();
    report?.([{ contentRect: { height: 40 } }]);
    report?.([{ contentRect: { height: 80 } }]);
    expect((made.resize as ReturnType<typeof vi.fn>).mock.calls).toHaveLength(1);
    expect(shown).toHaveBeenCalledWith("east");
  });

  it("counts a country under the lasting chips' row, not one under the rest of their dock (#1106)", () => {
    const { area, notes, made } = build();
    notes.className = "lasting-dock";
    const chip = notes.querySelector("button")!;
    const shown = vi.fn();
    watchNotes(area, made, { current: shown });
    const grow = (): void => [40, 80].forEach((height) => report?.([{ contentRect: { height } }]));
    const at = (left: number, right: number) => (): DOMRect =>
      ({ left, right, top: 0, bottom: 50, width: right - left }) as DOMRect;
    chip.getBoundingClientRect = at(100, 140);
    grow();
    expect(shown).not.toHaveBeenCalled();
    chip.getBoundingClientRect = at(100, 160);
    grow();
    expect(shown).toHaveBeenCalledWith("east");
  });

  it("a tap on a note that was added a moment ago does nothing", async () => {
    const { notes, taps } = build();
    const note = await addNote(notes, taps);
    now += NOTES_TAP_GUARD_MS - 1;
    tap(note);
    expect(taps).not.toHaveBeenCalled();
  });

  it("a tap on a chip that came back into the row a moment ago does nothing; one that stood there counts (#1106)", async () => {
    const { notes, chip, taps } = build();
    chip.dataset["out"] = "true";
    await Promise.resolve();
    delete chip.dataset["out"];
    await Promise.resolve();
    now += NOTES_TAP_GUARD_MS - 1;
    tap(chip);
    expect(taps).not.toHaveBeenCalled();
    now += 2;
    tap(notes.querySelector("button")!);
    expect(taps).toHaveBeenCalledTimes(2);
  });

  it("a tap on something inside a note that was added a moment ago does nothing", async () => {
    const { notes, taps } = build();
    const note = await addNote(notes, taps, true);
    tap(note);
    expect(taps).not.toHaveBeenCalled();
  });

  it("a tap on a note counts once the guard time has passed", async () => {
    const { notes, taps } = build();
    const note = await addNote(notes, taps);
    now += NOTES_TAP_GUARD_MS + 1;
    tap(note);
    expect(taps).toHaveBeenCalledTimes(2);
  });

  it("a chip that was already there is tapped at once, whatever else changes in the notes", async () => {
    const { notes, chip, taps } = build();
    await addNote(notes, () => {});
    notes.append(document.createTextNode(" more"));
    await Promise.resolve();
    tap(chip);
    expect(taps).toHaveBeenCalledTimes(2);
  });

  it("a chip put back in place of itself keeps its age, so a tap on it right then counts", async () => {
    const { chip, taps } = build();
    const again = chip.cloneNode(true) as HTMLElement;
    again.addEventListener("click", taps);
    chip.replaceWith(again);
    await Promise.resolve();
    tap(again);
    expect(taps).toHaveBeenCalledOnce();
  });

  it("a note replaced by one that reads differently is new, so a tap on it right then does nothing", async () => {
    const { notes, chip, taps } = build();
    const other = document.createElement("button");
    other.textContent = "another chip";
    other.addEventListener("click", taps);
    chip.replaceWith(other);
    await Promise.resolve();
    tap(other);
    expect(taps).not.toHaveBeenCalled();
    expect(notes.contains(other)).toBe(true);
  });

  it("the guard goes when watching stops", async () => {
    const { notes, stop, taps } = build();
    const note = await addNote(notes, taps);
    stop();
    tap(note);
    expect(taps).toHaveBeenCalledTimes(2);
  });
});
