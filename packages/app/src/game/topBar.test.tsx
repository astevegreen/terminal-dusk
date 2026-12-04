// What the top of the screen opens (L9, #489; L10, #490; #770): the newest log line in the thin banner, the log
// drawer, and the menu with Details and the page's own items, each starting closed. Opening and closing them is in
// panels.dom.test.tsx and e2e/ticker.e2e.ts; when each shows and how it closes are in drawerControl.test.ts.
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buttonsOf } from "../testMode/promptTree.ts";
import { Drawers } from "./drawers.tsx";
import { LogButton } from "./logButton.tsx";
import { GameMenu } from "./menu.tsx";
import { GamePanels } from "./panels.tsx";
import { ThinBanner } from "./thinBanner.tsx";

const tickerOf = (html: string): string => /<button[^>]*class="game-ticker"[^>]*>.*?<\/button>/.exec(html)?.[0] ?? "";
const drawerOf = (html: string): string => /<dialog[^>]*class="game-drawer"[^>]*>/.exec(html)?.[0] ?? "";
const screen = (log: string[], items?: ReactNode, details: ReactNode = null) => (
  <GamePanels waitingId={null}>
    <GameMenu>{items}</GameMenu>
    <ThinBanner log={log} question={null} result={null} />
    <Drawers log={log} details={details} />
    <LogButton />
  </GamePanels>
);
const page = (log: string[], items?: ReactNode, details?: ReactNode): string =>
  renderToString(screen(log, items, details));

describe("the newest log line", () => {
  const out = page(["LIO placed 1 influence in Poland for 1 point.", "SAE spent 2 points."]);
  it("is in the thin banner", () => {
    expect(out).toMatch(/<section aria-label="Prompt"[^>]*><button[^>]*class="game-ticker"[^]*?<\/button><\/section>/);
  });
  it("shows the newest log line, word for word, and no other", () => {
    expect(tickerOf(out)).toContain('<span class="game-ticker-line">SAE spent 2 points.</span>');
    expect(tickerOf(out)).not.toContain("Poland");
  });
  it("is a button that says the drawer is closed and names the drawer it opens", () => {
    const ticker = tickerOf(out);
    expect(ticker).toContain('type="button"');
    expect(ticker).toContain('aria-expanded="false"');
    const controls = /aria-controls="([^"]+)"/.exec(ticker)?.[1];
    expect(controls).toBeDefined();
    expect(drawerOf(out)).toContain(`id="${controls}"`);
  });
  it("shows the line as text, so nothing in it is read as markup", () => {
    expect(tickerOf(page(['<b>"x"</b> & y']))).toContain("&lt;b&gt;&quot;x&quot;&lt;/b&gt; &amp; y");
  });
  it("is not there before the first log line: the banner is empty (#770)", () => {
    expect(tickerOf(page([]))).toBe("");
    expect(page([])).toMatch(/<section aria-label="Prompt"[^>]*><\/section>/);
  });
});

describe("the log drawer", () => {
  const out = page(["first", "second"]);
  it("starts closed: hidden, after the thin banner, named Game log", () => {
    const drawer = drawerOf(out);
    expect(drawer).toMatch(/^<dialog /);
    expect(drawer).toContain('aria-label="Game log"');
    expect(drawer).toMatch(/\shidden=""/);
    expect(out.indexOf("game-ticker")).toBeLessThan(out.indexOf("game-drawer"));
  });
  it("holds the whole log as role=log, oldest first with the newest last, and a Close button", () => {
    expect(out).toContain('<section aria-label="Log" data-testid="log" class="game-log" role="log">');
    expect(out).toContain('<ol aria-label="Log entries" tabindex="0"><li>first</li><li>second</li></ol>');
    expect(out).toMatch(/<button type="button"[^>]*>Close<\/button>/);
  });
  it("is also opened by the Log button, which says it is closed and names it (#770)", () => {
    const button = /<button[^>]*class="game-log-button"[^>]*>/.exec(out)?.[0] ?? "";
    expect(button).toContain('aria-label="Log"');
    expect(button).toContain('aria-expanded="false"');
    expect(drawerOf(out)).toContain(`id="${/aria-controls="([^"]+)"/.exec(button)?.[1]}"`);
  });
});

describe("pinning the log (L10, #490)", () => {
  const out = page(["first"]);
  it("offers Pin after Close, hidden until the screen is large (a server render is never large)", () => {
    const head = /<div class="game-drawer-head">[^]*?<\/div>/.exec(out)?.[0] ?? "";
    expect(head).toMatch(/>Close<\/button><button type="button"[^>]*class="game-drawer-pin"[^>]*>Pin<\/button>/);
    expect(/<button[^>]*class="game-drawer-pin"[^>]*>/.exec(head)?.[0]).toMatch(/aria-pressed="false"[^>]*hidden=""/);
  });
  it("starts unpinned", () => {
    expect(drawerOf(out)).toContain('data-pinned="false"');
  });
});

const detailsButtonOf = (html: string): string =>
  /<button[^>]*class="game-details-button"[^>]*>[^<]*<\/button>/.exec(html)?.[0] ?? "";
const panelOf = (html: string): string =>
  /<dialog[^>]*class="game-drawer game-details"[^>]*>[^]*?(?=<button[^>]*class="game-log-button")/.exec(html)?.[0] ??
  "";

describe("the Details panel (L10, #490)", () => {
  const out = page(["first"], <p>A note</p>, <p>The rival holds 7 cards</p>);
  it("is opened by a Details button in the menu, before the page's own items", () => {
    expect(out).toMatch(
      /class="game-menu-body" hidden=""><button[^>]*class="game-details-button"[^>]*>Details<\/button><p>A note<\/p><\/div>/,
    );
  });
  it("names the panel it opens, which starts closed: hidden, after the menu, named Game details", () => {
    const button = detailsButtonOf(out);
    expect(button).toContain('type="button"');
    expect(button).toContain('aria-expanded="false"');
    const controls = /aria-controls="([^"]+)"/.exec(button)?.[1];
    const panel = /<dialog[^>]*class="game-drawer game-details"[^>]*>/.exec(out)?.[0] ?? "";
    expect(panel).toContain(`id="${controls}"`);
    expect(panel).toMatch(/^<dialog /);
    expect(panel).toContain('aria-label="Game details"');
    expect(panel).toMatch(/\shidden=""/);
    expect(out.indexOf("game-details-button")).toBeLessThan(out.indexOf('class="game-drawer game-details"'));
  });
  it("holds what the page gives it, under a Close button", () => {
    const panel = panelOf(out);
    expect(panel).toMatch(/<div class="game-drawer-head">[^]*?>Close<\/button><\/div>/);
    expect(panel).toContain("<p>The rival holds 7 cards</p>");
  });
  it("is in the menu even when the page gives the menu nothing (#770)", () => {
    expect(detailsButtonOf(page(["first"]))).not.toBe("");
  });
});

describe("the test walkers", () => {
  it("step over the hooks, the menu, the Log button and Close, and still reach the page's own buttons", () => {
    const pressed: string[] = [];
    const items = (
      <button type="button" onClick={() => pressed.push("back")}>
        Back
      </button>
    );
    const buttons = buttonsOf(screen(["first"], items));
    expect(buttons.map((b) => b.text)).toEqual(["Back"]);
    buttons[0]?.click();
    expect(pressed).toEqual(["back"]);
  });
});
