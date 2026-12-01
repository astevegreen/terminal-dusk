// Test helper: a stand-in game screen for the coach's DOM tests (#781). happy-dom lays nothing out, so each piece is
// given its box on a phone held sideways (844x390).
export type Rect = [left: number, top: number, width: number, height: number];

/** Gives `element` the box a browser would measure. */
export function setRect(element: Element, [left, top, width, height]: Rect): void {
  element.getBoundingClientRect = () => new DOMRect(left, top, width, height);
}

/** Gives the page the screen size a browser would report; happy-dom reports none. */
export function setScreen(width: number, height: number): void {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, get: () => width });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, get: () => height });
}

/** Each piece of the screen the coach can point at or must keep clear of: how it is marked up, and where it is. */
const PARTS: readonly (readonly [html: string, rect: Rect])[] = [
  ['<div class="game-top"></div>', [0, 0, 844, 44]],
  ['<div data-testid="status-bar"></div>', [220, 0, 400, 44]],
  ['<p class="game-prompt" data-testid="prompt"></p>', [280, 44, 280, 22]],
  ['<div class="dm-tools"></div>', [4, 70, 140, 96]],
  ['<ul><li class="dm-marker" data-country="mexico"></li></ul>', [160, 180, 56, 44]],
  ['<div class="dm-area" data-region="europe"></div>', [400, 120, 120, 90]],
  ['<div class="game-bottom"></div>', [0, 338, 844, 52]],
  ['<div data-testid="hand"></div>', [0, 338, 740, 52]],
  ['<button class="game-log-button"></button>', [752, 342, 44, 44]],
];

/** Builds the stand-in screen inside `page` and returns it: a `.game` before whatever else the page holds. */
export function fakeGame(page: HTMLElement): HTMLElement {
  const game = document.createElement("div");
  game.className = "game";
  for (const [html, rect] of PARTS) {
    const holder = document.createElement("div");
    holder.innerHTML = html;
    const part = holder.firstElementChild!;
    // The marked-up piece is the inner element when it sits in a list.
    setRect(part.querySelector("[data-country]") ?? part, rect);
    game.append(part);
  }
  page.prepend(game);
  return game;
}
