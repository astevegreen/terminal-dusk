// Plaques or badges (#772), wired to the browser by mapControl.ts and driven here with stand-in elements: the zoom is
// written as --dm-scale with every move, Whole map frames the countries, and the form (data-form) and whether the view
// is the whole map (data-whole) are written only once the view settles: after a drag or pinch's last finger, a pause
// in the wheel, a finger down that ends a wheel run, a region fit, a resize or a reveal.
import { afterEach, describe, expect, it, vi } from "vitest";
import { mapOn } from "../../test/fakeElement.ts";
import { RESIZE_TAP_GUARD_MS, WHEEL_SETTLE_MS } from "./mapControl.ts";
import type { MapFrame, SavedView } from "./mapControl.ts";

const content = { w: 1000, h: 560 };
const setUp = (saved: SavedView = { current: null }, size?: [number, number], frame?: MapFrame) =>
  mapOn(content, saved, size, frame);

describe("will-change only while the map moves (#877)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });
  const saved = () => ({ current: { scale: 0.5, x: 0, y: 0 } });

  it("is off once the map is placed, on during a wheel run and off again when it pauses", () => {
    vi.useFakeTimers();
    const { wrapper, viewport } = setUp(saved());
    expect(wrapper.style.willChange).toBe("");
    viewport.fire("wheel", { deltaY: -100, deltaMode: 0, clientX: 110, clientY: 120 });
    expect(wrapper.style.willChange).toBe("transform");
    vi.advanceTimersByTime(WHEEL_SETTLE_MS);
    expect(wrapper.style.willChange).toBe("");
  });

  it("is on during a drag or pinch and off when the last finger comes up", () => {
    const { wrapper, pointer } = setUp(saved());
    pointer("pointerdown", 1, 200, 200);
    pointer("pointerdown", 2, 220, 200);
    pointer("pointermove", 2, 260, 200);
    expect(wrapper.style.willChange).toBe("transform");
    pointer("pointerup", 2, 260, 200);
    pointer("pointerup", 1, 200, 200);
    expect(wrapper.style.willChange).toBe("");
  });

  it("is off after Whole map, which moves and settles at once", () => {
    const { wrapper, control } = setUp(saved());
    control.whole();
    expect(wrapper.style.willChange).toBe("");
  });
});

