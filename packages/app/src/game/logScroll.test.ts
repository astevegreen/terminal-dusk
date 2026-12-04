// Where the log's reader is (#877): at the bottom, within a pixel or two of a fractional scroll position, or not.
import { describe, expect, it } from "vitest";
import { atBottom } from "./logScroll.ts";

describe("the log's reader at the bottom", () => {
  it("is at the bottom when the last line is in view, even a pixel short", () => {
    expect(atBottom({ scrollTop: 600, clientHeight: 400, scrollHeight: 1000 })).toBe(true);
    expect(atBottom({ scrollTop: 599, clientHeight: 400, scrollHeight: 1000 })).toBe(true);
  });
  it("is not at the bottom when scrolled up to older lines", () => {
    expect(atBottom({ scrollTop: 300, clientHeight: 400, scrollHeight: 1000 })).toBe(false);
    expect(atBottom({ scrollTop: 0, clientHeight: 400, scrollHeight: 1000 })).toBe(false);
  });
  it("is at the bottom of a list that fits without scrolling", () => {
    expect(atBottom({ scrollTop: 0, clientHeight: 400, scrollHeight: 300 })).toBe(true);
  });
});
