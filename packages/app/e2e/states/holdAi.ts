// Holding back the AI's answers in a real game against the AI (#785; not a test file: only *.e2e.ts files are tests).
// The AI answers from a Web Worker (src/vsAi/workerAi.ts) the moment a decision opens, so a screen that waits on it
// ("SAE is playing…", "Waiting for SAE to decide…", the opening pick with only the player's pick in) is gone before a
// test can read it. This init script, like fixRandom, wraps the page's Worker before the app loads: while the hold is
// on, each reply from a worker is queued instead of delivered, and the test lets them through one at a time. Nothing
// in the app changes, and the session has no time-out, so a held game simply waits.
// Decision (architect) on #785: wrap Worker and hold the replies, not the requests (only answers come back, so the
// start message is never touched); the hold can start already on; one queue for the page, each entry tagged with its
// worker, and a worker that is ended drops its own entries, so a stopped session's replies never count.
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** What the init script puts on `window.aiHold`. */
type Hold = { on: boolean; held: () => number; release: () => boolean };

/** Wraps the page's Worker; the hold starts on when `startOn` is true. Call before the page opens the app. */
export async function holdAiAnswers(page: Page, startOn = true): Promise<void> {
  await page.addInitScript((on: boolean) => {
    type Entry = { from: Worker; deliver: () => void };
    const queue: Entry[] = [];
    const hold = {
      on,
      held: () => queue.length,
      release: () => {
        const next = queue.shift();
        next?.deliver();
        return next !== undefined;
      },
    };
    const Real = window.Worker;
    const onmessage = Object.getOwnPropertyDescriptor(Real.prototype, "onmessage") ?? {
      ...Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Real.prototype), "onmessage"),
    };
    const wrap =
      (worker: Worker, handler: (event: MessageEvent) => void) =>
      (event: MessageEvent): void => {
        if (hold.on) queue.push({ from: worker, deliver: () => handler.call(worker, event) });
        else handler.call(worker, event);
      };
    class HeldWorker extends Real {
      #handler: ((event: MessageEvent) => void) | null = null;
      constructor(...args: ConstructorParameters<typeof Worker>) {
        super(...args);
      }
      override get onmessage(): ((event: MessageEvent) => void) | null {
        return this.#handler;
      }
      override set onmessage(handler: ((event: MessageEvent) => void) | null) {
        this.#handler = handler;
        onmessage.set!.call(this, handler === null ? null : wrap(this, handler));
      }
      override addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: unknown): void {
        if (type !== "message" || typeof listener !== "function")
          return super.addEventListener(type, listener, options as AddEventListenerOptions);
        // Rarely used by the app; held the same way so the hold can't be skipped quietly.
        super.addEventListener(
          type,
          wrap(this, listener as (event: MessageEvent) => void) as EventListener,
          options as AddEventListenerOptions,
        );
      }
      override terminate(): void {
        for (let i = queue.length - 1; i >= 0; i--) if (queue[i]!.from === this) queue.splice(i, 1);
        super.terminate();
      }
    }
    Object.assign(window, { Worker: HeldWorker, aiHold: hold });
  }, startOn);
}

/** How many of the AI's answers are held back now. */
export const heldAnswers = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as { aiHold: Hold }).aiHold.held());

/** Turns the hold on or off; off does not deliver what is already held. */
export const setHold = (page: Page, on: boolean): Promise<void> =>
  page.evaluate((value) => {
    (window as unknown as { aiHold: Hold }).aiHold.on = value;
  }, on);

/** Waits until the AI has an answer held back, then lets the oldest one through. */
export async function releaseOne(page: Page): Promise<void> {
  await expect.poll(() => heldAnswers(page)).toBeGreaterThan(0);
  expect(await page.evaluate(() => (window as unknown as { aiHold: Hold }).aiHold.release())).toBe(true);
}
