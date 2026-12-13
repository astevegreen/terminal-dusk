// @vitest-environment happy-dom
// The coach's words fade at their bottom edge while there is more to scroll to, and not otherwise (audit G1).
// happy-dom lays nothing out, so the scrolling box's sizes are set by the test.
import { TUTORIAL_LESSONS } from "@terminal-dusk/host";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeGame, setScreen } from "./test/fakeGame.ts";
import { TutorialCoach } from "./TutorialCoach.tsx";
import { NO_COACHING } from "./tutorialMatch.ts";

let page: HTMLElement;
let root: Root;
let host: HTMLElement;
/** The sizes the words box is given: its own height, how tall its words are, and how far it is scrolled. */
const sizes = { client: 100, scroll: 100, top: 0 };

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  setScreen(844, 390);
  for (const [name, key] of [
    ["clientHeight", "client"],
    ["scrollHeight", "scroll"],
    ["scrollTop", "top"],
  ] as const) {
    vi.spyOn(HTMLElement.prototype, name, "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("tutorial-coach-body") ? sizes[key] : 0;
    });
  }
  page = document.body.appendChild(document.createElement("main"));
  host = page.appendChild(document.createElement("div"));
  fakeGame(page);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  page.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const show = (): Promise<void> =>
  act(async () =>
    root.render(
      <TutorialCoach
        lesson={TUTORIAL_LESSONS[0]!}
        coaching={{ ...NO_COACHING, text: "Say", chapter: "One", style: "coach", piece: null, step: "0:0" }}
      />,
    ),
  );
const cue = (): string | undefined => host.querySelector<HTMLElement>(".tutorial-coach-body")!.dataset.more;
const scrollTo = (top: number): Promise<void> =>
  act(async () => {
    sizes.top = top;
    host.querySelector(".tutorial-coach-body")!.dispatchEvent(new Event("scroll"));
  });

describe("the scroll cue on the coach's words", () => {
  it("shows when the words are taller than the box", async () => {
    Object.assign(sizes, { client: 100, scroll: 260, top: 0 });
    await show();
    expect(cue()).toBe("true");
  });

  it("is hidden when the words fit", async () => {
    Object.assign(sizes, { client: 100, scroll: 100, top: 0 });
    await show();
    expect(cue()).toBe("false");
  });

  it("goes once the words are scrolled to the end, and comes back when scrolled up", async () => {
    Object.assign(sizes, { client: 100, scroll: 260, top: 0 });
    await show();
    await scrollTo(150);
    expect(cue()).toBe("true");
    await scrollTo(160);
    expect(cue()).toBe("false");
    await scrollTo(40);
    expect(cue()).toBe("true");
  });
});
