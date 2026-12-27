// The centred status strip and the thin banner (#770, docs/design/screen-layout.md): what each holds and in which
// order, from a server render. What opens and closes, and the banner's 4 second line, are in panels.dom.test.tsx;
// sizes and places are in e2e/statusStrip.e2e.ts.
import type { Decision } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TAP_A_CARD, TAP_A_COUNTRY } from "../promptChoices.tsx";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { buttonsOf } from "../testMode/promptTree.ts";
import { tagAt } from "../test/html.ts";
import { GameScreen } from "./GameScreen.tsx";
import type { GameScreenProps } from "./GameScreen.tsx";
import { baseFrame, withMap } from "./test/mapFixture.ts";

const frame = (): Frame => withMap(baseFrame());
/** The test mode's own map, which has scoring (a track that ends at 20), with this score and Escalation. */
const scored = (score: number, escalation = 2): Frame => {
  const base = baseFrame();
  return { ...base, view: { ...base.view, public: { ...base.view.public, score, escalation, era: "era-1" } } };
};
const asking = (decision: Decision): Frame => ({ ...frame(), decision });
const props = (shown: Frame, extra: Partial<GameScreenProps> = {}): GameScreenProps => ({
  frame: shown,
  log: [],
  era: null,
  label: cardName,
  question: cardQuestion,
  affiliation: cardAffiliation,
  ...extra,
});
const html = (shown: Frame, extra: Partial<GameScreenProps> = {}): string =>
  renderToString(<GameScreen {...props(shown, extra)} />);
const answerable = (decision: Decision, extra: Partial<GameScreenProps> = {}): string =>
  html(asking(decision), { onAnswer: () => {}, ...extra });

/** The html from the first `<tag>` holding `attrs` up to the first `<next>` holding `nextAttrs`. */
function between(out: string, from: [string, Record<string, string>], to: [string, Record<string, string>]): string {
  const start = tagAt(out, from[0], from[1]);
  const end = tagAt(out, to[0], to[1]);
  if (start < 0 || end <= start) throw new Error(`no part from ${from[0]} to ${to[0]}`);
  return out.slice(start, end);
}
const stripOf = (out: string): string =>
  between(out, ["div", { class: "game-top" }], ["section", { "data-testid": "prompt" }]);
const promptOf = (out: string): string =>
  between(out, ["section", { "data-testid": "prompt" }], ["dialog", { class: "game-drawer" }]);
const answersOf = (out: string): string =>
  between(out, ["section", { "data-testid": "decision" }], ["div", { class: "game-bottom" }]);
const menuOf = (out: string): string =>
  between(out, ["div", { class: "game-menu-body" }], ["span", { class: "side-chip", "data-side": "lio" }]);
const inOrder = (at: number[]): void => {
  expect(at.every((i) => i >= 0)).toBe(true);
  expect(at).toEqual(at.toSorted((a, b) => a - b));
};

