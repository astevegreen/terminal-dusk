// The contrast list of the era themes (#783, part 2): every text setting with the backing it sits on, and every
// non-text mark (an outline, a focus ring, a stripe, an emblem, the deadline ring) with what is next to it. The
// checks are in eraContrast.test.ts; the list is here so the scan can ask "is this setting in it?".
//
// A backing is a stack, top first: a see-through backing is laid over the one under it, and the last is laid over
// the game's own background (`--game-bg`). A gradient counts each of its colours laid over its base.
// What lies over the map picture is part 3's (the browser test over the map's brightest and darkest colour).
import {
  backingColours,
  gameStylesheets,
  over,
  parseColour,
  screenStylesheets,
  settingsOf,
  type Rgba,
} from "./cssReader.ts";

export type Pair = {
  /** The text, or the mark. */
  fg: string;
  /** The backing stack it sits on, top first. */
  on: string[];
  /** text: 4.5:1. mark: 3:1. */
  kind: "text" | "mark";
  /** The piece and the state it stands for, for the failure message. */
  use: string;
};

const text = (use: string, fg: string, ...stacks: string[][]): Pair[] =>
  stacks.map((on) => ({ fg, on, kind: "text", use }));
const mark = (use: string, fg: string, ...stacks: string[][]): Pair[] =>
  stacks.map((on) => ({ fg, on, kind: "mark", use }));

const BAR = ["--game-bar-bg"];
const PANEL = ["--game-panel-bg"];
const CHIP = ["--strip-chip-bg"];
const BUTTON_ON_BAR = ["--game-button-bg", "--game-bar-bg"];
const BUTTON_ON_PANEL = ["--game-button-bg", "--game-panel-bg"];
const PLAQUE = ["--map-plaque-fill"];
const DARK_PANELS = [["--game-bg"], BAR, PANEL, CHIP, PLAQUE, ["--map-details-fill"]];
const TONES = [0, 1, 2, 3, 4, 5].map((n) => `--map-tone-${n}`);

