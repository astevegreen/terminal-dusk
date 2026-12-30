// @vitest-environment happy-dom
// The AI game screen's part in Continue game: a saved game opens where it stands, with no side picker; New game
// afterwards goes to the side picker as ever; and a home menu game is kept on the device as it is played.
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { appGames } from "../appGames.ts";
import { memoryStore } from "../platform/storage.ts";
import { testScreen } from "../test/screen.ts";
import { REMOVE_SAVED, SAVED_GAME_STUCK } from "../refusalText.ts";
import { saveAiGame } from "./savedGame.ts";
import { readSavedGame } from "./test/readSavedGame.ts";
import type { KeptAiGame } from "./savedGame.ts";
import { standInAi } from "./test/standInAi.ts";
import { VsAiScreen } from "./VsAiScreen.tsx";

const { screen, render, press, button } = testScreen();
const clock = (): number => 1_700_000_000_000;
const SAVED: KeptAiGame = {
  slot: 0,
  v: 1,
  ruleset: firstDeckRuleset.id,
  game: "mapGame",
  human: "sae",
  tier: "hard",
  gameSeed: "resume-seed-a1",
  aiSeed: 3,
  moves: [],
};
const withoutSlot = (kept: KeptAiGame): Partial<KeptAiGame> => {
  const saved: Partial<KeptAiGame> = { ...kept };
  delete (saved as { slot?: number }).slot;
  return saved;
};
const screenOf = (props: { resume?: KeptAiGame; store?: ReturnType<typeof memoryStore> }) => (
  <VsAiScreen
    clock={clock}
    newSeed={() => "fresh-seed-b2"}
    newAiSeed={() => 4}
    makeAi={standInAi({ hold: true }).makeAi}
    game={appGames.mapGame}
    {...props}
  />
);

describe("continuing a saved game against the AI", () => {
  it("opens the saved side's game with no side picker", async () => {
    await render(screenOf({ resume: SAVED }));
    expect(button("Play as LIO")).toBeUndefined();
    expect(screen.textContent).toContain("You play SAE");
  });

  it("goes to the side picker from New game when the saved game cannot be opened", async () => {
    const broken: KeptAiGame = {
      ...SAVED,
      moves: [{ side: "sae", decisionId: "no-such-decision", expectedSeq: 0, value: { kind: "yesNo", yes: true } }],
    };
    await render(screenOf({ resume: broken }));
    expect(button("Play as LIO")).toBeUndefined();
    await press("New game");
    expect(button("Play as LIO")).toBeDefined();
    expect(button("Play as SAE")).toBeDefined();
  });

  it("says a saved game that cannot be opened is still there, and removes it only when asked", async () => {
    const store = memoryStore();
    const broken: KeptAiGame = {
      ...SAVED,
      moves: [{ side: "sae", decisionId: "no-such-decision", expectedSeq: 0, value: { kind: "yesNo", yes: true } }],
    };
    await saveAiGame(store, 0, broken);
    await render(screenOf({ resume: broken, store }));
    expect(screen.querySelector('[role="alert"]')?.textContent).toBe(SAVED_GAME_STUCK);
    expect(await readSavedGame(store)).toEqual(withoutSlot(broken));
    await press(REMOVE_SAVED);
    expect(await readSavedGame(store)).toBeNull();
    expect(button("Play as LIO")).toBeDefined();
  });

  it("keeps a home menu game on the device once a side is picked", async () => {
    const store = memoryStore();
    await render(screenOf({ store }));
    await press("Play as LIO");
    const saved = await readSavedGame(store);
    expect(saved?.game).toBe("mapGame");
    expect(saved?.human).toBe("lio");
    expect(saved?.gameSeed).toBe("fresh-seed-b2");
  });
});
