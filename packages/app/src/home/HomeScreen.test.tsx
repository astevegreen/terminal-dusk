// The home screen (#769; docs/design/screen-layout.md, Home menu): the world picture behind one slim panel with today's
// entries, the AI difficulty and the sound controls. What it looks like at 844x390 and 1280x800 is checked in a browser
// by e2e/home.e2e.ts.
import { ERA_1_SHORT_BUTTON } from "@terminal-dusk/host/first-deck";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SoundSettingsContext } from "../audio/soundControls.tsx";
import { soundSettings } from "../audio/soundSettings.ts";
import { WORLD_ART } from "../game/map/world/worldArt.ts";
import { treeOf, button } from "../online/test/screenTree.ts";
import { silentAudio } from "../platform/audio.ts";
import { memoryStore } from "../platform/storage.ts";
import { Home } from "./HomeScreen.tsx";
import type { Screen } from "./HomeScreen.tsx";

const ENTRIES: readonly (readonly [string, Screen])[] = [
  ["Play against the AI", "vsAi"],
  ["Play 1991 to 2027", "vsAiFuture"],
  [ERA_1_SHORT_BUTTON, "vsAiFree"],
  ["Tutorial", "tutorial"],
  ["Continue game", "continue"],
  ["Play online", "online"],
  ["Replays", "replays"],
  ["Codex", "codex"],
  ["Settings", "settings"],
  ["Test mode", "testMode"],
];

const home = (extra: Partial<Parameters<typeof Home>[0]> = {}) => <Home onPick={() => {}} {...extra} />;
const html = (extra: Partial<Parameters<typeof Home>[0]> = {}): string => renderToString(home(extra));
const radios = (out: string): string[] => [...out.matchAll(/<input[^>]*name="ai-difficulty"[^>]*>/g)].map((m) => m[0]);

describe("the map behind the menu (#769)", () => {
  it("is the world picture with its tinted countries and borders, hidden from readers", () => {
    const out = html();
    expect(out).toMatch(/<div class="home-map" aria-hidden="true"/);
    // Its file arrives after the first screen (artLayer.dom.test.tsx): the first frame has the box, with no src.
    expect(out).toMatch(/<img class="dm-picture" alt=""/);
    expect(out).not.toContain("data:image");
    expect(out.match(/class="dm-tint"/g)).toHaveLength(6);
    expect(out).toContain('class="dm-borders"');
  });

  it("has no markers, region names, standings or home boxes", () => {
    const out = html();
    for (const name of ["dm-marker", "dm-region", "dm-home", "region-chip", "dm-leader", "dm-link"])
      expect(out).not.toContain(name);
  });

  it("credits the picture", () => {
    expect(html()).toContain(WORLD_ART.credit);
  });
});

describe("the menu panel (#769)", () => {
  it("names the game and holds today's entries in order", () => {
    const out = html();
    expect(out).toMatch(/<h1[^>]*>Terminal Dusk<\/h1>/);
    expect(treeOf(home({ testMode: true })).buttons.map((b) => b.text)).toEqual(ENTRIES.map(([text]) => text));
  });

  it("calls onPick with today's screen for each entry", () => {
    const picked: Screen[] = [];
    const tree = treeOf(<Home onPick={(screen) => picked.push(screen)} testMode />);
    for (const [text] of ENTRIES) button(tree, text).press();
    expect(picked).toEqual(ENTRIES.map(([, screen]) => screen));
  });

  it("has no Test mode entry in a release build, where the app leaves testMode out (#911)", () => {
    const texts = treeOf(home()).buttons.map((b) => b.text);
    expect(texts).not.toContain("Test mode");
    expect(texts).toEqual(ENTRIES.filter(([, screen]) => screen !== "testMode").map(([text]) => text));
    expect(treeOf(home({ testMode: false })).buttons.map((b) => b.text)).not.toContain("Test mode");
  });

  it("shows the app's notice, such as the check of what the player owns", () => {
    expect(html({ notice: <p>checking now</p> })).toContain("<p>checking now</p>");
  });

  it("offers Easy, Medium and Hard under AI difficulty, with Medium chosen when none is given (#508)", () => {
    const out = html();
    expect(out).toContain("<legend>AI difficulty</legend>");
    const inputs = radios(out);
    expect(inputs.map((r) => /value="(\w+)"/.exec(r)?.[1])).toEqual(["easy", "medium", "hard"]);
    expect(inputs.map((r) => r.includes("checked"))).toEqual([false, true, false]);
    for (const name of ["Easy", "Medium", "Hard"])
      expect(out).toMatch(new RegExp(`min-height:44px[^>]*><input[^>]*>${name}</label>`));
  });

  it("shows the difficulty it is given as chosen, and asks for the one tapped", () => {
    expect(radios(html({ tier: "hard" })).map((r) => r.includes("checked"))).toEqual([false, false, true]);
    const asked: string[] = [];
    const tree = treeOf(<Home onPick={() => {}} onTier={(tier) => asked.push(tier)} />);
    const inputs = tree.inputs.filter((input) => input.name === "ai-difficulty");
    expect(inputs).toHaveLength(3);
    for (const input of inputs) input.change();
    expect(asked).toEqual(["easy", "medium", "hard"]);
  });

  it("is read and tabbed through in order: entries, difficulty, sound, then Test mode off the panel, each with a name, no positive tabIndex", async () => {
    const settings = soundSettings(memoryStore(), silentAudio());
    await settings.loaded;
    const out = renderToString(
      <SoundSettingsContext.Provider value={settings}>{home({ testMode: true })}</SoundSettingsContext.Provider>,
    );
    const marks = [
      ...ENTRIES.filter(([, screen]) => screen !== "testMode").map(([text]) => `>${text}</button>`),
      ">Easy</label>",
      ">Medium</label>",
      ">Hard</label>",
      ">Mute</button>",
      ">Test mode</button>",
    ].map((mark) => out.indexOf(mark));
    for (const mark of marks) expect(mark).toBeGreaterThan(-1);
    expect([...marks].sort((a, b) => a - b)).toEqual(marks);
    // Nothing else takes the focus: the entries, three radios, Mute and Test mode.
    expect(out.match(/<button/g)).toHaveLength(ENTRIES.length + 1);
    expect(out.match(/<input/g)).toHaveLength(3);
    expect(out).not.toMatch(/tabindex/i);
  });
});
