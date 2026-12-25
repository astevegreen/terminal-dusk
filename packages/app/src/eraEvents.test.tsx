// The app's list of era events (#1106) is filled from the game's content, never by hand: every event a shipped game
// names has its words on screen.
import { FIRST_DECK_SETUPS, firstDeckEraEvents } from "@terminal-dusk/host/first-deck";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { eraEventOf, FIRST_DECK_ERA_EVENTS, happensText } from "./eraEvents.ts";
import { EraEventFace } from "./game/eraEventFace.tsx";

// The last setup is the map alone, which has no eras.
const eras = FIRST_DECK_SETUPS.flatMap((setup) => ("eras" in setup ? (setup.eras ?? []) : []));
const named = [...new Set(eras.flatMap((e) => e.eraEvent ?? []))];

describe("the app's era events", () => {
  it("are the game's own list", () => {
    expect(FIRST_DECK_ERA_EVENTS).toBe(firstDeckEraEvents);
  });

  it.each(named)("shows the name, the words and the history of %s, which a shipped game names", (id) => {
    const event = eraEventOf(FIRST_DECK_ERA_EVENTS, id)!;
    expect(event, id).toBeDefined();
    const shown = renderToStaticMarkup(<EraEventFace event={event} when={happensText(event.era)} />);
    for (const words of [event.name, event.text, event.history, "Happens when Era 2 starts"]) {
      expect(words.length).toBeGreaterThan(0);
      expect(shown).toContain(words);
    }
  });

  it("are named by at least September 11 2001", () => {
    expect(named).toEqual(["e2-neu-002"]);
  });
});