describe("plaques or badges, only when the view settles (#772)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });
  // Two countries 100 layout units apart: plaques (60 px wide) fit once they are drawn 60 px apart, at scale 0.6.
  const frame: MapFrame = {
    extent: { x: 100, y: 100, w: 400, h: 200 },
    countries: [
      { x: 400, y: 250 },
      { x: 500, y: 250 },
    ],
  };
  const setUpFramed = (saved: SavedView = { current: null }) => setUp(saved, undefined, frame);

  it("writes the zoom as --dm-scale with every move, so markers keep their screen size", () => {
    const { wrapper, viewport, control } = setUpFramed();
    expect(wrapper.vars.get("--dm-scale")).toBe(String(control.scale()));
    viewport.fire("wheel", { deltaY: -100, deltaMode: 0, clientX: 110, clientY: 120 });
    expect(wrapper.vars.get("--dm-scale")).toBe(String(control.scale()));
  });

  it("Whole map frames the countries and home boxes with room for a plaque, not the whole drawing", () => {
    const { control, view, wrapper } = setUpFramed();
    control.whole();
    // (500 - 2 * (30 + 8)) / 400 across, (400 - 2 * (22 + 8)) / 200 down: the smaller wins, centred on the extent.
    expect(view().scale).toBeCloseTo(1.06);
    expect(300 * view().scale + view().x).toBeCloseTo(250);
    expect(200 * view().scale + view().y).toBeCloseTo(200);
    expect(control.isWhole()).toBe(true);
    expect(wrapper.dataset["whole"]).toBe("true");
    expect(control.form()).toBe("plaque");
  });

  it("a drag keeps the form it had until the last finger comes up, then switches it", () => {
    // Zoomed out so the two plaques overlap: badges.
    const { wrapper, pointer, control } = setUpFramed({ current: { scale: 0.5, x: 0, y: 0 } });
    expect(wrapper.dataset["form"]).toBe("badge");
    // Pinch out: the plaques now fit on screen, but the form waits for the gesture to end.
    pointer("pointerdown", 1, 200, 200);
    pointer("pointerdown", 2, 220, 200);
    pointer("pointermove", 2, 260, 200);
    expect(control.scale()).toBeGreaterThan(0.6);
    expect(wrapper.dataset["form"]).toBe("badge");
    pointer("pointerup", 2, 260, 200);
    expect(wrapper.dataset["form"]).toBe("badge");
    pointer("pointerup", 1, 200, 200);
    expect(wrapper.dataset["form"]).toBe("plaque");
    expect(control.form()).toBe("plaque");
    // Zoomed in past the whole map's scale, which the wrapper says too.
    expect(wrapper.dataset["whole"]).toBe("false");
  });

  it("a tap that never dragged settles nothing", () => {
    const { wrapper, pointer } = setUpFramed({ current: { scale: 0.5, x: 0, y: 0 } });
    wrapper.dataset["form"] = "marked";
    pointer("pointerdown", 1, 100, 100);
    pointer("pointerup", 1, 100, 100);
    expect(wrapper.dataset["form"]).toBe("marked");
  });

  it("the wheel switches the form only after it pauses", () => {
    vi.useFakeTimers();
    const { wrapper, viewport } = setUpFramed({ current: { scale: 0.5, x: 0, y: 0 } });
    for (let i = 0; i < 3; i++) viewport.fire("wheel", { deltaY: -200, deltaMode: 0, clientX: 210, clientY: 220 });
    expect(wrapper.dataset["form"]).toBe("badge");
    vi.advanceTimersByTime(WHEEL_SETTLE_MS - 1);
    expect(wrapper.dataset["form"]).toBe("badge");
    vi.advanceTimersByTime(1);
    expect(wrapper.dataset["form"]).toBe("plaque");
  });

  it("a finger down before the wheel pauses ends the wheel run there, and nothing settles mid-drag", () => {
    vi.useFakeTimers();
    const { wrapper, viewport, pointer } = setUpFramed({ current: { scale: 0.5, x: 0, y: 0 } });
    for (let i = 0; i < 3; i++) viewport.fire("wheel", { deltaY: -200, deltaMode: 0, clientX: 210, clientY: 220 });
    expect(wrapper.dataset["form"]).toBe("badge");
    pointer("pointerdown", 1, 200, 200);
    // The wheel's view settled as the finger came down.
    expect(wrapper.dataset["form"]).toBe("plaque");
    wrapper.dataset["form"] = "marked";
    pointer("pointermove", 1, 260, 210);
    vi.advanceTimersByTime(WHEEL_SETTLE_MS * 2);
    expect(wrapper.dataset["form"]).toBe("marked");
  });

  it("a region zoom, a resize and a reveal each settle the form", () => {
    vi.useFakeTimers();
    const { wrapper, control, viewport } = setUpFramed();
    // The wheel out as far as it goes, past the Whole map's zoom, which still counts as the whole map.
    viewport.fire("wheel", { deltaY: 2000, deltaMode: 0, clientX: 210, clientY: 220 });
    vi.advanceTimersByTime(WHEEL_SETTLE_MS);
    expect(wrapper.dataset["form"]).toBe("badge");
    expect(control.isWhole()).toBe(true);
    control.show({ x: 400, y: 200, w: 120, h: 100 }, "west");
    expect(wrapper.dataset["form"]).toBe("plaque");
    expect(control.isWhole()).toBe(false);
    wrapper.dataset["form"] = "marked";
    viewport.clientWidth = 600;
    control.resize();
    expect(wrapper.dataset["form"]).toBe("plaque");
    wrapper.dataset["form"] = "marked";
    control.reveal({ x: 0, y: 0, w: 10, h: 10 });
    expect(wrapper.dataset["form"]).toBe("plaque");
  });

  it("a resize on the whole map stays on the whole map, though the stylesheet's plaque changes with the screen, and asks the form again", () => {
    // The stylesheet's plaque size, read from the wrapper as a browser would; a larger screen draws it wider and shorter.
    vi.stubGlobal("getComputedStyle", (el: { vars: Map<string, string> }) => ({
      getPropertyValue: (name: string) => el.vars.get(name) ?? "",
    }));
    const { wrapper, control, viewport, view } = setUpFramed();
    const sizes = [
      { w: 1000, h: 700, plaque: ["62px", "36px"] },
      { w: 500, h: 400, plaque: ["60px", "44px"] },
    ];
    control.whole();
    for (const size of sizes) {
      wrapper.vars.set("--map-plaque-w", size.plaque[0]!);
      wrapper.vars.set("--map-plaque-h", size.plaque[1]!);
      viewport.clientWidth = size.w;
      viewport.clientHeight = size.h;
      wrapper.dataset["form"] = "marked";
      control.resize();
      const after = view();
      expect(wrapper.dataset["whole"], `${size.w}x${size.h}`).toBe("true");
      expect(wrapper.dataset["form"], `${size.w}x${size.h}`).not.toBe("marked");
      control.whole();
      expect(after, `${size.w}x${size.h}`).toEqual(view());
    }
    vi.unstubAllGlobals();
  });

  it("a resize in the middle of a wheel run that started on the whole map keeps its zoom", () => {
    vi.useFakeTimers();
    const { control, viewport } = setUpFramed();
    control.whole();
    const whole = control.scale();
    viewport.fire("wheel", { deltaY: -200, deltaMode: 0, clientX: 210, clientY: 220 });
    const zoomed = control.scale();
    expect(zoomed).toBeGreaterThan(whole);
    viewport.clientWidth = 520;
    control.resize();
    expect(control.scale()).toBeCloseTo(zoomed);
    expect(control.isWhole()).toBe(false);
  });

  it("hides the region names when the smallest region is drawn under 44 px, and shows them again once it is not", () => {
    // The smaller region is 100 units tall: under 44 px below scale 0.44.
    const regions = [
      { x: 0, y: 0, w: 1000, h: 460 },
      { x: 0, y: 460, w: 1000, h: 100 },
    ];
    const { wrapper, control, viewport } = setUp({ current: null }, [200, 100], { ...frame, regions });
    // The whole map on a 200x100 map area is drawn at scale 0.2: the names are about 20 px tall.
    expect(control.scale()).toBeLessThan(0.44);
    expect(wrapper.dataset["regions"]).toBe("hidden");
    viewport.clientWidth = 500;
    viewport.clientHeight = 400;
    control.resize();
    expect(control.scale()).toBeGreaterThanOrEqual(0.44);
    expect(wrapper.dataset["regions"]).toBe("shown");
    viewport.clientWidth = 200;
    viewport.clientHeight = 100;
    control.resize();
    expect(wrapper.dataset["regions"]).toBe("hidden");
    // A region zoom frames its countries with room for their plaques (#773): these are drawn at about 0.67.
    control.show({ x: 400, y: 200, w: 120, h: 60 }, "west");
    expect(wrapper.dataset["regions"]).toBe("shown");
  });

  it("with no regions to frame, the region names always show", () => {
    const { wrapper } = setUp({ current: null }, [200, 100], frame);
    expect(wrapper.dataset["regions"]).toBe("shown");
  });

  it("dispose stops a pending wheel settle", () => {
    vi.useFakeTimers();
    const { wrapper, viewport, control } = setUpFramed({ current: { scale: 0.5, x: 0, y: 0 } });
    viewport.fire("wheel", { deltaY: -400, deltaMode: 0, clientX: 210, clientY: 220 });
    control.dispose();
    vi.advanceTimersByTime(WHEEL_SETTLE_MS);
    expect(wrapper.dataset["form"]).toBe("badge");
  });
});

