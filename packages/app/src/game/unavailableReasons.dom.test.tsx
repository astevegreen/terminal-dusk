// @vitest-environment happy-dom
// A choice the player can't take looks unavailable and says why (#916): on the map, a closed region's countries say
// "Closed while Escalation is 3 or more" and a placing the points left do not pay for says "Not enough points", on a
// hover (the title) and to a screen reader (the details box a tap opens: unavailableChoices.e2e.ts and
// CountryDetails.dom.test.tsx); above the hand, a refused button is read as
// disabled, says why in one line under the choices, and sends nothing when tapped. The reasons come from the host.
import type { AnswerValue, Decision, GameMap } from "@terminal-dusk/engine";
import type { Frame, Unavailable } from "@terminal-dusk/host";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { GameScreen } from "./GameScreen.tsx";
import type { GameScreenProps } from "./GameScreen.tsx";
import { baseFrame, map, withMap } from "./test/mapFixture.ts";

let page: HTMLElement;
let root: Root;
let sent: AnswerValue[];

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  page = document.body.appendChild(document.createElement("div"));
  root = createRoot(page);
  sent = [];
});

afterEach(async () => {
  await act(async () => root.unmount());
  page.remove();
  vi.unstubAllGlobals();
});

/** The fixture's map with East closing first, then West: so East is closed from Escalation 3. */
const closingMap: GameMap = { ...map, closingOrder: ["east", "west"] };

/** The fixture's frame with `decision` waiting and Escalation at `escalation`. */
function asking(decision: Decision, escalation = 0): Frame {
  const frame = withMap(baseFrame());
  const pub = { ...frame.view.public, map: closingMap, escalation };
  return { ...frame, decision, view: { ...frame.view, public: pub } };
}

async function draw(frame: Frame, extra: Partial<GameScreenProps> = {}): Promise<void> {
  await act(async () =>
    root.render(
      <GameScreen
        frame={frame}
        log={[]}
        era={null}
        label={cardName}
        question={cardQuestion}
        affiliation={cardAffiliation}
        onAnswer={(value) => sent.push(value)}
        {...extra}
      />,
    ),
  );
}

const marker = (country: string): HTMLElement =>
  page.querySelector<HTMLElement>(`.dm-marker[data-country="${country}"]`)!;

const realign: Decision = { id: "d1", side: "lio", kind: "realign", options: { attempts: 2, targets: ["w3"] } };

describe("a country in a region Escalation closed", () => {
  it("dims, and says Closed while Escalation is 3 or more on a hover and to a screen reader", async () => {
    await draw(asking(realign, 3));
    for (const country of ["e1", "e2"]) {
      expect(marker(country).dataset.pick).toBe("dim");
      expect(marker(country).querySelector("button")!.title).toBe(
        `${map.countries.find((c) => c.id === country)!.name}. Closed while Escalation is 3 or more`,
      );
      expect(marker(country).querySelector(".dm-sr")!.textContent).toMatch(/\. Closed while Escalation is 3 or more$/);
      expect(marker(country).querySelector("button")!.getAttribute("aria-disabled")).toBe("true");
    }
    expect(marker("w3").querySelector("button")!.hasAttribute("aria-disabled")).toBe(false);
    expect(marker("w3").dataset.pick).toBe("glow");
    expect(marker("w1").querySelector("button")!.title).toBe("");
  });

  it("sends nothing when tapped (the details box it opens says why: unavailableChoices.e2e.ts)", async () => {
    await draw(asking(realign, 3));
    await act(async () => marker("e1").querySelector("button")!.click());
    expect(sent).toEqual([]);
  });

  it("says nothing below Escalation 3", async () => {
    await draw(asking(realign, 2));
    expect(marker("e1").querySelector("button")!.title).toBe("");
    expect(page.querySelector("[data-why]")).toBeNull();
  });

  it("can be reached with Tab, as a glowing one can, and its name says why", async () => {
    await draw(asking(realign, 3));
    for (const country of ["e1", "e2"]) {
      const button = marker(country).querySelector("button")!;
      expect(button.hasAttribute("tabindex"), country).toBe(false);
      expect(button.querySelector(".dm-sr")!.textContent).toMatch(/\. Closed while Escalation is 3 or more$/);
    }
  });

  it("comes after every pick in the tab order, so Tab walks the picks first and the reasons after", async () => {
    await draw(asking(realign, 3));
    const buttons = [...page.querySelectorAll<HTMLButtonElement>(".dm-markers button")].filter(
      (b) => b.getAttribute("tabindex") !== "-1",
    );
    const states = buttons.map((b) => (b.closest(".dm-marker")!.hasAttribute("data-why") ? "why" : "pick"));
    expect(states).toContain("pick");
    expect(states).toContain("why");
    expect(states.lastIndexOf("pick")).toBeLessThan(states.indexOf("why"));
  });

  it("answers nothing when the keyboard presses it (its details open on a real map: unavailableChoices.e2e.ts)", async () => {
    await draw(asking(realign, 3));
    const button = marker("e1").querySelector("button")!;
    await act(async () => button.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 })));
    expect(sent).toEqual([]);
  });

  it("keeps a dimmed country with no reason out of the tab order", async () => {
    // Below Escalation 3 nothing is closed, and a realign target list leaves e1 dim with no reason to give.
    await draw(asking(realign, 2));
    expect(marker("e1").dataset.pick).toBe("dim");
    expect(marker("e1").querySelector("button")!.getAttribute("tabindex")).toBe("-1");
  });
});

