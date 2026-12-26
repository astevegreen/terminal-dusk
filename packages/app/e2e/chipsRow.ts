// The lasting chips' one row, measured (not a test file: only *.e2e.ts files are tests): the most changes in force a
// real game reaches in each era, the test page with them, and everything wrong with the row in words. Shared by
// chipsRow.e2e.ts and chipsList.e2e.ts (#1106).
import { expect } from "@playwright/test";
import type { Browser, Page } from "@playwright/test";
import { playFrozenDeck } from "./frozenDeck.ts";
import type { InForce, NotesPage } from "./notes/notes.tsx";
import { sizedPage } from "./sweepSizes.ts";
import type { SweepSize } from "./sweepSizes.ts";
import { underChips } from "./underChips.ts";

/**
 * The most lasting changes at one time in each era, over 200 games of the six-region map between two Easy AIs and 20
 * between two Medium ones on 25 December 2026 (9, 12 and 13), in the order their chips stand in. A card the frozen deck lacks is swapped for one with as long a name.
 */
export const MOST: readonly InForce[] = [
  {
    era: "era-1",
    modifiers: ["e1-sae-001", "e1-neu-007", "e1-neu-001"],
    triggers: ["e1-sae-003"],
    markers: [
      "one country, two systems",
      "Second Chechen War",
      "union founded",
      "intervention fatigue",
      "hollow assurance",
    ],
  },
  {
    era: "era-2",
    modifiers: ["e1-neu-001", "e2-lio-008", "e2-sae-001"],
    triggers: ["e2-lio-010", "e1-lio-011"],
    markers: [
      "Second Chechen War",
      "union founded",
      "Korean Crisis",
      "one country, two systems",
      "Kosovo War",
      "intervention fatigue",
      "coalition fractures",
    ],
  },
  {
    era: "era-3",
    modifiers: ["e3-sae-013", "e2-lio-012", "e3-lio-011"],
    // Arab Spring stands in for AUKUS 2021, whose name the frozen deck has without its year.
    triggers: ["e3-neu-001"],
    markers: [
      "one country, two systems",
      "Kosovo War",
      "hollow assurance",
      "intervention fatigue",
      "union founded",
      "Second Chechen War",
      "coalition fractures",
      "precedent set",
      "proxy war",
    ],
  },
];

export const countOf = ({ modifiers, triggers, markers }: InForce): number =>
  modifiers.length + triggers.length + markers.length;

export const setInForce = (page: Page, inForce: InForce): Promise<void> =>
  page.evaluate((all) => (window as unknown as { notesPage: NotesPage }).notesPage.setInForce(all), inForce);

/** The test page at `size` with `inForce`, on the frozen deck, so that no card change makes a name shorter. */
export async function rowPage(browser: Browser, baseURL: string, size: SweepSize, inForce: InForce): Promise<Page> {
  const page = await sizedPage(browser, baseURL, size);
  const wasServed = await playFrozenDeck(page);
  await page.goto("/e2e/notes/index.html");
  await expect(page.getByTestId("map-area")).toBeVisible();
  wasServed();
  await page.evaluate(() => document.fonts.ready);
  await setInForce(page, inForce);
  return page;
}

/**
 * What takes room beside the chips' row, each a stand-in with the game's own classes, as in summaryStrip.e2e.ts: the
 * card in play's folded tab, the answers' line above the hand, the log pinned at the side and the scoring card.
 */
const BESIDE = {
  tab: [".game-bottom", '<div class="game-played-tab" data-stand-in><button>Grain deal</button></div>'],
  answers: [
    ".game-banner",
    '<section class="decision-card" data-size="slim" data-stand-in><button>Pass</button></section>',
  ],
  log: [".game", '<section class="game-drawer" data-pinned="true" data-stand-in></section>'],
  scoring: [".game", '<section class="game-scoring" data-stand-in><button>Continue</button></section>'],
} as const;
export type Beside = keyof typeof BESIDE;

/** Puts exactly these beside the row, in place of the ones before. */
export const putBeside = (page: Page, whats: readonly Beside[]): Promise<void> =>
  page.evaluate(
    (all) => {
      for (const old of document.querySelectorAll("[data-stand-in]")) old.remove();
      for (const [where, html] of all) document.querySelector(where)!.insertAdjacentHTML("beforeend", html);
    },
    whats.map((what) => BESIDE[what]),
  );

/** Everything wrong with the row now, in words, or []: see rowFaults, leftOutFaults and mapFaults. */
export async function rowTrouble(page: Page, total: number): Promise<string[]> {
  // Two frames, in which the row and the map take a change of their room.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  return [...(await rowFaults(page, total)), ...(await leftOutFaults(page)), ...(await mapFaults(page))];
}

