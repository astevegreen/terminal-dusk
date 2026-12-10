// GameScreen as a spectator, its decision region, a finished game and its screen-reader support (split from
// GameScreen.test.tsx, which covers the page for a side).
import type { Frame } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { buttonsOf } from "../testMode/promptTree.ts";
import { hasTag, tagAt } from "../test/html.ts";
import { GameScreen } from "./GameScreen.tsx";
import { expectAll, frameFor, html, over, props, withPublic } from "./test/gameScreenFixture.tsx";

/**
 * The Decision region's html, up to the bottom edge after it (the banner sits just above the hand strip since L7,
 * #487). The frames are on the test map (issue #366), whose region buttons (zoom, for every viewer) are elsewhere on
 * the screen, so button checks look here.
 */
const decisionOf = (out: string): string => {
  const start = out.indexOf('data-testid="decision"');
  const end = out.indexOf('<div class="game-bottom"', start);
  if (start < 0 || end < 0) throw new Error("no Decision region");
  return out.slice(start, end);
};

describe("GameScreen for a spectator", () => {
  const out = html(frameFor("spectator"), { onAnswer: () => {} });
  it("shows two hand counts, no opponent region and Game active", () => {
    expectAll(out, ["Spectating", '<span data-side="lio">LIO 7</span><span data-side="sae">SAE 7</span>']);
    expect(out).not.toContain('data-testid="opponent"');
    expect(out).toContain("Game active");
  });
  it("shows no card ids, and no question or answer button, since it can answer nothing (#770)", () => {
    expect(out).not.toMatch(/\bt\d+\b/);
    // The rivals' moves show as log lines; #771 names whose move it is in the thin banner.
    expect(out).not.toContain("pick an opening card");
    expect(decisionOf(out)).not.toContain("<button");
  });
});

describe("the decision region", () => {
  it("shows buttons that call onAnswer", () => {
    const answers: unknown[] = [];
    const buttons = buttonsOf(<GameScreen {...props(frameFor("lio"), { onAnswer: (v) => answers.push(v) })} />);
    expect(buttons.length).toBeGreaterThan(0);
    buttons[0]?.click();
    expect(answers).toHaveLength(1);
    // The first button pressed is the decision's (the opening pick), not a map region's zoom button.
    expect(answers[0]).toMatchObject({ kind: "chooseCard" });
  });
  it("gives the yes/no prompt the frame's stack, so it names the asking card and its question", () => {
    const yesNo = { id: "d9", side: "sae" as const, kind: "yesNo" as const, options: {} };
    const asking: Frame = {
      ...withPublic(frameFor("sae"), {
        pending: [yesNo],
        stack: [{ kind: "program", source: "t2", steps: [], next: 0, vars: [] }],
      }),
      decision: yesNo,
    };
    const question = (card: string) => (card === "t2" ? "Hold the line?" : undefined);
    const onAnswer = () => {};
    expect(html(asking, { question, onAnswer })).toContain("SAE, Test card 2: Hold the line?");
    expect(html(asking, { onAnswer })).toContain("SAE: yes or no?");
  });
  it("shows the refusal code when refusal is set, and nothing when it is not", () => {
    expect(html(frameFor("lio"), { refusal: "stale_seq" })).toContain("Refused: stale_seq");
    expect(html(frameFor("lio"), { refusal: null })).not.toContain("Refused");
  });
});

describe("a game that is over", () => {
  it("names the winner as LIO or SAE and says why in words", () => {
    expect(html(over("sae", "turnLimitReached"))).toContain("Game over: SAE, the last turn ended");
    expect(html(over("lio", "resigned"))).toContain("Game over: LIO, the other side resigned");
    expect(html(over("lio", "timeout"))).toContain("Game over: LIO, time ran out");
  });
  it("says no winner for a tie", () => {
    expect(html(over(null, "turnLimitReached"))).toContain("Game over: no winner, the last turn ended");
  });
  it("shows a reason it has no words for as it is", () => {
    expect(html(over("sae"))).toContain("Game over: SAE, turns ran out");
  });
});

