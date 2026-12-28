// What a tap on a country does (#772): every rule of the issue, outside a decision and while one asks for a country,
// and which country a tap goes to where two tap targets overlap.
import { describe, expect, it } from "vitest";
import { PLAQUE, PLAQUE_LARGE } from "./markerForm.ts";
import { REPEAT_TAP_MS, aimedElsewhere, byMouse, repeatsPick, tapAction, tappedCountry, targetOf } from "./mapTaps.ts";
import type { TapContext } from "./mapTaps.ts";

const tap = (over: Partial<TapContext>): string =>
  tapAction({ pick: null, form: "plaque", whole: true, keyboard: false, ...over });

describe("a mouse click never zooms (#877)", () => {
  it("opens a badge's details on the whole map, and picks a glowing one, where a finger zooms", () => {
    expect(tap({ form: "badge", whole: true, mouse: true })).toBe("details");
    expect(tap({ pick: "glow", form: "badge", whole: true, mouse: true })).toBe("pick");
    expect(tap({ form: "badge", whole: true, mouse: false })).toBe("zoom");
  });
  it("tells a mouse by its pointer event's type, not by the platform", () => {
    expect(byMouse({ nativeEvent: { pointerType: "mouse" } })).toBe(true);
    expect(byMouse({ nativeEvent: { pointerType: "touch" } })).toBe(false);
    expect(byMouse({ nativeEvent: { pointerType: "" } })).toBe(false);
    expect(byMouse({ nativeEvent: {} })).toBe(false);
    expect(byMouse()).toBe(false);
  });
});

describe("a tap outside a decision", () => {
  it("on a badge on the whole map zooms into its region", () => {
    expect(tap({ form: "badge", whole: true })).toBe("zoom");
  });
  it("on a plaque on the whole map (a large screen) opens its details", () => {
    expect(tap({ form: "plaque", whole: true })).toBe("details");
  });
  it("on anything zoomed in, plaque or badge, opens its details", () => {
    expect(tap({ form: "plaque", whole: false })).toBe("details");
    expect(tap({ form: "badge", whole: false })).toBe("details");
  });
  it("from the keyboard or a screen reader opens its details, never zooms", () => {
    expect(tap({ form: "badge", whole: true, keyboard: true })).toBe("details");
  });
});

describe("a tap while a decision asks for a country", () => {
  it("on a glowing plaque picks it, on the whole map or zoomed in", () => {
    expect(tap({ pick: "glow", form: "plaque", whole: true })).toBe("pick");
    expect(tap({ pick: "glow", form: "plaque", whole: false })).toBe("pick");
  });
  it("on a glowing badge on the whole map first zooms into its region, and there picks it", () => {
    expect(tap({ pick: "glow", form: "badge", whole: true })).toBe("zoom");
    expect(tap({ pick: "glow", form: "badge", whole: false })).toBe("pick");
  });
  it("on a dimmed country opens its details and picks nothing, in either form", () => {
    for (const form of ["plaque", "badge"] as const)
      for (const whole of [true, false]) expect(tap({ pick: "dim", form, whole })).toBe("details");
  });
  it("from the keyboard on a glowing country picks it at once", () => {
    expect(tap({ pick: "glow", form: "badge", whole: true, keyboard: true })).toBe("pick");
  });
});

describe("a tap again on the country just picked", () => {
  const last = { country: "cuba", at: 1000 };
  const again = (over: Partial<Parameters<typeof repeatsPick>[1]>): boolean =>
    repeatsPick(last, { country: "cuba", pick: null, keyboard: false, now: 1200, ...over });
  it("repeats the pick while the game asks for nothing, or no longer offers the country", () => {
    expect(again({})).toBe(true);
    expect(again({ pick: "dim" })).toBe(true);
  });
  it("is a pick of its own once the country glows again", () => {
    expect(again({ pick: "glow" })).toBe(false);
  });
  it("is a tap like any other after a pause, on another country, from the keyboard, or with no pick before it", () => {
    expect(again({ now: 1000 + REPEAT_TAP_MS - 1 })).toBe(true);
    expect(again({ now: 1000 + REPEAT_TAP_MS })).toBe(false);
    expect(again({ country: "mexico" })).toBe(false);
    expect(again({ keyboard: true })).toBe(false);
    expect(repeatsPick(null, { country: "cuba", pick: null, keyboard: false, now: 1200 })).toBe(false);
  });
});

describe("tap targets", () => {
  it("are at least 44 px each way: a badge's a 44 px square, a plaque's its size or more", () => {
    expect(targetOf("badge", PLAQUE)).toEqual({ w: 44, h: 44 });
    expect(targetOf("plaque", PLAQUE)).toEqual({ w: 60, h: 44 });
    expect(targetOf("plaque", PLAQUE_LARGE)).toEqual({ w: 62, h: 44 });
  });

  it("hold a badge drawn larger than 44 px on a big screen (#879): 26x17 times 2.7 at 3840x2160", () => {
    expect(targetOf("badge", PLAQUE, { w: 70.2, h: 45.9 })).toEqual({ w: 70.2, h: 45.9 });
    expect(targetOf("badge", PLAQUE, { w: 46.8, h: 32.4 })).toEqual({ w: 46.8, h: 44 });
  });

  const view = { scale: 1, x: 0, y: 0 };
  const countries = { cuba: { x: 100, y: 100 }, mexico: { x: 130, y: 100 } };
  it("where two badges' targets overlap, a tap goes to the badge whose centre is nearer", () => {
    expect(tappedCountry("mexico", { x: 112, y: 100 }, view, countries, targetOf("badge", PLAQUE))).toBe("cuba");
    expect(tappedCountry("cuba", { x: 118, y: 96 }, view, countries, targetOf("badge", PLAQUE))).toBe("mexico");
  });
  it("reads the centres from the view on screen", () => {
    const zoomed = { scale: 2, x: -100, y: 0 };
    // Drawn at 100 and 160 across.
    expect(tappedCountry("cuba", { x: 140, y: 200 }, zoomed, countries, targetOf("badge", PLAQUE))).toBe("mexico");
  });
  it("keeps the button the browser chose when the tap is in no target", () => {
    expect(tappedCountry("cuba", { x: 500, y: 500 }, view, countries, targetOf("badge", PLAQUE))).toBe("cuba");
  });
  it("knows a finger aimed at another country, or at none, on the map as it stood before (follow-up to #1252)", () => {
    const target = targetOf("badge", PLAQUE);
    const cuba = countries.cuba;
    const mexico = countries.mexico;
    // The map has moved down since, so the finger that lands on Mexico was aimed at Cuba.
    expect(aimedElsewhere("mexico", cuba, view, countries, target)).toBe(true);
    expect(aimedElsewhere("mexico", { x: 500, y: 500 }, view, countries, target)).toBe(true);
    expect(aimedElsewhere("mexico", mexico, view, countries, target)).toBe(false);
  });
});
