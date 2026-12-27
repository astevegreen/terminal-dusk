import { describe, expect, it } from "vitest";
import { cardName } from "../testMode/fixture.ts";
import { tagAt } from "../test/html.ts";
import { expectAll, frameFor, html, withPublic } from "./test/gameScreenFixture.tsx";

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
    expect(panel).toMatch(/data-testid="records"[^>]*><h2[^>]*>Records<\/h2><p>None yet<\/p>/);
    const marked = html(withPublic(frameFor("lio"), { markers: ["Grain deal", "Open border"] }));
    expect(marked).toMatch(/data-testid="records"[^>]*><h2[^>]*>Records<\/h2><p>Grain deal, Open border<\/p>/);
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
