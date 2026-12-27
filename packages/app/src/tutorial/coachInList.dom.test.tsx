// @vitest-environment happy-dom
// The coach's words while the List is open (27 Dec 2026 playtest): a step that speaks of the drawn map has words of its
// own for the List, so the coach never asks for a glowing country that isn't on the screen. The List is opened inside
// the game and the coach stands beside it, so the page's own provider must carry the flag between them.
import { TUTORIAL_LESSONS } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { GamePage } from "../game/GamePage.tsx";
import { ScreenFlags, useReportFlag } from "../screenFlags.tsx";
import { testScreen } from "../test/screen.ts";
import { TutorialCoach } from "./TutorialCoach.tsx";
import { NO_COACHING, type TutorialCoaching } from "./tutorialMatch.ts";

const { screen: page, render } = testScreen();

const coaching: TutorialCoaching = {
  ...NO_COACHING,
  text: "Tap a glowing country.",
  why: "The middle number.",
  inList: { text: "Tap a Place button.", why: "The number beside a name." },
  chapter: "Placing influence",
  style: "hint",
  step: "2:0",
};

function ListOpen({ on }: Readonly<{ on: boolean }>) {
  useReportFlag("list", on);
  return null;
}
const show = (list: boolean, words = coaching) =>
  render(
    <GamePage theme="terminal">
      <ScreenFlags>
        <ListOpen on={list} />
      </ScreenFlags>
      <TutorialCoach lesson={TUTORIAL_LESSONS[0]!} coaching={words} />
    </GamePage>,
  );
const said = (): string => page.querySelector(".tutorial-coach-body")?.textContent ?? "";

describe("the coach while the List is open", () => {
  it("says the List's words, and the map's again once the map is back", async () => {
    await show(true);
    expect(said()).toContain("Tap a Place button.");
    expect(said()).not.toContain("glowing");
    await show(false);
    expect(said()).toContain("Tap a glowing country.");
  });

  it("gives the List's fuller words behind Why?", async () => {
    await show(true);
    const why = [...page.querySelectorAll("button")].find((b) => b.textContent === "Why?")!;
    await render(null);
    await show(true);
    expect(why).toBeDefined();
    const again = [...page.querySelectorAll("button")].find((b) => b.textContent === "Why?")!;
    again.click();
    await show(true);
    expect(said()).toContain("The number beside a name.");
    expect(said()).not.toContain("middle number");
  });

  it("keeps a step's own words when it has none for the List", async () => {
    await show(true, { ...coaching, inList: null });
    expect(said()).toContain("Tap a glowing country.");
  });
});
