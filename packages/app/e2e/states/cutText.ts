// Whether any text on the page overflows or is cut by CSS (#785; not a test file: only *.e2e.ts files are tests).
// Shared by every state's checks (stateChecks.ts). The functions below run in the page: `cutText` sends their source
// there together, so each stays small and they can call each other by name.
import type { Page } from "@playwright/test";
import { uiScale } from "../sizes.ts";

/**
 * What a state excuses. `mayBeCut`: text that may be cut short. #785 names one, the online deadline line in the menu
 * (onlineBars.e2e.ts), which no page against the AI shows. `mayShorten`: text whose ellipsis or line clamp is
 * excused, though none of it may be cut (shortenedChips below).
 */
export type CutOptions = { mayBeCut?: string | undefined; mayShorten?: string | undefined };

/**
 * The hand strip's card names (handStrip.css, #774, #778). Below the large screen a chip shows as much of a long name
 * as fits, two lines on a phone, and ends it with "…"; only the large screen shows the names in full
 * (docs/design/screen-layout.md, "On a large screen the same pieces get more room"). A tap opens the whole card. On a
 * phone a 64x42 px chip has room for two lines while real names need up to four, so they cannot all show whole
 * without a new look for the strip: a design question for the owner, raised on #785's pull request. Until it is
 * answered, below 1200 px these names may be cut; at 1200 px and up their clamp is excused but no name may be cut.
 */
export function shortenedChips(width: number): CutOptions {
  return width >= 1200 ? { mayShorten: ".strip-chip-name" } : { mayBeCut: ".strip-chip-name" };
}

type Edges = { left: number; top: number; right: number; bottom: number };

/** A pixel for rounding, on every size compared. */
const SLACK = 1;
/** On a big screen the rounding grows with the scale (sizes.ts): the box of a font's letters is a share of its size, so a pixel at 1280x800 is about 1.5 px a step of scale at 3840x2160, rounded; 1 at scale 1. */
const slackAt = (scale: number): number => Math.max(1, Math.round(1.5 * scale - 0.5));

function describe(el: Element): string {
  const classes = [...el.classList].map((c) => `.${c}`).join("");
  return `${el.tagName.toLowerCase()}${classes} "${(el.textContent ?? "").trim().slice(0, 40)}"`;
}

function clipsX(s: CSSStyleDeclaration): boolean {
  return /hidden|clip/.test(s.overflowX);
}

function clipsY(s: CSSStyleDeclaration): boolean {
  return /hidden|clip/.test(s.overflowY);
}

/** A box a screen reader reads but nobody sees: a pixel or less in layout (before the map's zoom scales it), clipped. */
function srOnly(el: Element): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const s = getComputedStyle(el);
  const clipped = clipsX(s) || clipsY(s) || s.getPropertyValue("clip") !== "auto" || s.clipPath !== "none";
  return (el.offsetWidth <= 1 || el.offsetHeight <= 1) && clipped;
}

/** The inner box of `el` (inside its borders), where its text may go, on screen: a box the map's zoom scales (or a
 *  marker that undoes it) is measured at the size it is drawn, as its text is. */
function innerBox(el: Element): Edges {
  const r = el.getBoundingClientRect();
  const html = el as HTMLElement;
  const across = html.offsetWidth > 0 ? r.width / html.offsetWidth : 1;
  const down = html.offsetHeight > 0 ? r.height / html.offsetHeight : 1;
  const left = r.left + el.clientLeft * across;
  const top = r.top + el.clientTop * down;
  return { left, top, right: left + el.clientWidth * across, bottom: top + el.clientHeight * down };
}

/** Where a text node is drawn, or null when it is drawn nowhere. */
function textEdges(node: Text): Edges | null {
  const range = document.createRange();
  range.selectNodeContents(node);
  const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
  if (rects.length === 0) return null;
  return {
    left: Math.min(...rects.map((r) => r.left)),
    top: Math.min(...rects.map((r) => r.top)),
    right: Math.max(...rects.map((r) => r.right)),
    bottom: Math.max(...rects.map((r) => r.bottom)),
  };
}

/** Ellipsis or a line clamp set on `el`. */
function shortening(el: Element, s: CSSStyleDeclaration): string[] {
  const found: string[] = [];
  if (s.textOverflow === "ellipsis") found.push(`ellipsis: ${describe(el)}`);
  const clamp = s.getPropertyValue("-webkit-line-clamp");
  if (clamp !== "" && clamp !== "none") found.push(`line clamp ${clamp}: ${describe(el)}`);
  return found;
}

/** How far text at `text` runs out of `el`, as "<across>x<down> px", or null when it stays inside: its own box
 *  (`own`) on both axes, else only the axes `el` clips. */
