// @vitest-environment happy-dom
// The log's reader (#877): a new line keeps a reader at the bottom there, and does not pull down a reader who scrolled
// up to older lines. The page has no layout, so the scrolling box is given sizes, as a drawer 100 px tall would have.
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Log } from "./gameLog.tsx";

let page: HTMLElement;
let root: Root;
let count = 10;

const lines = (n: number): string[] => Array.from({ length: n }, (_, i) => `line ${i + 1}`);
const show = (n: number) => {
  count = n;
  return act(async () => root.render(<Log log={lines(n)} />));
};

/** The scrolling box, 100 px tall and 20 px for each of `count` lines, with a scroll position it keeps. */
function box(): HTMLElement {
  const el = page.querySelector<HTMLElement>('[data-testid="log"]')!;
  let top = 0;
  Object.defineProperties(el, {
    clientHeight: { configurable: true, get: () => 100 },
    scrollHeight: { configurable: true, get: () => 20 * count },
    scrollTop: { configurable: true, get: () => top, set: (v: number) => (top = Math.min(v, 20 * count - 100)) },
  });
  return el;
}

describe("the log's box follows the newest line (#877)", () => {
  beforeEach(() => {
    page = document.createElement("div");
    document.body.append(page);
    root = createRoot(page);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    page.remove();
  });

  it("stays at the bottom when a line arrives while the reader is at the bottom", async () => {
    await show(10);
    const el = box();
    el.scrollTop = 1000;
    el.dispatchEvent(new Event("scroll"));
    expect(el.scrollTop).toBe(100);
    await show(11);
    expect(el.scrollTop).toBe(120);
  });

  it("does not pull a reader down who scrolled up to older lines", async () => {
    await show(10);
    const el = box();
    el.scrollTop = 0;
    el.dispatchEvent(new Event("scroll"));
    await show(11);
    expect(el.scrollTop).toBe(0);
  });
});
