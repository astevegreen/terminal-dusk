// @vitest-environment happy-dom
// A country's details box (#772) closing, mounted in a stand-in page (happy-dom): Escape, a tap outside it and its
// Close button close it and ask for focus back on its country. When another thing opens (a top-bar panel or a lifted
// card, openOne.ts) it closes too, but leaves focus where that other thing put it.
import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import { testScreen } from "../../test/screen.ts";
import { announceOpen } from "../openOne.ts";
import { CountryDetails } from "./CountryDetails.tsx";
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