describe("1. the strip reads: menu, LIO's side, turn and era, score track, Escalation, SAE's side", () => {
  const strip = stripOf(html(scored(-2)));
  it("holds them in that order, in a left, a centred middle and a right group", () => {
    inOrder([
      tagAt(strip, "div", { class: "strip-left" }),
      tagAt(strip, "button", { class: "game-menu-button", "aria-label": "Menu" }),
      tagAt(strip, "span", { class: "side-chip", "data-side": "lio" }),
      tagAt(strip, "div", { class: "strip-middle" }),
      tagAt(strip, "section", { "data-testid": "status-bar" }),
      strip.indexOf("Turn 1/2"),
      strip.indexOf("Era 1"),
      tagAt(strip, "div", { role: "meter", "aria-label": "Score track" }),
      tagAt(strip, "p", { class: "track-escalation" }),
      tagAt(strip, "div", { class: "strip-right" }),
      tagAt(strip, "span", { class: "side-chip", "data-side": "sae" }),
    ]);
  });
  it("marks the viewer's own chip with You, and neither for a spectator", () => {
    // The fixture's frame is the turn's lead card, so both sides are to move, and each chip says so to a screen
    // reader (#771).
    expect(strip).toMatch(
      /data-side="lio" data-to-move="true"><b>LIO<\/b><span class="side-chip-you">You<\/span><span class="sr-only">, to move<\/span>/,
    );
    expect(strip).toMatch(
      /data-side="sae" data-to-move="true"><b>SAE<\/b><span class="sr-only">, to move<\/span><\/span>/,
    );
    const watcher = stripOf(html({ ...scored(0), viewer: "spectator", decision: null }));
    expect(watcher).not.toContain("side-chip-you");
  });
  it("labels the score in short, and says at what score the game ends", () => {
    expect(strip).toContain("LIO +2");
    expect(strip).toContain("20 at either end wins");
    expect(stripOf(html(scored(3)))).toContain("SAE +3");
    expect(stripOf(html(scored(0)))).toContain(">Even<");
  });
  it("shows Escalation as a level with as many segments lit as its number, of 6, and none at 0", () => {
    expect(strip).toContain("Esc 2");
    expect(strip).toContain("Escalation 2: Unstable Peace");
    const base = scored(0);
    const at = (escalation: number): (string | undefined)[] =>
      [
        ...stripOf(html({ ...base, view: { ...base.view, public: { ...base.view.public, escalation } } })).matchAll(
          /class="esc-segment" data-on="(true|false)"/g,
        ),
      ].map((m) => m[1]);
    for (const level of [0, 2, 6])
      expect(at(level), `Escalation ${level}`).toEqual(Array.from({ length: 6 }, (_, i) => String(i < level)));
  });
});

describe("2. nothing the top bar showed is lost", () => {
  const out = html(scored(-2), { onAnswer: () => {} });
  const strip = stripOf(out);
  it("keeps the whole sentences in the strip for a screen reader", () => {
    for (const text of [
      "You play LIO (Liberal International Order)",
      "Turn 1 of 2",
      "Plays this turn: 0 of 4",
      "The Thaw (Era 1, 1991–2001)",
      '<output class="sr-only">',
      "Your decision",
      "LIO wins at LIO 20",
      "SAE wins at SAE 20",
      "Score: LIO 2",
      "Escalation 2 of 6: Unstable Peace. Closed: ",
    ])
      expect(strip, text).toContain(text);
    expect(out.match(/<output/g)).toHaveLength(1);
  });
  it("puts what a phone's strip cannot show on one line at the top of Details", () => {
    const line = /<p class="game-this-game">([^<]*)<\/p>/.exec(out)?.[1] ?? "";
    expect(line).toContain("You play LIO");
    expect(line).toContain("Plays this turn: 0 of 4");
    expect(line).toContain("20 at either end wins");
    expect(line).toContain("Escalation: Unstable Peace");
    expect(line).toContain("Closed: ");
    expect(out.indexOf("game-this-game")).toBeLessThan(out.indexOf('data-testid="opponent"'));
  });
  it("shows in Details whose move it is, which the top bar said in words", () => {
    const lineOf = (shown: Frame): string => /<p class="game-this-game">([^<]*)<\/p>/.exec(html(shown))?.[1] ?? "";
    expect(lineOf(scored(0))).toContain("Your decision");
    expect(lineOf({ ...scored(0), decision: null })).toContain("Waiting for the other side");
  });
});

