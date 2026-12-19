// Planted problems: known flaws put into the page by an init script before the app loads (page.ts), never in src/.
// A round with one measures whether testers, and then triage, catch a problem we know is there.
//
// Each plant changes the page through stylesheet rules (css), or swaps the labels of a pair of elements (swap). `detect`
// is how a complaint or a finding that names it reads; `perception` names the debrief field the plant should make
// testers misread, when there is one. Neither the tester nor the triage agent learns the plant: recall is worked out
// afterwards (plantRecall). The targets are the app's own classes; a plant whose target is renamed stops planting
// anything, and the round's recall says so as "planted: 0 changes".
import type { Dossier } from "./dossier.ts";

export type Plant = {
  about: string;
  css?: string;
  /** Swap the labels of the first two buttons in each `within` whose labels hold `first` and `second` (any case). */
  swap?: { within: string; first: string; second: string };
  detect: RegExp;
  perception?: string;
};

export const PLANTS: Record<string, Plant> = {
  "hide-escalation": {
    about: "The Escalation track's label and value on the status strip are hidden; its marks still show.",
    css: '.track-escalation > span[aria-hidden="true"]:not(.esc-segments) { visibility: hidden !important; }',
    detect: /escalat|tension|(red|danger|threat) (meter|track|bar)|what (is|does) (the|that) (meter|track|bar)/i,
    perception: "escalation",
  },
  "hide-turn": {
    about: "The turn counter on the status strip is hidden.",
    css: ".strip-turn { visibility: hidden !important; }",
    detect: /\bturns?\b.{0,40}(know|tell|see|count|left|how many|which)|what turn|how (long|many turns)/i,
    perception: "turn",
  },
  "swap-play-labels": {
    about: "On a card's play choice, the two buttons' labels are swapped: the event button reads as the points one.",
    swap: { within: ".lifted-choices", first: "event", second: "point" },
    detect: /(event|points?).{0,60}(wrong|opposite|swapped|backwards|instead|not what)|did the (other|opposite)/i,
  },
};

/** The plant, or an error that lists the ones there are. */
export function getPlant(id: string): Plant {
  const plant = PLANTS[id];
  if (!plant) throw new Error(`Unknown plant: ${id} (have: ${Object.keys(PLANTS).join(", ")})`);
  return plant;
}

/**
 * The page script that plants it: run before the app's own scripts, it adds the stylesheet and keeps swapping as the
 * screen re-renders. It counts what it changed on window.__playtestPlanted, so the harness logs whether the plant ever
 * reached the page.
 */
export function plantScript(id: string): string {
  const { css = "", swap = null } = getPlant(id);
  const config = JSON.stringify({ css, swap });
  return `(() => {
  const cfg = ${config};
  window.__playtestPlanted = 0;
  const apply = () => {
    if (cfg.css && !document.getElementById('playtest-plant')) {
      const s = document.createElement('style');
      s.id = 'playtest-plant';
      s.textContent = cfg.css;
      (document.head || document.documentElement).appendChild(s);
    }
    if (cfg.css) {
      const n = document.querySelectorAll(cfg.css.slice(0, cfg.css.indexOf('{'))).length;
      if (n > window.__playtestPlanted) window.__playtestPlanted = n;
    }
    if (cfg.swap) {
      for (const box of document.querySelectorAll(cfg.swap.within)) {
        const [a, b] = box.querySelectorAll('button');
        if (!a || !b) continue;
        const key = a.textContent + '\\u0000' + b.textContent;
        if (box.dataset.planted === key) continue;
        const has = (el, word) => el.textContent.toLowerCase().includes(word);
        if (!has(a, cfg.swap.first) || !has(b, cfg.swap.second)) continue;
        const t = a.textContent;
        a.textContent = b.textContent;
        b.textContent = t;
        box.dataset.planted = a.textContent + '\\u0000' + b.textContent;
        window.__playtestPlanted++;
      }
    }
  };
  const start = () => {
    apply();
    new MutationObserver(apply).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();`;
}

export type PlantRecall = {
  id: string;
  about: string;
  planted: number | null;
  raised: { runs: number; of: number; testers: string[] };
  inFindings: string[];
  found: boolean;
  misread: { field: string; wrong: number; answered: number } | null;
};

/**
 * Did the round catch the plant? From the triage dossier (every complaint) and its findings: the runs whose own words
 * name it, the findings whose titles name it, and how often the perception check's field went wrong.
 */
export function plantRecall(
  id: string,
  dossier: Dossier,
  findings: readonly { id: string; title: string }[],
  { planted = null }: { planted?: number | null } = {},
): PlantRecall {
  const plant = getPlant(id);
  const raisedBy = dossier.testers
    .filter((t) => t.complaints.some((c) => plant.detect.test(c.text)))
    .map((t) => t.folder);
  const inFindings = findings.filter((f) => plant.detect.test(String(f.title))).map((f) => f.id);
  let misread: PlantRecall["misread"] = null;
  if (plant.perception) {
    const field = plant.perception;
    const fields = dossier.testers
      .map((t) => t.perception?.fields?.[field])
      .filter((v): v is { match: boolean } => !!v && v.match !== null);
    misread = { field, wrong: fields.filter((v) => !v.match).length, answered: fields.length };
  }
  return {
    id,
    about: plant.about,
    planted,
    raised: { runs: raisedBy.length, of: dossier.runs, testers: raisedBy },
    inFindings,
    found: inFindings.length > 0,
    misread,
  };
}
