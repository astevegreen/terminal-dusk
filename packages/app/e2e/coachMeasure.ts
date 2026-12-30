// What the tutorial coach's e2e measures in the page for each step (#781, #1081): the panel, its ring and piece, the bars,
// the countries glowing for a tap and the chips, banners and open cards. Not a test file.
import type { Page } from "@playwright/test";

export type Piece = string | { country: string } | { region: string } | { inReach: string };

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
  /** How much of the words lies past the panel's edge, to scroll to, in px. */
  cut: number;
  ring: Rect | null;
  piece: Rect | null;
  bars: Rect[];
  /** The countries glowing for a tap, and the chips, banners and open cards (#1081). */
  glowing: Rect[];
  notes: Rect[];
  buttons: { name: string; width: number; height: number }[];
};

/**
 * Holds each of the page's AI answers until the coach's newest step has been measured, before the app loads. The AI
 * answers at once, and words that show while the AI is to move are on screen only
 * until then: about 30 ms here, less than the two frames measureSteps waits, so on a slower machine it was never
 * measured. A request waits three frames (the step's frame is drawn by then) and then until nothing is left to
 * measure; it changes no answer, only when it comes.
 */
export async function holdAiForMeasuring(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const hold = window as unknown as { coachPending?: number };
    const post = Worker.prototype.postMessage as (this: Worker, ...args: unknown[]) => void;
    const frame = (): Promise<void> => new Promise<void>((done) => requestAnimationFrame(() => done()));
    const frames = (count: number): Promise<void> =>
      count === 0 ? Promise.resolve() : frame().then(() => frames(count - 1));
    // One frame at a time until nothing is left to measure.
    const settled = async (): Promise<void> => {
      if ((hold.coachPending ?? 0) === 0) return;
      await frame();
      return settled();
    };
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: unknown[]): void {
      if (typeof message !== "object" || message === null || (message as { kind?: unknown }).kind !== "answer") {
        return post.call(this, message, ...rest);
      }
      void (async () => {
        await frames(3);
        await settled();
        post.call(this, message, ...rest);
      })();
    } as typeof Worker.prototype.postMessage;
  });
}

/** From now on, measures each of the coach's steps in the page, on the frame after it first shows. */
export async function measureSteps(page: Page): Promise<void> {
  await page.evaluate((pieces) => {
    const hold = window as unknown as { coachPending?: number };
    hold.coachPending = 0;
    const seen: Measured[] = [];
    Object.assign(window, { coachSteps: seen });
    const rect = (el: Element): Rect => el.getBoundingClientRect().toJSON() as Rect;
    const measure = (): void => {
      const panel = document.querySelector(".tutorial-coach");
      const text = panel?.querySelector(".coaching-text")?.textContent;
      const chapter = panel?.querySelector(".coaching-title")?.textContent;
      if (!panel || !text || !chapter) return;
      // The coach waits while the Lead cards panel is open (TutorialCoach.tsx): it is measured once that closes.
      if (document.querySelector('[data-testid="opening-panel"]')) return;
      if (seen.some((step) => step.chapter === chapter && step.text === text)) return;
      const about = panel.querySelector(".coaching .sr-only")?.textContent ?? null;
      const named = Object.values(pieces).find((p) => about === `About: ${p.name}.`);
      // The box on the map may have gone on to any country, whose name ends the first part of its marker's words.
      const isIts = (marker: Element): boolean => {
        const first = marker.querySelector(".dm-sr")?.textContent?.split(":")[0] ?? "";
        return about !== null && first !== "" && ` ${first}`.endsWith(` ${about.slice("About: ".length, -1)}`);
      };
      const country = [...document.querySelectorAll(".dm-marker")].find(isIts);
      const piece = named ? document.querySelector(named.selector) : (country ?? null);
      const ring = document.querySelector<HTMLElement>(".tutorial-ring")!;
      seen.push({
        chapter,
        text,
        about,
        panel: rect(panel),
        cut: ((body) => body.scrollHeight - body.clientHeight)(panel.querySelector(".tutorial-coach-body")!),
        ring: ring.hidden ? null : rect(ring),
        piece: piece && rect(piece),
        bars: [...document.querySelectorAll(".game-top, .game-prompt, .game-bottom, .game-banner, .dm-tools")]
          .map(rect)
          .filter((bar) => bar.width > 0 && bar.height > 0),
        glowing: [...document.querySelectorAll('.dm-marker[data-pick="glow"], .map-badge[data-pick="glow"]')]
          .map(rect)
          .filter((box) => box.width > 0 && box.height > 0),
        notes: [...document.querySelectorAll(".lasting-chips > li:not([data-out]) > *, .move-summary")]
          .map(rect)
          .filter((box) => box.width > 0 && box.height > 0),
        buttons: [...panel.querySelectorAll("button")]
          .filter((b) => b.getClientRects().length > 0)
          .map((b) => ({ name: b.textContent ?? "", width: rect(b).width, height: rect(b).height })),
      });
    };
    // What the coach shows now; a change of it is counted until measured, so holdAiForMeasuring lets nothing move on
    // meanwhile. Other changes of the page are not counted: a page that never stops changing would hold the AI for ever.
    const shownNow = (): string =>
      [".coaching-title", ".coaching-text"]
        .map((part) => document.querySelector(`.tutorial-coach ${part}`)?.textContent ?? "")
        .join("|");
    let last = shownNow();
    new MutationObserver(() => {
      const now = shownNow();
      const changed = now !== last;
      last = now;
      if (changed) hold.coachPending = (hold.coachPending ?? 0) + 1;
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          try {
            measure();
          } finally {
            if (changed) hold.coachPending = (hold.coachPending ?? 1) - 1;
          }
        }),
      );
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
    measure();
  }, PIECES);
}

export const stepsOf = (page: Page): Promise<Measured[]> =>
  page.evaluate(() => (window as unknown as { coachSteps: Measured[] }).coachSteps);

/** Whether two boxes share any area; touching edges do not count. */
export const overlaps = (a: Rect, b: Rect): boolean =>
  a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
