import type { PublicState } from "@terminal-dusk/engine";
import { sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import {
  SIDE_NAME,
  SIDE_WHO,
  eraText,
  crisisReasonText,
  gameOverText,
  mapNames,
  playsText,
  reasonText,
  sideFullName,
} from "./displayText.ts";
import { logLine } from "./eventPresentation.ts";

describe("a log line's names from the frame's map (L7, #487)", () => {
  const pub = { map: sixRegionMapConfig().setup.map! } as unknown as PublicState;
  const names = { card: (id: string) => id, era: eraText, ...mapNames(pub) };
  it("names the country a placing or a realignment acted on, never by its id", () => {
    const placed = logLine(
      { kind: "influencePlaced", visibility: "public", side: "sae", country: "ukraine", cost: 1 },
      names,
    );
    expect(placed).toBe("SAE placed 1 influence in Ukraine for 1 point.");
    expect(placed).not.toContain("ukraine");
    const realigned = logLine(
      {
        kind: "realigned",
        visibility: "public",
        side: "lio",
        country: "ukraine",
        totals: { lio: 4, sae: 4 },
        loser: null,
        removed: 0,
      },
      names,
    );
    expect(realigned).toContain("realigned in Ukraine:");
  });
  it("names the regions from the same map", () => {
    expect(names.region("europe")).toBe("Europe");
  });
});

describe("the words the game screens share", () => {
  it("counts the plays this turn out of both sides' plays together, since each side makes playsPerTurn (#410)", () => {
    expect(playsText({ playsMade: 0, playsPerTurn: 1 })).toBe("Plays this turn: 0 of 2");
    expect(playsText({ playsMade: 2, playsPerTurn: 1 })).toBe("Plays this turn: 2 of 2");
    expect(playsText({ playsMade: 3, playsPerTurn: 2 })).toBe("Plays this turn: 3 of 4");
  });
  it("names the sides LIO and SAE", () => {
    expect(SIDE_NAME).toEqual({ lio: "LIO", sae: "SAE" });
  });
  it("spells out each side and says who it is, in the words of docs/design/sides.md (#414)", () => {
    expect(sideFullName("lio")).toBe("LIO (Liberal International Order)");
    expect(sideFullName("sae")).toBe("SAE (Strategic Authoritarian Entente)");
    expect(SIDE_WHO).toEqual({ lio: "The US-led bloc of real states.", sae: "Russia and China as one unified side." });
  });
  it("names each first-deck era by its name, number and years, and the future cards by theirs (docs/design/eras.md)", () => {
    expect(eraText("era-1")).toBe("The Thaw (Era 1, 1991–2001)");
    expect(eraText("era-2")).toBe("The Shock (Era 2, 2001–2008)");
    expect(eraText("era-3")).toBe("The Fracture (Era 3, 2008–2025)");
    expect(eraText("future")).toBe("Future cards (2025–2027)");
  });
  it("shows an era id it has no text for as it is", () => {
    expect(eraText("test")).toBe("test");
  });
  it("says why a game ended in words, for each reason the engine gives", () => {
    expect(reasonText("turnLimitReached")).toBe("the last turn ended");
    expect(reasonText("trackEnd")).toBe("the score track reached its end");
    expect(reasonText("resigned")).toBe("the other side resigned");
    expect(reasonText("timeout")).toBe("time ran out");
  });
  it("says a crisis ended the game, and whose it was, when the status carries the side (#1092)", () => {
    const status = { kind: "over", winner: "sae", reason: "trackEnd", crisis: "lio" } as const;
    expect(gameOverText(status)).toBe("Game over: SAE, a crisis LIO caused pushed the score track to its end");
    expect(crisisReasonText("sae")).toBe("a crisis SAE caused pushed the score track to its end");
    expect(gameOverText({ kind: "over", winner: "sae", reason: "trackEnd" })).toBe(
      "Game over: SAE, the score track reached its end",
    );
  });
  it("shows a reason it has no words for as it is, even one named like an object property", () => {
    expect(reasonText("scored")).toBe("scored");
    expect(reasonText("constructor")).toBe("constructor");
  });
  it("names the winner as LIO or SAE, or no winner, before the reason", () => {
    expect(gameOverText({ kind: "over", winner: "lio", reason: "resigned" })).toBe(
      "Game over: LIO, the other side resigned",
    );
    expect(gameOverText({ kind: "over", winner: null, reason: "turnLimitReached" })).toBe(
      "Game over: no winner, the last turn ended",
    );
  });
});
