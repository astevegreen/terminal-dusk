// @vitest-environment happy-dom
// The Resign item in an online game's menu: it asks first, and only the confirm concedes. The game is the real one
// over the fake Supabase.
import { describe, expect, it } from "vitest";
import { testScreen } from "../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { Shown } from "./OnlineGameScreen.tsx";
import type { PlaySetup } from "./OnlineGameScreen.tsx";
import { onlineRig, poll } from "./test/onlineRig.ts";

const { screen, render, button, press: tap } = testScreen();
const play = { label: cardName, question: cardQuestion, affiliation: cardAffiliation } as unknown as PlaySetup;
const ASK = "Are you sure? You lose this game.";

async function started() {
  const r = onlineRig("alice", { clock: null });
  await poll(r);
  const draw = () => render(<Shown game={r.game} play={play} onBack={() => {}} />);
  await draw();
  return { r, draw };
}

describe("Resign in an online game's menu", () => {
  it("is in the menu, and asks before it does anything", async () => {
    const { r } = await started();
    expect(button("Resign")).toBeDefined();
    expect(screen.textContent).not.toContain(ASK);
    await tap("Resign");
    expect(screen.textContent).toContain(ASK);
    expect(button("Keep playing")).toBeDefined();
    expect(r.fake.current().record.status.kind).toBe("active");
  });

  it("Keep playing closes the question and the game goes on", async () => {
    const { r } = await started();
    await tap("Resign");
    await tap("Keep playing");
    expect(screen.textContent).not.toContain(ASK);
    expect(button("Resign")).toBeDefined();
    expect(r.fake.current().record.status.kind).toBe("active");
  });

  it("the confirm concedes: the other side wins and the result screen shows the loss", async () => {
    const { r, draw } = await started();
    await tap("Resign");
    await tap("Resign");
    expect(r.fake.current().record.status).toEqual({ kind: "over", winner: "sae", reason: "resigned" });
    await poll(r);
    await draw();
    const text = screen.textContent ?? "";
    expect(text).toContain("SAE wins");
    expect(text).toContain("you resigned");
    expect(button("Resign")).toBeUndefined();
  });
});
