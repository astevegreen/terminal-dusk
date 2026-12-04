// What lies over the map picture, checked against the brightest and the darkest colour the map can show (#783, part 3).
// The browser test (overTheMap.e2e.ts) finds those two colours from the picture with each theme's filter and tints; this
// file holds the lists and the arithmetic, so a unit test can run them with made-up colours.
//
// Three kinds of setting are drawn over the picture, and every one named in OVER_THE_MAP is exactly one of them:
//  - a LAYER (the sea, a tint, a border, a leader, the place dot): it makes the map's brightest or darkest colour;
//  - a TEXT or a MARK on a backing: checked at 4.5:1 / 3:1 with the backing laid over each of the two colours;
//  - a TWO-TONE MARK (a focus ring, the pick's ring, a chip's edge): no one colour holds 3:1 against both a white snow
//    cap and a dark sea, so a mark is a pair: its own colour and the colour beside it (a dark halo, or the fill it
//    edges). It holds when the two stand 3:1 apart and, against each of the two map colours, at least one of them
//    stands 3:1 off it, so the mark shows on a bright place and on a dark one (WCAG's two-colour focus indicator).
import { OVER_THE_MAP, ratio, stackColours, colourOf, valueOf, type Pair } from "./contrastList.ts";
import { over, type Rgba } from "./cssReader.ts";

export type Extremes = { brightest: Rgba; darkest: Rgba };

/** The map's own layers, in the order the map draws them. They give the extremes; they carry no text. */
export const LAYERS = [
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
  "--map-area-edge",
  "--map-link",
  "--map-link-lit",
  "--map-leader",
  "--map-place",
  "--map-place-edge",
] as const;

/** A soft glow round a mark that already holds on its own (the touched country's outline is checked, with its halo). */
export const DECORATION = ["--map-touched-glow"] as const;

/** The opacity each layer is drawn at over what is under it (a setting), where it has one. */
export const LAYER_OPACITY: Readonly<Record<string, string>> = {
  "--map-border": "--map-border-opacity",
  "--map-link": "--map-link-opacity",
  "--map-link-lit": "--map-link-lit-opacity",
  "--map-leader": "--map-leader-opacity",
};

const text = (use: string, fg: string, ...stacks: string[][]): Pair[] =>
  stacks.map((on) => ({ fg, on, kind: "text", use }));
const mark = (use: string, fg: string, ...stacks: string[][]): Pair[] =>
  stacks.map((on) => ({ fg, on, kind: "mark", use }));

const BAR = ["--game-bar-bg"];
const REGION_NAMES = [0, 1, 2, 3, 4, 5].map((n) => `--map-region-name-${n}`).concat("--map-region-name-closed");
const PANEL = ["--game-panel-bg"];
const CHIP_ON_BAR = ["--strip-chip-bg", "--game-bar-bg"];
const BUTTON_ON_BAR = ["--game-button-bg", "--game-bar-bg"];
const BUTTON = ["--game-button-bg"];
const LABEL = ["--map-label-backing/--map-backing-opacity"];
const CREDIT = ["--map-credit-backing/--map-backing-opacity"];
const PLAQUE = ["--map-plaque-fill"];
const DETAILS = ["--map-details-fill"];
const TICKER = ["--game-ticker-bg", ...BAR];

/** Texts and marks on a backing that lies over the map: the stack's last layer is laid over the map's colour. */
export const MAP_PAIRS: Pair[] = [
  ...text("the word closed on a region's label", "--map-region-text-on-picture", LABEL),
  // A region's name is lettering with a dark outline, not a box (#881); the standing line beside it is the same.
  ...REGION_NAMES.flatMap((name) => text("a region's name on the map", name, ["--map-halo"])),
  ...REGION_NAMES.flatMap((name) => text("a region's name in the header", name, BAR)),
  ...text("LIO's standing on a region label", "--side-lio-text", ["--map-halo"]),
  ...text("SAE's standing on a region label", "--side-sae-text", ["--map-halo"]),
  ...text("LIO's standing where it has nothing", "--map-standing-none-lio", ["--map-halo"]),
  ...text("SAE's standing where it has nothing", "--map-standing-none-sae", ["--map-halo"]),
  ...text("the picture's credit", "--map-credit-text", CREDIT),
  ...text("a plaque's and a badge's text", "--map-marker-text", PLAQUE),
  ...text("the battleground mark on a plaque", "--map-battleground", PLAQUE),
  ...text("the details box", "--map-details-text", DETAILS),
  ...text("LIO's text on a plaque and the details box", "--side-lio-text", PLAQUE, DETAILS),
  ...text("SAE's text on a plaque and the details box", "--side-sae-text", PLAQUE, DETAILS),
  // The see-through bars and what stands on them, over the map's edges.
  ...text("status strip, banner, region header, replay strip", "--game-fg", BAR),
  ...text("drawers, sheets, lifted and decision cards", "--game-fg", PANEL),
  ...text("hand strip chips", "--game-fg", CHIP_ON_BAR),
  ...text("buttons on the bars, and the Map tools over the map", "--game-fg", BUTTON_ON_BAR, BUTTON),
  ...text("a half you can't pick, a greyed replay step", "--game-disabled-fg", BUTTON_ON_BAR, BUTTON, BAR, PANEL),
  ...text("the ticker line", "--game-ticker-fg", TICKER),
  ...text("the ticker's mark", "--game-ticker-mark-fg", ["--game-ticker-mark-bg", ...TICKER]),
  ...text("LIO's text on the bars", "--side-lio-text", BAR, PANEL, CHIP_ON_BAR),
  ...text("SAE's text on the bars", "--side-sae-text", BAR, PANEL, CHIP_ON_BAR),
  ...mark("a side's stripe on a plaque", "--side-lio-text", PLAQUE),
  ...mark("a side's stripe on a plaque", "--side-sae-text", PLAQUE),
  ...mark("a home box's frame", "--side-lio-text", PLAQUE),
  ...mark("a home box's frame", "--side-sae-text", PLAQUE),
  ...mark("a border of the bars", "--game-edge", BAR, PANEL),
  ...mark("the focus ring on a button over the map", "--game-fg", BAR, BUTTON),
];