const GAME_PAIRS: Pair[] = [
  // Text, normal.
  ...text("the root and the List", "--game-fg", ["--game-bg"]),
  ...text("status strip, banner, region header, end panels, replay strip", "--game-fg", BAR),
  ...text("drawers, sheets, lifted and decision cards, scoring, menu", "--game-fg", PANEL),
  ...text("hand strip chips and pile cards", "--game-fg", CHIP),
  ...text("buttons on the bars and on the panels", "--game-fg", BUTTON_ON_BAR, BUTTON_ON_PANEL),
  ...text("the ticker line, and a refused answer or warning in it", "--game-ticker-fg", ["--game-ticker-bg", ...BAR]),
  ...text("the ticker's mark", "--game-ticker-mark-fg", ["--game-ticker-mark-bg", "--game-ticker-bg", ...BAR]),
  ...text("the Yes half, and a chosen chip", "--decision-yes-fg", ["--decision-yes-bg"]),
  // Text, disabled.
  ...text(
    "a half you can't pick, a greyed replay step",
    "--game-disabled-fg",
    BUTTON_ON_BAR,
    BUTTON_ON_PANEL,
    BAR,
    PANEL,
  ),
  ...text("the Yes half, disabled", "--decision-disabled-fg", ["--decision-disabled-bg"]),
  // Text on the sides' colours, the markers and the map's boxes.
  ...text("a side's chip, badge, box, marker", "--map-marker-text", ["--map-lio"], ["--map-sae"], ["--map-none"]),
  ...text("a plaque", "--map-marker-text", PLAQUE),
  ...text("what a pick costs or needs", "--map-mark-text", ["--map-pick"]),
  ...text("what a pick needs, when it causes a crisis", "--map-mark-crisis-text", ["--map-mark-crisis"]),
  ...text("the battleground mark on a plaque", "--map-battleground", PLAQUE),
  ...text("the details box", "--map-details-text", ["--map-details-fill"]),
  ...text("a region chip", "--map-chip-text", ["--map-lio"], ["--map-sae"]),
  // LIO's and SAE's coloured text: on the light boxes the map's colours do; on the dark panels, their own settings.
  ...text("LIO's number on a light badge", "--map-lio", ["--map-badge-fill"]),
  ...text("SAE's number on a light badge", "--map-sae", ["--map-badge-fill"]),
  ...text("LIO's text on a dark panel", "--side-lio-text", ...DARK_PANELS),
  ...text("SAE's text on a dark panel", "--side-sae-text", ...DARK_PANELS),
  // Region labels on a map with no picture (over the picture is part 3's).
  ...text("a region's label", "--map-region-text", ...TONES.map((tone) => [tone])),
  ...text("a closed region's label", "--map-region-text-closed", ["--map-closed"]),
  // Non-text marks, 3:1 against what is next to them.
  ...mark("a border", "--game-edge", ["--game-bg"], BAR, PANEL, CHIP),
  ...mark("the focus ring, the open tab's bar, a lit segment", "--game-fg", ["--game-bg"], BAR, PANEL, CHIP, [
    "--track-bg",
  ]),
  ...mark(
    "the focus ring on the Map tools",
    "--map-focus",
    BUTTON_ON_BAR,
    ["--game-bg"],
    ["--map-details-fill"],
    PLAQUE,
  ),
  ...mark("the Yes half's backing", "--decision-yes-bg", BAR, PANEL),
  ...mark("a disabled Yes half's backing", "--decision-disabled-bg", BAR, PANEL),
  ...mark("the divider between the halves, a half's outline", "--decision-no-edge", BUTTON_ON_BAR, PANEL),
  ...mark("the score track's middle and marker", "--track-middle", ["--track-bg"]),
  ...mark("the score marker on the track", "--track-marker", ["--track-bg"]),
  ...mark("the tech race marker on its track, LIO's", "--strip-lio", ["--track-bg"]),
  ...mark("the tech race marker on its track, SAE's", "--strip-sae", ["--track-bg"]),
  ...mark(
    "the score marker's edge, on the marker and at the track's two ends",
    "--track-marker-edge",
    ["--track-marker"],
    ["--strip-lio"],
    ["--strip-sae"],
  ),
  ...mark("the deadline ring's unfilled track", "--emblem-ring-track", BAR),
  ...mark("a side's stripe, emblem and deadline ring", "--strip-lio", BAR, CHIP, PANEL),
  ...mark("a side's stripe, emblem and deadline ring", "--strip-sae", BAR, CHIP, PANEL),
  ...mark("the neutral stripe", "--strip-neutral", BAR, CHIP, PANEL),
  ...mark("the emblem's sign on its disc", "--emblem-mark", ["--strip-lio"], ["--strip-sae"]),
  // The four elements that no longer fade by opacity (#783, part 3): a country you can't pick (the List's badge and
  // box, a map marker), a side chip with nothing in the region, and the unlit emblem each have a dimmed colour.
  ...text("a country you can't pick, a side chip with nothing there", "--map-dim-text", ["--map-dim-fill"]),
  ...mark("the dimmed country's and chip's edge", "--map-dim-edge", ["--map-dim-fill"], ["--game-bg"]),
  ...mark("the unlit emblem's disc", "--emblem-dim-disc", BAR),
  ...mark("the unlit emblem's sign", "--emblem-dim-mark", ["--emblem-dim-disc"]),
  // The deadline ring: its fill against its thinner, unfilled track, which itself stands 3:1 off the bar.
  ...mark("the deadline ring's fill on its track", "--strip-lio", ["--emblem-ring-track", ...BAR]),
  ...mark("the deadline ring's fill on its track", "--strip-sae", ["--emblem-ring-track", ...BAR]),
  // The card's placeholder picture: the side's colour at --card-picture-opacity, with the border on it.
  ...mark(
    "a card placeholder's frame",
    "--card-picture-edge",
    ["--strip-lio/--card-picture-opacity", ...PANEL],
    ["--strip-sae/--card-picture-opacity", ...PANEL],
    ["--strip-neutral/--card-picture-opacity", ...PANEL],
  ),
  ...mark("a plaque's and a badge's neutral edge", "--side-none-text", PLAQUE),
  ...mark("the pick's ring on a List country", "--map-pick-glow", ["--game-bg"]),
  ...mark("the pick's ring on a plaque", "--map-pick", PLAQUE),
  ...mark("a touched country's outline", "--map-touched", PLAQUE),
];

/** The screens around a game (#784): the home menu, the plain screens, the tutorial's coach and offer. They wear a
 *  theme's furniture settings on the game's own background, so each text and mark they add is listed here. */
const BUTTON_ON_SCREEN = ["--game-button-bg", "--game-bg"];
const SCREEN_PAIRS: Pair[] = [
  ...text("the plain screens' lettering, and the page's loading line", "--game-fg", ["--game-bg"]),
  ...text("a button, an input and a summary on a plain screen", "--game-fg", BUTTON_ON_SCREEN, BUTTON_ON_PANEL),
  ...text("a disabled button on a plain screen", "--game-disabled-fg", BUTTON_ON_SCREEN, ["--game-bg"]),
  ...text("the chosen entry on the home panel", "--game-fg", ["--screen-chosen-bg"]),
  ...text("the picture's credit on its plaque, the home panel's text", "--game-fg", PLAQUE, PANEL),
  ...text("the tutorial's coach and its buttons", "--game-fg", PANEL, BUTTON_ON_PANEL),
  ...mark("a plain screen's border and the coach's frame", "--game-edge", ["--game-bg"], PANEL),
  ...mark("the coach's ring on the panels it points at", "--coach-ring", ["--game-bg"], PANEL, BAR),
  ...mark("the coach ring's dark edge on the ring", "--coach-ring-edge", ["--coach-ring"]),
];
export const PAIRS: Pair[] = [...GAME_PAIRS, ...SCREEN_PAIRS];

