// Reads the game's stylesheets for the era-theme checks (#783, part 1). It sits in e2e/ because it reads files with
// Node (an imported stylesheet reaches a Vitest test as an empty file). It reads every stylesheet the game uses,
// the settings (CSS variables) each gives, colours as #rrggbb or rgb()/rgba() with an alpha, gradients, and finds
// the colours, backings and opacities a rule hard-codes instead of taking from a setting.
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export type Rgba = { r: number; g: number; b: number; a: number };

/** The path of a file under packages/app/src, from its name such as "game/map/drawnMap.css". */
export const srcPath = (name: string): string => fileURLToPath(new URL(`../src/${name}`, import.meta.url));

export const withoutComments = (css: string): string => css.replaceAll(/\/\*[\s\S]*?\*\//g, "");

const stylesheetsIn = (dirs: string[]): { name: string; css: string }[] =>
  dirs
    .flatMap((dir) =>
      (readdirSync(srcPath(dir), { recursive: true }) as string[])
        .map((file) => file.replaceAll("\\", "/"))
        .filter((file) => file.endsWith(".css"))
        .map((file) => `${dir}/${file}`),
    )
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({ name, css: readFileSync(srcPath(name), "utf8") }));

/** The stylesheets the game uses: every one in the game's and the replay's folders, the themes' own included. */
export const gameStylesheets = (): { name: string; css: string }[] => stylesheetsIn(["game", "replay"]);

/** The stylesheets of the screens around a game (#784): the shared screen look, the home menu and the tutorial's coach
 *  and offer. The era themes, which style them too, are in gameStylesheets. */
export const screenStylesheets = (): { name: string; css: string }[] => stylesheetsIn(["screen", "home", "tutorial"]);

/** Each setting a stylesheet gives a value, with the first value it gives. */
export const settingsOf = (css: string): Map<string, string> => {
  const found = new Map<string, string>();
  for (const m of withoutComments(css).matchAll(/(--[a-z0-9][a-z0-9-]*):([^;}]*)/g))
    if (!found.has(m[1]!)) found.set(m[1]!, m[2]!.replaceAll(/\s+/g, " ").trim());
  return found;
};

const COLOUR = /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i;
/** A setting of the look: its value is a colour, or it is a font, a filter, a shadow or an opacity (a backing's). */
export const isLook = (name: string, value: string): boolean =>
  COLOUR.test(value) || /-font$|filter|shadow|-opacity$/.test(name);

const channelAlpha = (part: string | undefined): number => {
  if (part === undefined) return 1;
  return part.endsWith("%") ? Number.parseFloat(part) / 100 : Number(part);
};

/** One colour as #rgb, #rrggbb, #rrggbbaa, rgb() or rgba() (commas or spaces, an alpha after a comma or a slash);
 *  null when the text is not exactly one colour. */
export const parseColour = (text: string): Rgba | null => {
  const t = text.trim();
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(t);
  if (hex) {
    const h = hex[1]!.length <= 4 ? [...hex[1]!].map((c) => c + c).join("") : hex[1]!;
    const [r, g, b, a] = [0, 2, 4, 6].map((i) => (h.length > i ? Number.parseInt(h.slice(i, i + 2), 16) : 255));
    return { r: r!, g: g!, b: b!, a: Math.round((a! / 255) * 100) / 100 };
  }
  const fn = /^rgba?\(([^)]*)\)$/i.exec(t);
  if (!fn) return null;
  const parts = fn[1]!.split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3 || parts.length > 4) return null;
  const channel = (p: string): number => (p.endsWith("%") ? (Number.parseFloat(p) * 255) / 100 : Number(p));
  const [r, g, b] = parts.slice(0, 3).map(channel);
  const alpha = channelAlpha(parts[3]);
  if ([r, g, b, alpha].some((n) => Number.isNaN(n))) return null;
  return { r: r!, g: g!, b: b!, a: alpha };
};

/** `top` laid over `under` (the result is opaque when `under` is). */
export const over = (top: Rgba, under: Rgba): Rgba => {
  const a = top.a + under.a * (1 - top.a);
  const mix = (t: number, u: number): number => Math.round((t * top.a + u * under.a * (1 - top.a)) / (a || 1));
  return { r: mix(top.r, under.r), g: mix(top.g, under.g), b: mix(top.b, under.b), a: a };
};