/** A two-tone mark: its own colour and the colour beside it (a stack, as above). */
export type Tone = { main: string; beside: string[]; use: string };
const tone = (use: string, main: string, ...sides: string[][]): Tone[] =>
  sides.map((beside) => ({ main, beside, use }));
const HALO = ["--map-halo"];

export const TONES: Tone[] = [
  ...tone("the focus ring", "--map-focus", HALO),
  ...tone("the pick's ring", "--map-pick", HALO),
  ...tone("a touched country's outline", "--map-touched", HALO),
  ...tone("the pulse on a touched country", "--map-pulse-glow", HALO),
  ...tone("the ring on a battleground's badge", "--map-battleground", HALO),
  ...tone("LIO's home box pulse", "--side-lio-text", HALO),
  ...tone("SAE's home box pulse", "--side-sae-text", HALO),
  ...tone("the place dot", "--map-place", ["--map-place-edge"]),
  ...tone("the details box's edge", "--map-details-edge", DETAILS),
  ...tone("a dimmed country's edge", "--map-dim-edge", ["--map-dim-fill"]),
];

/** Every setting the lists above name, the layers' and the decoration's too. */
export const NAMED: string[] = [
  ...LAYERS,
  ...DECORATION,
  ...MAP_PAIRS.flatMap((p) => [p.fg, ...p.on]),
  ...TONES.flatMap((t) => [t.main, ...t.beside]),
]
  .flatMap((n) => n.split("/"))
  .filter((n) => OVER_THE_MAP.includes(n));

const opaque = (c: Rgba): Rgba => ({ ...c, a: 1 });

/** The brightest and darkest of `colours` by luminance. */
export const extremesOf = (colours: Rgba[]): Extremes => {
  const lum = (c: Rgba): number => ratio(c, { r: 0, g: 0, b: 0, a: 1 });
  const sorted = [...colours].sort((a, b) => lum(a) - lum(b));
  return { brightest: opaque(sorted.at(-1)!), darkest: opaque(sorted[0]!) };
};

/** The map's brightest and darkest colour, from the extremes of the picture in each state (alone, under each tint and
 *  the closed tint; the page measures them on a canvas) and then each line and the sea laid over those two. */
export function mapExtremes(theme: Map<string, string>, pictureStates: Extremes[]): Extremes {
  const found = pictureStates.flatMap((s) => [s.brightest, s.darkest]);
  for (const name of LAYERS) {
    const colour = colourOf(theme, name);
    const opacity = LAYER_OPACITY[name] === undefined ? 1 : Number(valueOf(theme, LAYER_OPACITY[name]));
    const line = { ...colour, a: colour.a * opacity };
    if (name === "--map-sea" || name === "--map-backdrop") found.push(opaque(line));
    else {
      const now = extremesOf(found);
      found.push(over(line, now.brightest), over(line, now.darkest));
    }
  }
  return extremesOf(found);
}

const both = (e: Extremes): Rgba[] => [e.brightest, e.darkest];

/** The lowest contrast of a text or mark pair with its backing laid over each of the map's two colours. */
export const worstOverMap = (theme: Map<string, string>, pair: Pair, e: Extremes): number => {
  const fg = colourOf(theme, pair.fg);
  return Math.min(
    ...both(e).flatMap((base) => stackColours(theme, pair.on, [base]).map((bg) => ratio(over(fg, bg), bg))),
  );
};

/** The lowest of a two-tone mark's checks: the two tones 3:1 apart, and over each map colour one of them 3:1 off it. */
export const worstTone = (theme: Map<string, string>, t: Tone, e: Extremes): number => {
  const main = colourOf(theme, t.main);
  const scores: number[] = [];
  for (const map of both(e)) {
    const a = over(main, map);
    for (const b of stackColours(theme, t.beside, [map])) {
      scores.push(ratio(a, b), Math.max(ratio(a, map), ratio(b, map)));
    }
  }
  return Math.min(...scores);
};