/** More than one row, a chip cut off, over another or outside the row's room, or a small tap. */
const rowFaults = (page: Page, total: number): Promise<string[]> =>
  page.evaluate((all) => {
    const rect = (el: Element): DOMRect => el.getBoundingClientRect();
    const dock = rect(document.querySelector(".lasting-dock")!);
    const drawn = [...document.querySelectorAll(".lasting-chips > li:not([data-out]) > *")];
    const made = document.querySelectorAll(".lasting-chips .lasting-chip").length;
    const cut = (el: Element): boolean => {
      const face = el.firstElementChild!;
      return face.scrollWidth > face.clientWidth + 1 || rect(face).right > rect(el).right + 1;
    };
    const checks: [string, (el: Element, before: Element | undefined) => boolean][] = [
      ["stands in another row", (el) => Math.abs(rect(el).top - rect(drawn[0]!).top) > 1],
      ["stands outside the row's room", (el) => rect(el).left < dock.left - 1 || rect(el).right > dock.right + 1],
      ["is off the screen", (el) => rect(el).left < 0 || rect(el).right > innerWidth],
      ["lies over the one before it", (el, before) => before !== undefined && rect(el).left < rect(before).right],
      ["is less than 44 px to tap", (el) => rect(el).height < 43.9 || rect(el).width < 43.9],
      ["is cut off", cut],
      // A card the deck lacks shows its id, which is shorter than any name.
      ["is no card's name", (el) => /^e\d-/.test(el.textContent ?? "")],
    ];
    const faults = drawn.flatMap((el, i) =>
      checks.filter(([, wrong]) => wrong(el, drawn[i - 1])).map(([what]) => `"${el.textContent}" ${what}`),
    );
    if (made !== all) faults.push(`${made} chips made for ${all} changes`);
    if (drawn.length === 0) faults.push("nothing stands in the row");
    return faults;
  }, total);

/** A wrong number on "+N more", or a chip out of the row that shows, can be reached, or would still fit. */
const leftOutFaults = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const faults: string[] = [];
    const width = (el: Element): number => el.getBoundingClientRect().width;
    const list = document.querySelector(".lasting-chips")!;
    const more = list.querySelector<HTMLElement>(".lasting-more")!;
    const shows = (el: Element): boolean => getComputedStyle(el).visibility !== "hidden" && width(el) > 0;
    const out = [...list.querySelectorAll<HTMLElement>(".lasting-chip")].filter((chip) => !shows(chip));
    const marked = list.querySelectorAll("li[data-out] .lasting-chip").length;
    if (marked !== out.length) faults.push(`${marked} chips marked as out of the row, ${out.length} unseen`);
    const said = shows(more) ? (more.textContent ?? "") : "+0 more";
    if (said !== `+${out.length} more`) faults.push(`"${said}" for ${out.length} out of the row`);
    if (shows(more) && !(more.getAttribute("aria-label") ?? "").startsWith(`+${out.length} more `))
      faults.push(`"+N more" is read out as "${more.getAttribute("aria-label")}"`);
    const left = width(list.parentElement!) - width(list) - Number.parseFloat(getComputedStyle(list).columnGap);
    for (const chip of out) {
      if (width(chip) <= left - 1) faults.push(`"${chip.textContent}" would fit`);
      chip.focus();
      if (document.activeElement === chip) faults.push(`the keyboard reaches "${chip.textContent}"`);
    }
    return faults;
  });

/** A country's plaque or badge that the row meets, or the middle of its tap target under the row on the whole map. */
const mapFaults = async (page: Page): Promise<string[]> => {
  const drawn = await page.evaluate(() => {
    const row = document.querySelector(".lasting-chips")!.getBoundingClientRect();
    const whole = document.querySelector<HTMLElement>(".dm-world")!.dataset["whole"] !== "false";
    const meets = (el: Element): boolean => {
      const r = el.getBoundingClientRect();
      const shown = r.width > 0 && getComputedStyle(el).visibility !== "hidden";
      return shown && r.left < row.right && r.right > row.left && r.top < row.bottom && r.bottom > row.top;
    };
    return [...document.querySelectorAll<HTMLElement>(".dm-marker")]
      .filter((marker) => [...marker.querySelectorAll(whole ? ".dm-plaque, .dm-badge" : ".dm-plaque")].some(meets))
      .map((marker) => `${marker.dataset["country"]} lies under the row`);
  });
  const whole = (await page.locator(".dm-world").getAttribute("data-whole")) !== "false";
  return whole ? [...drawn, ...(await underChips(page)).map((country) => `${country}'s tap is under the row`)] : drawn;
};
