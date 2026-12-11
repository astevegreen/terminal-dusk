// What the tutorial coach's e2e measures in the page for each step (#781, #1081): the panel, its ring and piece, the bars,
// the countries glowing for a tap and the chips, banners and open cards. Not a test file.
import type { Page } from "@playwright/test";

export type Piece = string | { country: string } | { region: string };

/** What the panel calls a step's piece for a screen reader, and where that piece is on the page. */
export const PIECES: Record<string, { name: string; selector: string }> = {
  hand: { name: "your hand", selector: '[data-testid="hand"]' },
  status: { name: "the status strip", selector: '[data-testid="status-bar"]' },
  banner: { name: "the question banner", selector: '[data-testid="prompt"]' },
  log: { name: "the Log button", selector: ".game-log-button" },
  mexico: { name: "Mexico", selector: '.dm-marker[data-country="mexico"]' },
};
export const keyOf = (piece: Piece): string => (typeof piece === "string" ? piece : Object.values(piece)[0]!);
export const aboutOf = (piece: Piece | undefined): string | null =>
  piece === undefined ? null : `About: ${PIECES[keyOf(piece)]!.name}.`;

export type Rect = { left: number; top: number; right: number; bottom: number; width: number; height: number };
export type Measured = {
  chapter: string;
  text: string;
  about: string | null;
  panel: Rect;
  ring: Rect | null;
  piece: Rect | null;
  bars: Rect[];
  /** The countries glowing for a tap, and the chips, banners and open cards (#1081). */
  glowing: Rect[];
  notes: Rect[];
  buttons: { name: string; width: number; height: number }[];
};

/** From now on, measures each of the coach's steps in the page, on the frame after it first shows. */
export async function measureSteps(page: Page): Promise<void> {
  await page.evaluate((pieces) => {
    const seen: Measured[] = [];
    const withAside: Measured[] = [];
    Object.assign(window, { coachSteps: seen, coachAsides: withAside });
    const rect = (el: Element): Rect => el.getBoundingClientRect().toJSON() as Rect;
    const measure = (): void => {
      const panel = document.querySelector(".tutorial-coach");
      const text = panel?.querySelector(".coaching-text")?.textContent;
      const chapter = panel?.querySelector(".coaching-chapter")?.textContent;
      const aside = panel?.querySelector(".coaching-aside")?.textContent;
      if (!panel) return;
      // The panel while an aside shows (#832), with or without a step's words: measured once per aside.
      const target = aside && !withAside.some((s) => s.text === aside) ? withAside : seen;
      if (target === seen && (!text || !chapter)) return;
      if (target === seen && seen.some((step) => step.chapter === chapter && step.text === text)) return;
      const about = panel.querySelector(".coaching .sr-only")?.textContent ?? null;
      const named = Object.values(pieces).find((p) => about === `About: ${p.name}.`);
      const piece = named ? document.querySelector(named.selector) : null;
      const ring = document.querySelector<HTMLElement>(".tutorial-ring")!;
      target.push({
        chapter: chapter ?? "",
        text: target === withAside ? aside! : text!,
        about,
        panel: rect(panel),
        ring: ring.hidden ? null : rect(ring),
        piece: piece && rect(piece),
        bars: [...document.querySelectorAll(".game-top, .game-prompt, .game-bottom, .game-banner, .dm-tools")]
          .map(rect)
          .filter((bar) => bar.width > 0 && bar.height > 0),
        glowing: [...document.querySelectorAll('.dm-marker[data-pick="glow"], .map-badge[data-pick="glow"]')]
          .map(rect)
          .filter((box) => box.width > 0 && box.height > 0),
        notes: [...document.querySelectorAll(".lasting-chip, .move-summary")]
          .map(rect)
          .filter((box) => box.width > 0 && box.height > 0),
        buttons: [...panel.querySelectorAll("button")]
          .filter((b) => b.getClientRects().length > 0)
          .map((b) => ({ name: b.textContent ?? "", width: rect(b).width, height: rect(b).height })),
      });
    };
    new MutationObserver(() => requestAnimationFrame(() => requestAnimationFrame(measure))).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    measure();
  }, PIECES);
}

export const stepsOf = (page: Page): Promise<Measured[]> =>
  page.evaluate(() => (window as unknown as { coachSteps: Measured[] }).coachSteps);
export const asidesOf = (page: Page): Promise<Measured[]> =>
  page.evaluate(() => (window as unknown as { coachAsides: Measured[] }).coachAsides);

/** Whether two boxes share any area; touching edges do not count. */
export const overlaps = (a: Rect, b: Rect): boolean =>
  a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
