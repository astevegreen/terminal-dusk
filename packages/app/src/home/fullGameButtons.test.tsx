// The home panel sells nothing on its game buttons: every entry reads and opens the same for everybody (owner, 27 Dec
// 2026). The way to the purchase is one entry of its own, "The Full Game", last, for a player who does not own it.
import { ERA_1_SHORT_BUTTON } from "@terminal-dusk/host/first-deck";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { button, treeOf } from "../online/test/screenTree.ts";
import { Home, OFFER_BUTTON } from "./HomeScreen.tsx";

const AI_ENTRIES = ["Play against the AI", "Play 1991 to 2027", ERA_1_SHORT_BUTTON];
const texts = (props: { owns?: boolean; checking?: boolean }): string[] =>
  treeOf(<Home onPick={() => {}} {...props} />).buttons.map((b) => b.text);

describe("the home panel's Full Game entry", () => {
  it("is the last entry, for a player who does not own the game, and opens the offer", () => {
    expect(OFFER_BUTTON).toBe("The Full Game");
    expect(texts({ owns: false }).at(-1)).toBe(OFFER_BUTTON);
    const picked: string[] = [];
    button(treeOf(<Home onPick={(screen) => picked.push(screen)} owns={false} />), OFFER_BUTTON).press();
    expect(picked).toEqual(["offer"]);
  });

  it("is not there for an owner, nor for a caller that does not say", () => {
    expect(texts({ owns: true })).not.toContain(OFFER_BUTTON);
    expect(texts({})).not.toContain(OFFER_BUTTON);
  });

  it("is not there while the check runs, and its row is kept so nothing moves when the answer comes", () => {
    expect(texts({ owns: false, checking: true })).not.toContain(OFFER_BUTTON);
    for (const props of [{ owns: false, checking: true }, { owns: true }])
      expect(renderToString(<Home onPick={() => {}} {...props} />)).toContain('class="home-offer-room"');
  });
});

describe("the home panel's games against the AI", () => {
  it.each([
    ["a free player", { owns: false }],
    ["an owner", { owns: true }],
    ["a player still being checked", { owns: false, checking: true }],
  ])("are plain and unlocked for %s", (_who, props) => {
    expect(texts(props).slice(0, 3)).toEqual(AI_ENTRIES);
    const picked: string[] = [];
    const tree = treeOf(<Home onPick={(screen) => picked.push(screen)} {...props} />);
    for (const name of AI_ENTRIES) button(tree, name).press();
    expect(picked).toEqual(["vsAi", "vsAiFuture", "vsAiFree"]);
    expect(renderToString(<Home onPick={() => {}} {...props} />)).not.toMatch(/home-tag|home-locked/);
  });
});