/** A value split at its top-level commas (not those inside rgb( ) or a gradient's brackets). */
const splitTop = (value: string): string[] => {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    const c = value[i];
    if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (c === "," && depth === 0) {
      parts.push(value.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(value.slice(start));
  return parts.map((p) => p.trim()).filter(Boolean);
};

/** Every colour a backing value shows, each laid over what is under it: a backing is layers, the last a plain
 *  colour (the base) and the ones before it gradients. Gives the base over `under`, then each colour of each gradient
 *  over that base, so text is checked against the lightest and the darkest the backing can show. */
export const backingColours = (value: string, under: Rgba): Rgba[] => {
  const layers = splitTop(value);
  const last = layers.at(-1) ?? "";
  const baseColour = parseColour(last);
  if (!baseColour) throw new Error(`The backing "${value}" does not end in a plain colour`);
  const base = over(baseColour, under);
  const found = [base];
  for (const layer of layers.slice(0, -1)) {
    if (!/gradient\(/.test(layer)) throw new Error(`The backing layer "${layer}" is not a gradient`);
    for (const m of layer.matchAll(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi)) {
      const stop = parseColour(m[0]);
      if (!stop) throw new Error(`The colour "${m[0]}" in "${layer}" cannot be read`);
      found.push(over(stop, base));
    }
  }
  return found;
};

export type Declaration = { selector: string; at: string; prop: string; value: string };

/** Each declaration of a stylesheet with its selector and its at-rules; @keyframes are skipped (their steps animate
 *  a decoration, they do not dim a text). */
export const declarations = (css: string): Declaration[] => {
  const text = withoutComments(css);
  const found: Declaration[] = [];
  const stack: string[] = [];
  let buffer = "";
  const flush = (): void => {
    const colon = buffer.indexOf(":");
    const prop = buffer.slice(0, colon).trim();
    const value = buffer.slice(colon + 1).trim();
    buffer = "";
    if (
      colon < 1 ||
      !/^[a-z-]+$/i.test(prop) ||
      value === "" ||
      stack.some((s) => s.startsWith("@keyframes")) ||
      stack.length === 0
    )
      return;
    const rules = stack.filter((s) => !s.startsWith("@"));
    found.push({
      selector: rules.at(-1) ?? "",
      at: stack.filter((s) => s.startsWith("@")).join(" "),
      prop,
      value: value.replaceAll(/\s+/g, " "),
    });
  };
  for (const ch of text) {
    if (ch === "{") {
      stack.push(buffer.trim().replaceAll(/\s+/g, " "));
      buffer = "";
    } else if (ch === "}") {
      flush();
      stack.pop();
    } else if (ch === ";") flush();
    else buffer += ch;
  }
  return found;
};

const NAMED = new Set(
  "white black red green blue yellow orange purple gray grey silver maroon navy teal lime aqua fuchsia olive pink brown gold cyan magenta".split(
    " ",
  ),
);
const FUNCTION = /\b(?:rgb|hsl|hwb|oklab|oklch|lab|lch)a?\(/i;
const hasNamedColour = (value: string): boolean =>
  value
    .toLowerCase()
    .split(/[^a-z-]+/)
    .some((word) => NAMED.has(word));

/** What a stylesheet hard-codes: a declaration (not a setting's own definition) with a colour in it, an opacity that
 *  is a number, or an opacity from a setting on an element not named in `mayDim` (that dims its text). `transparent`
 *  and `currentcolor` are no colour of their own. */
export const hardCoded = (css: string, mayDim: readonly string[]): Declaration[] =>
  declarations(css).filter(({ selector, prop, value }) => {
    if (prop.startsWith("--")) return false;
    if (prop === "opacity") return !(value.startsWith("var(") && mayDim.includes(selector));
    if (prop.endsWith("-opacity") && !value.startsWith("var(")) return true;
    if (prop === "filter" && /opacity\(/i.test(value)) return true;
    return COLOUR.test(value) || FUNCTION.test(value) || hasNamedColour(value);
  });