describe("a country out of reach for placing", () => {
  // LIO has influence in w1, w2, w3 and e1 of the fixture's map; Dunmoor (e2) is empty, and the placing leaves it out.
  const placing: Decision = {
    id: "d3",
    side: "lio",
    kind: "placeInfluence",
    options: { points: 2, countries: ["w1", "e1", "w2", "w3"] },
  };
  const why = "Out of reach: place next to your influence";

  it("dims, says why on a hover and to a screen reader, and answers nothing", async () => {
    await draw(asking(placing));
    const button = marker("e2").querySelector("button")!;
    expect(marker("e2").dataset.pick).toBe("dim");
    expect(button.title).toBe(`Dunmoor. ${why}`);
    expect(button.querySelector(".dm-sr")!.textContent).toMatch(new RegExp(`\\. ${why}$`));
    await act(async () => button.click());
    expect(sent).toEqual([]);
    expect(page.querySelectorAll("[data-why]")).toHaveLength(1);
  });

  it("says nothing in Test mode, which offers every choice so the rules refuse it", async () => {
    await draw(asking(placing), { everyChoice: true });
    expect(page.querySelector("[data-why]")).toBeNull();
  });
});

describe("a placing the points left do not pay for", () => {
  // SAE controls Birchmark (e1): SAE 2 against LIO 1 at stability 1, so a placing there costs 2.
  const placing: Decision = {
    id: "d2",
    side: "lio",
    kind: "placeInfluence",
    options: { points: 1, countries: ["w2", "e1"] },
  };

  it("dims and says Not enough points, while a country it can pay for glows", async () => {
    await draw(asking(placing));
    expect(marker("e1").dataset.pick).toBe("dim");
    expect(marker("e1").querySelector("button")!.title).toBe("Birchmark. Not enough points");
    expect(marker("e1").querySelector("button")!.getAttribute("aria-disabled")).toBe("true");
    expect(marker("w2").dataset.pick).toBe("glow");
    await act(async () => marker("e1").querySelector("button")!.click());
    expect(sent).toEqual([]);
  });

  it("says nothing with 2 points left", async () => {
    await draw(asking({ ...placing, options: { points: 2, countries: ["w2", "e1"] } }));
    expect(marker("e1").dataset.pick).toBe("glow");
  });
});

describe("Test mode, which offers every choice so the rules refuse it (everyChoice)", () => {
  const placing: Decision = {
    id: "d3",
    side: "lio",
    kind: "placeInfluence",
    options: { points: 1, countries: ["e1"] },
  };

  it("keeps a placing the points do not pay for a live pick, and sends it for the rules to refuse", async () => {
    await draw(asking(placing), { everyChoice: true });
    expect(marker("e1").dataset.pick).toBe("glow");
    expect(marker("e1").querySelector("button")!.title).toBe("");
    await act(async () => marker("e1").querySelector("button")!.click());
    expect(sent).toEqual([{ kind: "placeInfluence", country: "e1" }]);
  });

  it("adds no closed region's countries", async () => {
    await draw(asking(realign, 3), { everyChoice: true });
    expect(page.querySelector("[data-why]")).toBeNull();
  });
});

describe("a choice above the hand the coach refuses", () => {
  const coach: Unavailable = (v) => (v.kind === "realign" && v.country === null ? "The coach asks for Elmhaven" : null);

  it("is read as disabled, says why in one line it names, and sends nothing when tapped", async () => {
    await draw(asking(realign), { unavailable: coach });
    const stop = [...page.querySelectorAll("button")].find((b) => b.textContent === "Stop realigning")!;
    expect(stop.getAttribute("aria-disabled")).toBe("true");
    expect(stop.disabled).toBe(false);
    expect(stop.title).toBe("The coach asks for Elmhaven");
    const line = document.getElementById(stop.getAttribute("aria-describedby")!)!;
    expect(line.textContent).toBe("The coach asks for Elmhaven");
    expect(line.className).toBe("choice-why");
    await act(async () => stop.click());
    expect(sent).toEqual([]);
  });

  it("is an ordinary button that sends its answer without a reason", async () => {
    await draw(asking(realign));
    const stop = [...page.querySelectorAll("button")].find((b) => b.textContent === "Stop realigning")!;
    expect(stop.hasAttribute("aria-disabled")).toBe(false);
    expect(page.querySelector(".choice-why")).toBeNull();
    await act(async () => stop.click());
    expect(sent).toEqual([{ kind: "realign", country: null }]);
  });
});