describe("3. the page's own items leave the strip", () => {
  const out = html(frame(), {
    menu: <button type="button">Back</button>,
    alert: <p role="alert">AI refused: nope</p>,
    foot: <nav aria-label="Replay controls">steps</nav>,
  });
  it("puts them in the menu, after Details", () => {
    const menu = menuOf(out);
    inOrder([tagAt(menu, "button", { class: "game-details-button" }), menu.indexOf(">Back</button>")]);
    expect(out.indexOf(">Back</button>")).toBe(out.indexOf(menu) + menu.indexOf(">Back</button>"));
  });
  it("shows the page's alert in the thin banner, not in the strip", () => {
    expect(promptOf(out)).toContain("AI refused: nope");
    expect(stripOf(out)).not.toContain("AI refused");
  });
  it("puts a replay's step controls at the bottom edge, before the strip with the counts and Mute", () => {
    const bottom = out.slice(tagAt(out, "div", { class: "game-bottom" }));
    inOrder([bottom.indexOf('aria-label="Replay controls"'), bottom.indexOf('data-testid="hand"')]);
    expect(stripOf(out)).not.toContain("Replay controls");
  });
  it("lets the test walkers still reach the page's items", () => {
    const pressed: string[] = [];
    const back = (
      <button type="button" onClick={() => pressed.push("back")}>
        Back
      </button>
    );
    const next = (
      <button type="button" onClick={() => pressed.push("next")}>
        Next
      </button>
    );
    const buttons = buttonsOf(<GameScreen {...props(frame(), { menu: back, foot: next })} />);
    buttons.find((b) => b.text === "Back")?.click();
    buttons.find((b) => b.text === "Next")?.click();
    expect(pressed).toEqual(["back", "next"]);
  });
});

const side = "lio" as const;
const QUESTIONS: readonly { decision: Decision; question: string; buttons: string[]; hint?: string }[] = [
  { decision: { id: "d9", side, kind: "yesNo", options: {} }, question: "LIO: yes or no?", buttons: ["Yes", "No"] },
  {
    decision: { id: "d9", side, kind: "chooseCard", options: { from: "hand" } },
    question: "LIO: pick a lead card",
    buttons: [],
    hint: TAP_A_CARD,
  },
  {
    decision: {
      id: "d9",
      side,
      kind: "playCardAs",
      options: { from: "hand", uses: { own: ["event", "points"], rival: ["points"], neutral: ["points"] } },
    },
    question: "LIO: play a card for its event or its points",
    buttons: [],
    hint: TAP_A_CARD,
  },
  {
    decision: { id: "d9", side, kind: "rivalEventOrder", options: {} },
    question: "before or after your points?",
    buttons: ["Event first", "Points first"],
  },
  {
    decision: { id: "d9", side, kind: "discardCards", options: { from: "hand", count: 1 } },
    question: "LIO: discard 1 card from your hand",
    buttons: [],
    hint: TAP_A_CARD,
  },
  {
    decision: { id: "d9", side, kind: "placeInfluence", options: { points: 3, countries: ["w2", "e1"] } },
    question: "LIO: place 1 influence (3 points left)",
    buttons: [],
    hint: TAP_A_COUNTRY,
  },
  {
    decision: {
      id: "d9",
      side,
      kind: "chooseAction",
      options: { points: 2, actions: ["place", "intervene"], targets: ["e2"] },
    },
    question: "LIO: spend all 2 points on one action",
    buttons: ["Place influence"],
    hint: TAP_A_COUNTRY,
  },
  {
    decision: { id: "d9", side, kind: "realign", options: { attempts: 2, targets: ["w3"] } },
    question: "LIO: realign (2 attempts left)",
    buttons: ["Stop realigning"],
    hint: TAP_A_COUNTRY,
  },
  {
    decision: {
      id: "d9",
      side,
      kind: "extraPlay",
      options: { from: "hand", uses: { own: ["points"], rival: ["points"], neutral: ["points"] } },
    },
    question: "LIO: Hypersonics extra play, or pass",
    buttons: ["Pass"],
    hint: TAP_A_CARD,
  },
];

