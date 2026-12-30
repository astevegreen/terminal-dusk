// @vitest-environment happy-dom
// The coach's closing line after End coaching (playtest round 5): it shows at once, and folds away by itself to the
// "Coach" tab when the game moves on, with no OK needed. The tab still brings it back.
import { TUTORIAL_LESSONS } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { ScreenFlags, useReportFlag } from "../screenFlags.tsx";
import { testScreen } from "../test/screen.ts";
import { COACHING_OVER, TutorialCoach } from "./TutorialCoach.tsx";
import { NO_COACHING, type TutorialCoaching } from "./tutorialMatch.ts";

const { screen, render, press } = testScreen();
const teaching: TutorialCoaching = { ...NO_COACHING, text: "Say", chapter: "One", style: "coach", step: "0:0" };
const over: TutorialCoaching = { ...NO_COACHING, over: true, step: "over" };

const show = (coaching: TutorialCoaching, seq: number): Promise<void> =>
  render(<TutorialCoach lesson={TUTORIAL_LESSONS[0]!} coaching={coaching} seq={seq} />);
const folded = (): string | undefined => screen.querySelector<HTMLElement>(".tutorial-coach")?.dataset["folded"];

describe("the closing line after End coaching", () => {
  it("shows at once, then folds away when the game moves on, and stays away", async () => {
    await show(teaching, 4);
    await press("End coaching");
    await show(over, 4);
    expect(folded()).toBe("false");
    expect(screen.textContent).toContain(COACHING_OVER);
    await show(over, 5);
    expect(folded()).toBe("true");
    await show(over, 6);
    expect(folded()).toBe("true");
  });

  it("comes back from the Coach tab, and OK folds it again", async () => {
    await show(teaching, 4);
    await press("End coaching");
    await show(over, 5);
    await press("Coach");
    expect(folded()).toBe("false");
    await show(over, 6);
    expect(folded(), "opened by the player, it stays").toBe("false");
    await press("OK");
    expect(folded()).toBe("true");
  });

  it("stays until OK when the lesson ends by itself, so its last words are never missed", async () => {
    await show(teaching, 4);
    await show(over, 5);
    await show(over, 6);
    expect(folded()).toBe("false");
  });
});

describe("the coach beside the Lead cards panel (playtest round 6)", () => {
  function Leads({ open }: Readonly<{ open: boolean }>) {
    useReportFlag("opening", open);
    return null;
  }
  const at = (open: boolean): Promise<void> =>
    render(
      <ScreenFlags>
        <Leads open={open} />
        <TutorialCoach lesson={TUTORIAL_LESSONS[0]!} coaching={teaching} seq={4} />
      </ScreenFlags>,
    );
  const coach = (): HTMLElement => screen.querySelector<HTMLElement>(".tutorial-coach")!;

  it("waits while the panel is open, and says its words once it closes", async () => {
    await at(true);
    expect(coach().hidden).toBe(true);
    await at(false);
    expect(coach().hidden).toBe(false);
    expect(coach().textContent).toContain("Say");
  });
});