/** Settings of the map's own layers: they lie over the world picture, and part 3's browser test checks them against
 *  the brightest and the darkest colour the map can show. Each is named here so nothing else joins them. */
export const OVER_THE_MAP = [
  "--map-backdrop",
  "--map-sea",
  "--map-tint-0",
  "--map-tint-1",
  "--map-tint-2",
  "--map-tint-3",
  "--map-tint-4",
  "--map-tint-5",
  "--map-tint-closed",
  "--map-border",
  "--map-leader",
  "--map-place",
  "--map-place-edge",
  "--map-area-edge",
  "--map-link",
  "--map-link-lit",
  "--map-region-text-on-picture",
  "--map-region-name-0",
  "--map-region-name-1",
  "--map-region-name-2",
  "--map-region-name-3",
  "--map-region-name-4",
  "--map-region-name-5",
  "--map-region-name-closed",
  "--map-standing-none-lio",
  "--map-standing-none-sae",
  "--map-credit-text",
  "--map-details-edge",
  "--map-country-focus",
  "--map-pulse-glow",
  // Part 3: the backings and the halo the map's text and marks sit on.
  "--map-halo",
  "--map-label-backing",
  "--map-credit-backing",
];

const stylesheets = gameStylesheets();
/** Every setting the game's own stylesheets give, with its neutral value. */
export const neutral = new Map(
  [...stylesheets, ...screenStylesheets()]
    .filter(({ name }) => !name.startsWith("game/themes/"))
    .flatMap(({ css }) => [...settingsOf(css)]),
);
export const themeSettings = (name: string): Map<string, string> =>
  settingsOf(stylesheets.find((s) => s.name === `game/themes/${name}.css`)!.css);

const ALIAS = /^var\((--[a-z0-9-]+)(?:,([^)]+))?\)$/;
/** A setting's value in a theme, following a setting that is only another setting. */
export const valueOf = (theme: Map<string, string>, name: string): string => {
  let value = theme.get(name) ?? neutral.get(name) ?? "";
  for (let hops = 0; hops < 10; hops++) {
    const alias = ALIAS.exec(value);
    if (!alias) break;
    value = theme.get(alias[1]!) ?? neutral.get(alias[1]!) ?? alias[2] ?? "";
  }
  return value;
};

/** The setting, and each setting it is an alias of in the neutral sheets. */
export const chainOf = (name: string): string[] => {
  const chain = [name];
  for (let hops = 0; hops < 10; hops++) {
    const alias = ALIAS.exec(neutral.get(chain.at(-1)!) ?? "");
    if (!alias) break;
    chain.push(alias[1]!);
  }
  return chain;
};

export const channel = (c: number): number => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
export const luminance = (c: Rgba): number => 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
export const ratio = (a: Rgba, b: Rgba): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

/** The settings a pair names: a stack entry "--a/--b" is the colour --a at the opacity --b. */
export const namesOf = (pair: Pair): string[] => [pair.fg, ...pair.on].flatMap((n) => n.split("/"));

export const colourOf = (theme: Map<string, string>, name: string): Rgba => {
  const colour = parseColour(valueOf(theme, name));
  if (!colour) throw new Error(`${name} is not one colour: "${valueOf(theme, name)}"`);
  return colour;
};

/** One layer of a stack laid over `below`: a setting's colours, or "--a/--b", the colour --a at the opacity --b. */
const layer = (theme: Map<string, string>, name: string, below: Rgba): Rgba[] => {
  const [colour, opacity] = name.split("/");
  if (opacity === undefined) return backingColours(valueOf(theme, name), below);
  const c = colourOf(theme, colour!);
  return [over({ ...c, a: c.a * Number(valueOf(theme, opacity)) }, below)];
};

/** Every opaque colour a stack can show: the last laid over `base` (the game's background unless given; the map's
 *  brightest or darkest colour for what lies over the map), each above it over those. */
export const stackColours = (theme: Map<string, string>, names: string[], base?: Rgba[]): Rgba[] => {
  let under = base ?? [over(colourOf(theme, "--game-bg"), { r: 0, g: 0, b: 0, a: 1 })];
  for (const name of [...names].reverse()) under = under.flatMap((below) => layer(theme, name, below));
  return [...new Map(under.map((c) => [`${c.r},${c.g},${c.b}`, c])).values()];
};

/** The lowest contrast of a pair in a theme, with the backing colour it came at. */
export const worst = (theme: Map<string, string>, pair: Pair, base?: Rgba[]): number => {
  const fg = colourOf(theme, pair.fg);
  return Math.min(...stackColours(theme, pair.on, base).map((bg) => ratio(over(fg, bg), bg)));
};
