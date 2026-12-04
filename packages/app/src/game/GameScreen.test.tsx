import type { Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { buttonsOf } from "../testMode/promptTree.ts";
import { createTestSession } from "../testMode/session.ts";
import { hasTag, tagAt } from "../test/html.ts";
import { GameScreen } from "./GameScreen.tsx";
import type { GameScreenProps } from "./GameScreen.tsx";

const frameFor = (viewer: "lio" | "sae" | "spectator"): Frame => {
  const session = createTestSession(() => 0);
  session.setViewer(viewer);
  const frame = session.getSnapshot().frame;
  if (!frame) throw new Error("no frame");
  return frame;
};
const withPublic = (frame: Frame, change: Partial<Frame["view"]["public"]>): Frame => ({
  ...frame,
  view: { ...frame.view, public: { ...frame.view.public, ...change } },
});
const props = (frame: Frame, extra: Partial<GameScreenProps> = {}): GameScreenProps => ({
  frame,
  log: [],
  era: null,
  label: cardName,
  question: cardQuestion,
  affiliation: cardAffiliation,
  ...extra,
});
const html = (frame: Frame, extra: Partial<GameScreenProps> = {}): string =>
  renderToString(<GameScreen {...props(frame, extra)} />);
const over = (winner: Side | null, reason = "turns ran out"): Frame =>
  withPublic(frameFor("lio"), { status: { kind: "over", winner, reason } });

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

/** Every text must appear in the page. */
const expectAll = (out: string, texts: string[]): void => {
  for (const text of texts) expect(out).toContain(text);
};

describe("GameScreen for a side", () => {
  const lio = frameFor("lio");
  const out = html(withPublic(lio, { discard: ["t1", "t2"], inPlay: ["t3"] }), { log: ["first", "second"] });
  it("shows the viewer, the turn line and the plays", () => {
    expectAll(out, ["You play LIO", "Turn 1 of 2", "Plays this turn: 0 of 4", "Your decision"]);
  });
  it("shows the hand in the strip by name in the frame's order, and the opponent's count", () => {
    const names = out
      .split('<span class="strip-chip-name">')
      .slice(1)
      .map((part) =>
        part
          .slice(0, part.indexOf("</span></span>"))
          .replaceAll('<span class="strip-chip-word">', "")
          .replaceAll("</span>", ""),
      );
    expect(names.slice(0, 3)).toEqual(["Test card 1", "Test card 2", "Test card 3"]);
    expect(out).toContain("SAE holds 7 cards");
  });
  it("shows each card's rules text under its name on the lifted card when the game has rules text (#414)", () => {
    const rules = (card: string): string | undefined => (card === "t2" ? undefined : `Rules of ${card}.`);
    const withRules = html(lio, { rules });
    expectAll(withRules, [
      '<span class="hand-card-name">Test card 1</span><span class="lifted-side">LIO card</span></p><p class="hand-card-rules">Rules of t1.</p>',
      '<span class="hand-card-name">Test card 2</span><span class="lifted-side">LIO card</span></p><div class="card-close-row">',
      '<span class="hand-card-name">Test card 3</span><span class="lifted-side">LIO card</span></p><p class="hand-card-rules">Rules of t3.</p>',
    ]);
  });
  it("shows the cards in play and the deck count in Details, and the discard pile only as the strip's button", () => {
    expectAll(out, ["In play: Test card 3", "Deck: 2 cards", 'aria-label="Discard pile, 2 cards"']);
    expect(out).not.toContain("Discard pile: 2 cards");
  });
  it("shows all three Contingency decks, the World deck included, with what is left and the full deck", () => {
    expectAll(out, [
      "LIO: 6 left: 1, 2, 3, 4, 5, 6. Deck: 1, 2, 3, 4, 5, 6",
      "SAE: 6 left: 1, 2, 3, 4, 5, 6. Deck: 1, 2, 3, 4, 5, 6",
      "World: 6 left: 1, 2, 3, 4, 5, 6. Deck: 1, 2, 3, 4, 5, 6",
    ]);
    const used = withPublic(lio, {
      contingency: {
        ...lio.view.public.contingency,
        sae: { cards: [1, 2, 3], left: [2, 3] },
        world: { cards: [1, 2, 3, 4], left: [1, 4] },
      },
    });
    expectAll(html(used), ["SAE: 2 left: 2, 3. Deck: 1, 2, 3", "World: 2 left: 1, 4. Deck: 1, 2, 3, 4"]);
  });
  it("shows the log in the order it arrives, the newest line last (#877)", () => {
    expect(out.indexOf("<li>first</li>")).toBeGreaterThan(-1);
    expect(out.indexOf("<li>first</li>")).toBeLessThan(out.indexOf("<li>second</li>"));
  });
  it("says it waits for the other side when no decision is waiting", () => {
    expect(html({ ...lio, decision: null })).toContain("Waiting for the other side");
  });
  it("names every region", () => {
    for (const id of ["status-bar", "map-area", "hand", "opponent", "this-game", "contingency", "log", "decision"]) {
      expect(out).toContain(`data-testid="${id}"`);
    }
    expect(out).toContain('<section aria-label="Your hand"');
  });
  it("shows the Map area (MapView.test.tsx covers its badges)", () => {
    expect(out).toContain('data-testid="map-area"');
    expect(out).not.toContain("Map: not designed yet");
  });
});

describe("the status strip and its menu (L5, #485; #770)", () => {
  const lio = frameFor("lio");
  it("holds the Menu button, then Details and the page's own items in the menu, then the status and the tracks", () => {
    const out = html(lio, { menu: <button type="button">Back</button> });
    const order = [
      tagAt(out, "div", { class: "game-top" }),
      tagAt(out, "button", { class: "game-menu-button", "aria-label": "Menu" }),
      tagAt(out, "div", { class: "game-menu-body" }),
      tagAt(out, "button", { class: "game-details-button" }),
      out.indexOf(">Back</button>"),
      tagAt(out, "section", { "aria-label": "Status", "data-testid": "status-bar" }),
      out.indexOf('data-testid="tracks"'),
      out.indexOf('data-testid="prompt"'),
      out.indexOf('data-testid="map-area"'),
    ];
    expect(order.every((at) => at >= 0)).toBe(true);
    expect(order).toEqual(order.toSorted((a, b) => a - b));
    expect(/<div[^>]*class="game-menu-body"[^>]*>/.exec(out)?.[0]).toMatch(/\shidden=""/);
  });
  it("holds only Details in the menu when the page gives it nothing", () => {
    const body = /<div[^>]*class="game-menu-body"[^>]*>(.*?)<\/div>/.exec(html(lio))?.[1] ?? "";
    expect(body).toMatch(/^<button[^>]*class="game-details-button"[^>]*>Details<\/button>$/);
  });
});

describe("the newest log line and the log drawer (L9, #489; #770)", () => {
  const out = html(frameFor("lio"), { log: ["first", "second"] });
  it("puts the newest line in the thin banner, under the strip and before the map", () => {
    const banner = /<section[^>]*data-testid="prompt"[^]*?<\/section>/.exec(out)?.[0] ?? "";
    expect(banner).toContain('<span class="game-ticker-line">second</span>');
    expect(out.indexOf('data-testid="tracks"')).toBeLessThan(out.indexOf('data-testid="ticker"'));
    expect(out.indexOf('data-testid="ticker"')).toBeLessThan(out.indexOf('data-testid="map-area"'));
  });
  it("keeps the log in the drawer the line opens, and the sheet and its tabs are gone (L10, #490)", () => {
    const drawer = out.indexOf('class="game-drawer"');
    expect(out.indexOf('data-testid="log"')).toBeGreaterThan(drawer);
    expect(out.indexOf('data-testid="log"')).toBeLessThan(out.indexOf('data-testid="map-area"'));
    expect(out).not.toContain('role="tab"');
    expect(out).not.toContain("game-sheet");
  });
});

describe("the Details panel (L10, #490)", () => {
  const out = html(frameFor("lio"), { log: ["first"] });
  const panel = /<dialog[^>]*class="game-drawer game-details"[^]*?(?=<section aria-label="Map")/.exec(out)?.[0] ?? "";
  it("is opened from the Details button in the menu, and the strip shows no log line", () => {
    const top = out.slice(out.indexOf('<div class="game-top"'), out.indexOf('data-testid="prompt"'));
    expect(tagAt(top, "button", { class: "game-details-button" })).toBeGreaterThan(-1);
    expect(top).not.toContain("game-ticker");
  });
  it("holds, in order, This game, Records, the Contingency decks and how to read the map (#780)", () => {
    expect(panel).toContain('aria-label="Game details"');
    const ids = ["this-game", "records", "contingency", "map-key"];
    const places = ids.map((id) => panel.indexOf(`data-testid="${id}"`));
    expect(places.every((at) => at >= 0)).toBe(true);
    expect(places).toEqual(places.toSorted((a, b) => a - b));
    expect(panel).toContain("SAE holds 7 cards");
    expect(panel).toContain("Deck: 2 cards");
    expect(panel).not.toContain("Discard pile");
  });
  it("lists the lasting markers' labels in Records, or says none yet", () => {
    expect(panel).toMatch(/data-testid="records"[^>]*><p>None yet<\/p>/);
    const marked = html(withPublic(frameFor("lio"), { markers: ["Grain deal", "Open border"] }));
    expect(marked).toMatch(/data-testid="records"[^>]*><p>Grain deal, Open border<\/p>/);
  });
  it("shows the AI's difficulty in This game only when the page gives one", () => {
    const noted = html(frameFor("lio"), { detailsNote: "AI difficulty: Hard" });
    const thisGame = (page: string): string =>
      /data-testid="this-game"[^]*?data-testid="records"/.exec(page)?.[0] ?? "";
    expect(thisGame(noted)).toContain("AI difficulty: Hard");
    expect(thisGame(out)).not.toContain("AI difficulty");
  });
  it("shows the rival's hand only as a number: none of the rival's cards", () => {
    const rival = frameFor("sae").view.mine?.hand ?? [];
    expect(rival.length).toBeGreaterThan(0);
    for (const card of rival) expect(panel).not.toContain(cardName(card));
  });
  it("leaves only the answers and the hand strip at the bottom", () => {
    const bottom = /<div class="game-bottom">[^]*$/.exec(out)?.[0] ?? "";
    expect(bottom).toContain('data-testid="hand"');
    expect(bottom).not.toContain("Game details");
    expect(out.indexOf('data-testid="decision"')).toBeLessThan(out.indexOf('class="game-bottom"'));
  });
  it("gives a spectator the same newest line, from the log the page gives it", () => {
    expect(html(frameFor("spectator"), { log: ["SAE spent 2 points."] })).toContain(
      '<span class="game-ticker-line">SAE spent 2 points.</span>',
    );
  });
});

describe("the discard pile", () => {
  it("is the strip's Discard button with its count of 7, and no longer a line in Details (#780)", () => {
    const ids = ["t1", "t2", "t3", "t4", "t5", "t6", "t7"];
    const out = html(withPublic(frameFor("lio"), { discard: ids }));
    expect(out).toContain('aria-label="Discard pile, 7 cards"');
    expect(out).not.toContain("Discard pile: 7 cards");
  });
});

describe("the era line", () => {
  it("names a first-deck era by its name, number and years, and the future cards by theirs", () => {
    const line = (era: string) => html(frameFor("lio"), { era });
    expect(line("era-2")).toContain('<span class="sr-only">The Shock (Era 2, 2001–2008)</span>');
    expect(line("future")).toContain('<span class="sr-only">Future cards (2025–2027)</span>');
  });
  it("shows an era id it has no text for as it is", () => {
    expect(html(frameFor("lio"), { era: "late" })).toContain('<span class="sr-only">late</span>');
  });
  it("shows no era line for null when the frame has no era either", () => {
    const noEra = withPublic(frameFor("lio"), {});
    delete noEra.view.public.era;
    expect(html(noEra, { era: null })).not.toContain("Era not shown yet");
  });
});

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
