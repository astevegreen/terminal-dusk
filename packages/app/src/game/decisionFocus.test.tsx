import type { Decision } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { createTestSession } from "../testMode/session.ts";
import {
  ANY_CHIP,
  FIRST_CHOICE,
  FocusingGameScreen,
  MAP_CHOICE,
  STRIP_CHIP,
  applyDecisionFocus,
  shouldFocusDecision,
} from "./decisionFocus.tsx";
import { LIST_CHOICE_HELD } from "./decisionFocusRule.ts";
import type { FocusRoot } from "./decisionFocus.tsx";
import { GameScreen } from "./GameScreen.tsx";
import type { GameScreenProps } from "./GameScreen.tsx";

const decision = (id: string): Decision => ({ id, side: "lio", kind: "yesNo", options: {} });

describe("the move-focus rule", () => {
  it("moves focus to the first decision on mount (previous id null)", () => {
    expect(shouldFocusDecision(null, decision("d1"), true)).toBe(true);
  });
  it("moves focus to a decision with a new id", () => {
    expect(shouldFocusDecision("d1", decision("d2"), true)).toBe(true);
  });
  it("keeps focus where it is for the same decision again (a refusal or a re-render)", () => {
    expect(shouldFocusDecision("d1", decision("d1"), true)).toBe(false);
  });
  it("does nothing when no decision is waiting", () => {
    expect(shouldFocusDecision("d1", null, true)).toBe(false);
    expect(shouldFocusDecision(null, null, true)).toBe(false);
  });
  it("never moves focus on a read-only screen", () => {
    expect(shouldFocusDecision(null, decision("d1"), false)).toBe(false);
    expect(shouldFocusDecision("d1", decision("d2"), false)).toBe(false);
  });
});

/** A stand-in page that records which selector was asked for and whether its button got focus. */
const fakeRoot = () => {
  const seen = { selectors: [] as string[], focused: 0 };
  const root: FocusRoot = {
    querySelector: (selector) => {
      seen.selectors.push(selector);
      return { focus: () => (seen.focused += 1) };
    },
  };
  return { root, seen };
};

describe("applying the rule", () => {
  it("focuses the decision's first button for a new decision and remembers its id", () => {
    const { root, seen } = fakeRoot();
    expect(applyDecisionFocus(null, decision("d1"), true, root)).toBe("d1");
    expect(seen).toEqual({ selectors: [FIRST_CHOICE], focused: 1 });
  });
  it("leaves focus on the pressed button after a refusal (same id)", () => {
    const { root, seen } = fakeRoot();
    expect(applyDecisionFocus("d1", decision("d1"), true, root)).toBe("d1");
    expect(seen.focused).toBe(0);
  });
  it("remembers null when no decision waits, so the next one gets focus", () => {
    const { root, seen } = fakeRoot();
    expect(applyDecisionFocus("d1", null, true, root)).toBeNull();
    expect(applyDecisionFocus(null, decision("d2"), true, root)).toBe("d2");
    expect(seen.focused).toBe(1);
  });
  it("does not focus on a read-only screen, and copes with no root yet", () => {
    const { root, seen } = fakeRoot();
    expect(applyDecisionFocus(null, decision("d1"), false, root)).toBe("d1");
    expect(seen.focused).toBe(0);
    expect(applyDecisionFocus(null, decision("d1"), true, null)).toBe("d1");
  });
});

const frameFor = (viewer: "lio" | "spectator"): Frame => {
  const session = createTestSession(() => 0);
  session.setViewer(viewer);
  const frame = session.getSnapshot().frame;
  if (!frame) throw new Error("no frame");
  return frame;
};
const props = (frame: Frame): GameScreenProps => ({
  frame,
  log: ["first"],
  era: null,
  label: cardName,
  question: cardQuestion,
  affiliation: cardAffiliation,
  onAnswer: () => {},
});

describe("the focusing wrapper", () => {
  it("draws the same game screen inside a plain div, so nothing looks different", () => {
    const frame = frameFor("lio");
    expect(renderToString(<FocusingGameScreen {...props(frame)} />)).toBe(
      `<div>${renderToString(<GameScreen {...props(frame)} />)}</div>`,
    );
  });
});

