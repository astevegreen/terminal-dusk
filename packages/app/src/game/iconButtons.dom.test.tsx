// @vitest-environment happy-dom
// Every icon button of the game screen has an SVG icon and a screen-reader name (#778; docs/design/screen-layout.md),
// and nothing on the screen draws an icon with a text character. The icon buttons are the ones with no word of their
// own: the menu, the log and the region header's arrows.
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { GameScreen } from "./GameScreen.tsx";
import { baseFrame, withMap } from "./test/mapFixture.ts";

let page: HTMLElement;
let root: Root;

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  page = document.body.appendChild(document.createElement("div"));
  root = createRoot(page);
  await act(async () =>
    root.render(
      <GameScreen
        frame={{ ...withMap(baseFrame()), decision: null }}
        log={["first"]}
        era={null}
        label={cardName}
        question={cardQuestion}
        affiliation={cardAffiliation}
        onAnswer={() => {}}
      />,
    ),
  );
});

afterEach(async () => {
  await act(async () => root.unmount());
  page.remove();
  vi.unstubAllGlobals();
});

/** What a screen reader says for a button: its label, else the words in it that are not hidden. */
const nameOf = (button: Element): string =>
  (
    button.getAttribute("aria-label") ??
    [...button.querySelectorAll("*")].reduce(
      (text, el) => (el.closest("[aria-hidden='true']") === null ? text : text.replace(el.textContent ?? "", "")),
      button.textContent ?? "",
    )
  ).trim();

describe("the icon buttons", () => {
  it("are found, so the checks below see the real screen", () => {
    const icons = [...page.querySelectorAll("button")].filter((b) => b.querySelector("svg") !== null);
    expect(icons.length).toBeGreaterThanOrEqual(4);
  });

  it("each draw an SVG icon and have a screen-reader name", () => {
    for (const button of page.querySelectorAll("button")) {
      const words = [...button.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? "").trim() !== "");
      const svg = button.querySelector("svg");
      const label = `${button.className || button.outerHTML.slice(0, 60)}`;
      expect(nameOf(button), label).not.toBe("");
      if (!words && !button.querySelector(":scope > span:not([aria-hidden])")) {
        expect(svg, `${label} has no SVG`).not.toBeNull();
      }
      if (svg !== null) {
        expect(svg.getAttribute("aria-hidden"), label).toBe("true");
        expect(svg.getAttribute("focusable"), label).toBe("false");
      }
    }
  });

  it("include the region header's arrows, the log's tick and the battleground mark as SVG, not text characters", () => {
    for (const label of ["Previous region", "Next region"])
      expect(page.querySelector(`button[aria-label="${label}"] svg`), label).not.toBeNull();
    const text = page.textContent ?? "";
    expect(text).not.toMatch(/[‹›◆←-⇿]/);
  });
});