function runsOut(el: Element, s: CSSStyleDeclaration, text: Edges, own: boolean): string | null {
  const box = innerBox(el);
  // A box that does not clip overflows only when its scroll size grows too (the issue's measure): a font whose
  // letters' box is a pixel or two taller than its line draws nothing outside it.
  const x = clipsX(s) || (own && el.scrollWidth > el.clientWidth + SLACK);
  const y = clipsY(s) || (own && el.scrollHeight > el.clientHeight + SLACK);
  // To a tenth of a pixel, as reported, so a box that undoes the map's zoom never fails by a float's noise.
  const tenth = (n: number): number => Math.round(n * 10) / 10;
  const across = x ? tenth(Math.max(box.left - text.left, text.right - box.right, 0)) : 0;
  const down = y ? tenth(Math.max(box.top - text.top, text.bottom - box.bottom, 0)) : 0;
  if (across <= SLACK && down <= SLACK) return null;
  return `${across}x${down} px`;
}

/**
 * The problems of one text node, from its element out to the page: shortening on the way, its own element's box,
 * and every element around it that clips, until a list that scrolls or the map's view. None for text a screen reader
 * reads but nobody sees.
 */
function problemsOf(node: Text, parent: Element, text: Edges, shortenable: boolean): string[] {
  const found: string[] = [];
  const words = (node.textContent ?? "").trim().slice(0, 40);
  for (let el: Element | null = parent; el && el !== document.body; el = el.parentElement) {
    if (srOnly(el)) return [];
    if (el.matches(".dm-view")) break;
    const s = getComputedStyle(el);
    if (!shortenable) found.push(...shortening(el, s));
    if (/auto|scroll/.test(`${s.overflowX} ${s.overflowY}`)) break;
    const problem = boxProblem(el, s, el === parent, text);
    if (problem !== null) found.push(`${problem}: "${words}"`);
  }
  return found;
}

/** Text running out of `el`: its own element's box (`own`), or a box that clips. */
function boxProblem(el: Element, s: CSSStyleDeclaration, own: boolean, text: Edges): string | null {
  // Overflow never applies to an inline box, nor to one that draws no box.
  if (s.display === "inline" || s.display === "contents") return null;
  const clips = clipsX(s) || clipsY(s);
  if (!own && !clips) return null;
  const out = runsOut(el, s, text, own);
  if (out === null) return null;
  return `${clips ? "cut" : "overflows"} ${out} by ${describe(el)}`;
}

/** Every problem on the page, each named once. */
function scanText(excused: string | null, shorten: string | null): string[] {
  const found = new Set<string>();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!parent || (node.textContent ?? "").trim() === "") continue;
    if (!parent.checkVisibility({ visibilityProperty: true })) continue;
    if (excused !== null && parent.closest(excused)) continue;
    const text = textEdges(node as Text);
    const shortenable = shorten !== null && parent.closest(shorten) !== null;
    if (text !== null) for (const problem of problemsOf(node as Text, parent, text, shortenable)) found.add(problem);
  }
  return [...found];
}

const IN_PAGE = [
  describe,
  clipsX,
  clipsY,
  srOnly,
  innerBox,
  textEdges,
  shortening,
  runsOut,
  problemsOf,
  boxProblem,
  scanText,
];

/**
 * Every piece of text that overflows or is cut, named by its element and the text:
 * - text whose element, or an element around it, has `text-overflow: ellipsis` or a line clamp;
 * - text drawn outside its own element's box, or outside the box of an element around it that clips (overflow
 *   hidden or clip): the issue's scrollWidth over clientWidth (and height), measured on the text itself.
 * Each size is allowed a pixel for rounding. Only text is measured, by its own rectangles, so a decoration drawn past
 * a box (a badge's battleground ring, a 44 px tap area) is not text running over. Not checked: a list that scrolls
 * (overflow auto or scroll), which cuts nothing, though the text in it is still checked against its own box; text a
 * screen reader reads but nobody sees (in a box of a pixel or less); and the map's view, which clips the panned and
 * zoomed map by design (the map is the board and runs past the screen's edges), though each label and plaque on it is
 * still checked against its own box.
 */
export function cutText(page: Page, { mayBeCut, mayShorten }: CutOptions = {}): Promise<string[]> {
  const functions = IN_PAGE.map((f) => f.toString()).join("\n");
  const source = `(() => {\nconst SLACK = ${slackAt(uiScale(page.viewportSize()!))};\n${functions}\nreturn scanText(${JSON.stringify(mayBeCut ?? null)}, ${JSON.stringify(mayShorten ?? null)});\n})()`;
  return page.evaluate(source) as Promise<string[]>;
}