describe("where the map stood before its height changed, for a tap already on its way", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });
  it("is told for a moment after a new height, and not for a new width alone", () => {
    let now = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const { viewport, control, view } = setUp();
    expect(control.before()).toBeNull();
    viewport.clientWidth = 480;
    control.resize();
    expect(control.before()).toBeNull();
    const was = view();
    viewport.clientHeight = 200;
    control.resize();
    expect(view()).not.toEqual(was);
    expect(control.before()).toMatchObject({ view: was, left: 10, top: 20 });
    now += RESIZE_TAP_GUARD_MS;
    expect(control.before()).toBeNull();
  });

  /** A map aimed at Europe whose height changed a moment ago. */
  const shrunk = () => {
    vi.spyOn(performance, "now").mockImplementation(() => 1000);
    const made = setUp();
    made.control.show(europe, "europe");
    made.viewport.clientHeight = 200;
    made.control.resize();
    expect(made.control.before()).not.toBeNull();
    return made;
  };
  const europe = { x: 0, y: 0, w: 100, h: 60 };

  it.each<[string, (made: ReturnType<typeof shrunk>) => void]>([
    ["the wheel", ({ viewport }) => viewport.fire("wheel", { deltaY: -100, deltaMode: 0, clientX: 110, clientY: 120 })],
    [
      "a drag",
      ({ pointer }) => {
        pointer("pointerdown", 1, 200, 150);
        pointer("pointermove", 1, 120, 100);
      },
    ],
    ["a tap's zoom", ({ control }) => control.frame({ x: 600, y: 300, w: 100, h: 60 }, "asia")],
    [
      "a button",
      ({ control }) => {
        control.playerMoved();
        control.whole();
      },
    ],
  ])("is forgotten once %s moves the map, and a later resize does not bring it back", (_, move) => {
    const made = shrunk();
    move(made);
    expect(made.control.before()).toBeNull();
    made.viewport.clientWidth -= 20;
    made.control.resize();
    expect(made.control.before()).toBeNull();
  });

  it("is kept when the map measures again and frames the region it was aimed at anew, as the notes make it", () => {
    const { control } = shrunk();
    control.resize();
    expect(control.before()).not.toBeNull();
    control.show(europe, control.aimed()!);
    expect(control.before()).not.toBeNull();
  });

  it("is kept when the app itself goes back to the whole map, as at a move's end", () => {
    const { control } = shrunk();
    control.whole();
    expect(control.before()).not.toBeNull();
  });
});