describe("tab order", () => {
  const out = renderToString(<GameScreen {...props(frameFor("lio"))} />);
  it("has no positive tabIndex", () => {
    expect(out).not.toMatch(/tabindex="[1-9]/);
    expect(renderToString(<GameScreen {...props(frameFor("spectator"))} />)).not.toMatch(/tabindex="[1-9]/);
  });
  it("puts nothing focusable in the status bar", () => {
    const status = /data-testid="status-bar"[^>]*>(.*?)<\/section>/.exec(out)?.[1] ?? "";
    expect(status).not.toMatch(/<button|<a |<input|tabindex/);
  });
  it("follows reading order: the menu, the newest line, the panels, the map, the answers, the hand strip's chips", () => {
    // With nothing to answer here, the thin banner shows the newest log line.
    const page = renderToString(<GameScreen {...props(frameFor("lio"))} log={["first"]} onAnswer={undefined} />);
    const at = (text: string): number => page.indexOf(text);
    // Details is in the strip's menu and the newest line in the thin banner under the strip (#770), and the two panels
    // they open come right after, so the keyboard reaches an open panel next (opening one also moves the keyboard into
    // it). The map's region buttons (issue #366) come next, as the map does on screen; the decision's region for
    // answers sits between the map and the hand strip (L7, #487; L6, #486). The lead card's choices are on the
    // lifted cards, so that region is empty.
    const marks = [
      at('class="game-details-button"'),
      at('data-testid="ticker"'),
      at('<ol aria-label="Log entries" tabindex="0">'),
      at('aria-label="Game details"'),
      at('<section aria-label="Details" data-testid="details-body" class="game-details-body" tabindex="0">'),
      at('data-testid="map-area"'),
      at('data-testid="decision"'),
      at('data-testid="hand"'),
      at('class="strip-chip"'),
    ];
    for (const mark of marks) expect(mark).toBeGreaterThan(-1);
    expect([...marks].sort((a, b) => a - b)).toEqual(marks);
  });
  it("lets only one chip take Tab, so the arrow keys move along the strip (roving tabindex)", () => {
    const chips = [...out.matchAll(/class="strip-chip"[^>]*tabindex="(-?\d)"/g)].map((m) => m[1]);
    expect(chips.length).toBeGreaterThan(1);
    expect(chips.filter((t) => t === "0")).toHaveLength(1);
    expect(chips[0]).toBe("0");
  });
});

describe("focus for a decision whose choices are on the cards", () => {
  it("falls back to the hand strip's chip when the decision's region has no button", () => {
    const seen: string[] = [];
    let focused = "";
    const root: FocusRoot = {
      querySelector: (selector) => {
        seen.push(selector);
        return selector === STRIP_CHIP ? { focus: () => (focused = selector) } : null;
      },
    };
    applyDecisionFocus(null, decision("d1"), true, root);
    expect(seen).toEqual([FIRST_CHOICE, LIST_CHOICE_HELD, MAP_CHOICE, STRIP_CHIP]);
    expect(focused).toBe(STRIP_CHIP);
  });
  it("goes to the first chip when the keyboard's place in the strip is on a pile's button (#774)", () => {
    const seen: string[] = [];
    let focused = "";
    // With the place on Discard or Removed, no chip takes Tab, so only the any-chip look finds one.
    const root: FocusRoot = {
      querySelector: (selector) => {
        seen.push(selector);
        return selector === ANY_CHIP ? { focus: () => (focused = selector) } : null;
      },
    };
    applyDecisionFocus(null, decision("d1"), true, root);
    expect(seen).toEqual([FIRST_CHOICE, LIST_CHOICE_HELD, MAP_CHOICE, STRIP_CHIP, ANY_CHIP]);
    expect(focused).toBe(ANY_CHIP);
  });
});

describe("focus for a decision whose choices are countries (L7, #487)", () => {
  it("falls back to the first glowing country on the map, before the hand strip, when the banner has no button", () => {
    const seen: string[] = [];
    let focused = "";
    let options: FocusOptions | undefined;
    const root: FocusRoot = {
      querySelector: (selector) => {
        seen.push(selector);
        return selector === STRIP_CHIP || selector === MAP_CHOICE
          ? {
              focus: (given) => {
                focused = selector;
                options = given;
              },
            }
          : null;
      },
    };
    applyDecisionFocus(null, decision("d1"), true, root);
    expect(seen).toEqual([FIRST_CHOICE, LIST_CHOICE_HELD, MAP_CHOICE]);
    expect(focused).toBe(MAP_CHOICE);
    // Without scrolling: only the map's one CSS transform may move the map area (Decision 6).
    expect(options).toEqual({ preventScroll: true });
  });
  it("looks for the glowing countries' buttons in the drawn map and in the List, never a dim country's (#772)", () => {
    // Every country on the drawn map is a button (a dim one opens its details); only a glowing one is a choice.
    expect(MAP_CHOICE).toContain(".dm-marker .dm-pick");
    expect(MAP_CHOICE).not.toContain("dm-tap");
    expect(MAP_CHOICE).toContain(".map-pick");
  });
});