describe("4. every kind of decision asks in the thin banner", () => {
  for (const { decision, question, buttons, hint } of QUESTIONS) {
    it(`${decision.kind}: the question is in the banner, its other answers stay above the hand`, () => {
      const out = answerable(decision);
      const banner = promptOf(out);
      const asked = /<span id="decision-d9-question">([^<]*)<\/span>/.exec(banner)?.[1] ?? "";
      expect(asked.toLowerCase()).toContain(question.toLowerCase());
      if (hint !== undefined) expect(banner).toContain(hint);
      expect(banner).not.toContain('<button type="button" style');
      const answers = answersOf(out);
      for (const text of buttons) expect(answers).toMatch(new RegExp(`<button[^>]*>${text}</button>`));
      // The big card (a yes/no) repeats the question for the eye, hidden from a screen reader (#776); nowhere else.
      const apart = answers.replace(/<p class="decision-card-question"[^>]*>[^<]*<\/p>/, "");
      expect(apart).not.toContain(asked);
      if (buttons.length > 0) expect(answers).toContain('aria-labelledby="decision-d9-question"');
      else expect(answers).not.toContain("<button");
    });
  }
  it("shows a refused answer's alert in the banner, and drops it with the next frame that has none", () => {
    const decision = QUESTIONS[0]!.decision;
    expect(promptOf(answerable(decision, { refusal: "too dear" }))).toMatch(
      /<output role="alert">Refused: too dear<\/output>/,
    );
    expect(answerable(decision, { refusal: null })).not.toContain("Refused");
  });
  it("draws no question for a decision this screen cannot answer: the rival's, or a spectator's", () => {
    const out = html(asking(QUESTIONS[0]!.decision));
    expect(out).not.toContain("decision-d9-question");
    expect(answersOf(out)).not.toContain("<button");
  });
  it("keeps the result in the banner once the game is over", () => {
    const base = frame();
    const over: Frame = {
      ...base,
      decision: null,
      view: {
        ...base.view,
        public: { ...base.view.public, status: { kind: "over", winner: "sae", reason: "timeout" } },
      },
    };
    // The last move's line shows first, for 4 seconds (panels.dom.test.tsx); with none, the result is there at once.
    expect(promptOf(html(over, { log: [] }))).toContain("Game over: SAE, time ran out");
  });
});

describe("5. between prompts the banner shows the newest log line", () => {
  it("shows it word for word, as a button that opens the log", () => {
    const banner = promptOf(html({ ...frame(), decision: null }, { log: ["first", '<b>"x"</b> & y'] }));
    expect(banner).toContain("&lt;b&gt;&quot;x&quot;&lt;/b&gt; &amp; y");
    expect(banner).not.toContain("first");
    expect(tagAt(banner, "button", { class: "game-ticker", "data-testid": "ticker", type: "button" })).toBeGreaterThan(
      -1,
    );
  });
  it("shows no line while a prompt waits, nor before anything has happened", () => {
    expect(answerable(QUESTIONS[0]!.decision, { log: ["first"] })).not.toContain('data-testid="ticker"');
    expect(html({ ...frame(), decision: null })).not.toContain('data-testid="ticker"');
  });
});

describe("6. the Log button is on the hand strip, and Details opens from the menu", () => {
  const out = html(frame(), { log: ["first"] });
  it("takes the ticker out of the strip", () => {
    expect(stripOf(out)).not.toContain("game-ticker");
  });
  it("ends the hand strip with an icon button named Log", () => {
    const hand = out.slice(tagAt(out, "section", { "data-testid": "hand" }));
    const at = tagAt(hand, "button", { class: "game-log-button", "aria-label": "Log", type: "button" });
    expect(at).toBeGreaterThan(tagAt(hand, "p", { class: "strip-counts" }));
    expect(hand.slice(at)).toMatch(/^<button[^>]*><svg[^>]*aria-hidden="true"/);
  });
  it("offers Details in the menu and nowhere in the strip outside it", () => {
    expect(menuOf(out)).toContain("game-details-button");
    expect(out.match(/game-details-button/g)).toHaveLength(1);
  });
});

describe("7. the menu is a button and a block that starts closed", () => {
  const out = html(frame(), { menu: <p>A note</p> });
  it("says it is closed and names what it opens", () => {
    expect(out).not.toContain("<details");
    const button = /<button[^>]*class="game-menu-button"[^>]*>/.exec(out)?.[0] ?? "";
    expect(button).toContain('aria-expanded="false"');
    const controls = /aria-controls="([^"]+)"/.exec(button)?.[1] ?? "none";
    const body = /<div[^>]*class="game-menu-body"[^>]*>/.exec(out)?.[0] ?? "";
    expect(body).toContain(`id="${controls}"`);
    expect(body).toMatch(/\shidden=""/);
  });
});