describe("screen-reader support", () => {
  const out = html(frameFor("lio"), { log: ["first", "second"] });
  it("puts only the state text in a polite live region (role=status)", () => {
    const status = (text: string) => `<output class="sr-only">${text}</output>`;
    expect(out).toContain(status("Your decision"));
    expect(html({ ...frameFor("lio"), decision: null })).toContain(status("Waiting for the other side"));
    expect(html(over("sae"))).toContain(status("Game over: SAE, turns ran out"));
    expect(out.match(/<output/g)).toHaveLength(1);
    expect(out).toContain('<span class="sr-only">You play LIO (Liberal International Order)</span>');
  });
  it("announces the refusal as an alert, keeping its <output> and its Refused: text", () => {
    const refused = html(frameFor("lio"), { refusal: "stale_seq" });
    const at = tagAt(refused, "output", { role: "alert" });
    expect(at).toBeGreaterThanOrEqual(0);
    expect(refused.slice(at)).toMatch(/^<output[^>]*>Refused: stale_seq<\/output>/);
  });
  it("gives the log section role=log and name Log, and keeps its <ol> a list, the newest last", () => {
    expect(hasTag(out, "section", { "aria-label": "Log", "data-testid": "log", class: "game-log", role: "log" })).toBe(
      true,
    );
    const list = tagAt(out, "ol", { "aria-label": "Log entries", tabindex: "0" });
    expect(list).toBeGreaterThanOrEqual(0);
    expect(out.slice(list)).toMatch(/^<ol[^>]*><li>first<\/li><li>second<\/li><\/ol>/);
  });
  it("marks a game with no map, so its empty map box takes only a line, and leaves a map game unmarked", () => {
    const lio = frameFor("lio");
    const noMap = { ...lio.view.public };
    delete noMap.map;
    expect(
      hasTag(html({ ...lio, view: { ...lio.view, public: noMap } }), "div", {
        class: "game game-no-map",
        "data-theme": "terminal",
      }),
    ).toBe(true);
    expect(hasTag(out, "div", { class: "game", "data-theme": "terminal" })).toBe(true);
  });
  it("lets the keyboard reach each scrolling element, each with a name", () => {
    // The strip's cards scroll sideways only on a screen too narrow for them (#774); its chips take the keyboard, so
    // neither the strip nor the cards' box needs a tabindex.
    const hand = tagAt(out, "section", { "aria-label": "Your hand", "data-testid": "hand", class: "game-strip" });
    expect(hand).toBeGreaterThanOrEqual(0);
    expect(/^<section[^>]*>/.exec(out.slice(hand))?.[0]).not.toContain("tabindex");
    expect(hasTag(out, "div", { role: "toolbar", "aria-label": "Your cards", class: "strip-items" })).toBe(true);
    // The cards' own box, which can scroll, is inside that named toolbar.
    expect(out).toContain('aria-label="Your cards" class="strip-items"><div class="strip-cards">');
    expect(
      hasTag(out, "section", { "aria-label": "Map", "data-testid": "map-area", class: "game-map", tabindex: "0" }),
    ).toBe(true);
    expect(hasTag(out, "ol", { "aria-label": "Log entries", tabindex: "0" })).toBe(true);
    expect(hasTag(out, "section", { class: "game-details-body", "aria-label": "Details", tabindex: "0" })).toBe(true);
  });
  it("names the group of answers above the hand by the question in the thin banner, whose id it alone has", () => {
    const yesNo = { id: "d9", side: "lio" as const, kind: "yesNo" as const, options: {} };
    const asked = html({ ...frameFor("lio"), decision: yesNo }, { onAnswer: () => {} });
    const by = /<section[^>]*aria-labelledby="([^"]+)"[^>]*class="decision-answers decision-card"/.exec(asked)?.[1];
    expect(by).toBeDefined();
    expect(asked.split(`id="${by}"`)).toHaveLength(2);
    expect(asked.indexOf(`id="${by}"`)).toBeLessThan(asked.indexOf('data-testid="map-area"'));
    // A spectator is asked nothing, so no question id can clash.
    expect(html(frameFor("spectator"))).not.toContain("aria-labelledby");
  });
});
