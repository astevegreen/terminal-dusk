// @vitest-environment happy-dom
// A country's details box (#772) closing, mounted in a stand-in page (happy-dom): Escape, a tap outside it and its
// Close button close it and ask for focus back on its country. When another thing opens (a top-bar panel or a lifted
// card, openOne.ts) it closes too, but leaves focus where that other thing put it.
import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import { testScreen } from "../../test/screen.ts";
import { announceOpen } from "../openOne.ts";
import { CountryDetails, naturalSize } from "./CountryDetails.tsx";
import { DETAILS_H_GUESS } from "./detailsPlace.ts";
import type { CountryFacts } from "./countryFacts.ts";

const facts: CountryFacts = {
  id: "cuba",
  name: "Cuba",
  short: "Cuba",
  region: "Americas",
  x: 300,
  y: 200,
  lio: 1,
  sae: 4,
  stability: 3,
  control: "sae",
  battleground: true,
};

describe("a country's details box closing", () => {
  const { render, press } = testScreen();
  const mount = async () => {
    const onClose = vi.fn();
    await render(
      <CountryDetails facts={facts} place={() => ({ side: "right", grow: "down", dx: 0, dy: 0 })} onClose={onClose} />,
    );
    return onClose;
  };

  it("closes on Escape and asks for focus back on its country", async () => {
    const onClose = await mount();
    await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    expect(onClose).toHaveBeenCalledWith({ refocus: true });
  });

  it("closes on a tap outside it and asks for focus back on its country", async () => {
    const onClose = await mount();
    await act(async () => document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
    expect(onClose).toHaveBeenCalledWith({ refocus: true });
  });

  it("closes on its Close button and asks for focus back on its country", async () => {
    const onClose = await mount();
    await press("Close");
    expect(onClose).toHaveBeenCalledWith({ refocus: true });
  });

  it("closes when a panel or a card opens, and leaves focus where that put it", async () => {
    for (const other of ["panel", "card"] as const) {
      const onClose = await mount();
      await act(async () => announceOpen(document, other));
      expect(onClose, other).toHaveBeenCalledWith({ refocus: false });
    }
  });
});

describe("the details box's measured size", () => {
  const el = (offsetHeight: number, clientHeight: number, scrollHeight: number): HTMLElement =>
    ({ offsetWidth: 230, offsetHeight, clientHeight, scrollHeight }) as HTMLElement;
  it("is its drawn size when nothing holds it in", () => {
    expect(naturalSize(el(227, 225, 225))).toEqual({ w: 230, h: 227 });
  });
  it("is its whole content, not the height it was capped to, when the area is shorter than the box and it scrolls", () => {
    // Capped to 184 px: the content (225) plus the two borders is the 227 the box needs, so it stays capped.
    expect(naturalSize(el(184, 182, 225))).toEqual({ w: 230, h: 227 });
  });
  it("falls back to the guess where nothing is drawn", () => {
    expect(naturalSize(el(0, 0, 0))).toEqual({ w: 230, h: DETAILS_H_GUESS });
  });
});

describe("a country's details box with a reason (#916)", () => {
  const { render } = testScreen();
  const place = () => ({ side: "right" as const, grow: "down" as const, dx: 0, dy: 0 });

  it("says why the waiting decision's choice of it cannot be taken", async () => {
    await render(
      <CountryDetails facts={facts} why="Closed while Escalation is 3 or more" place={place} onClose={() => {}} />,
    );
    expect(document.querySelector(".dm-details-why")?.textContent).toBe("Closed while Escalation is 3 or more");
  });

  it("has no such line without a reason", async () => {
    await render(<CountryDetails facts={facts} place={place} onClose={() => {}} />);
    expect(document.querySelector(".dm-details-why")).toBeNull();
  });
});
