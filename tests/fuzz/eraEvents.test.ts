// Events that happen by themselves when an era starts (#1106) in random games, half on the content test map: every
// check at every step (play.ts), and an event's own: it happens once, in its era's first moments, no lead card is
// picked while it lasts, and it is never where a card is.
import type { GameEvent, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { withSteps } from "./coverage.ts";
import type { GameStep, StepWatcher } from "./coverage.ts";
import { eraEventRuleset, withEraEvents, withQuickRace } from "./eraEvents.ts";
import { checkFixed, noFixedSeen } from "./fixedChecks.ts";
import { easyChooser, mapGameCount, playGame, randomChooser, randomGame } from "./play.ts";
import type { GameRecord } from "./play.ts";
import { seededRng } from "./random.ts";
import { nearEnd, onTestMap } from "./testMap.ts";

// tests/ has no Node type definitions; this is the one Node global the suite reads.
declare const process: { readonly env: Readonly<Record<string, string | undefined>> };

const GAMES = mapGameCount(process.env["FUZZ_GAMES"]);
/** Its own seeds, so the games are not the ones the other suites play. */
const FIRST_GAME = 700_000;

/** Era-event game `game`: that fuzz game's setup with events, on the test map when even, half of those with a quick tech race and a quarter near SAE's end of the score track; Easy has a side in one of three. */
function playEraEventGame(game: number, watch?: StepWatcher): GameRecord {
  const rng = seededRng(game);
  const { setup, seed } = randomGame(rng, game);
  const label = `Era-event game ${game} (playEraEventGame(${game}) in eraEvents.test.ts plays it again)`;
  const easy = new Map<number, Side>([
    [0, "lio"],
    [1, "sae"],
  ]).get(game % 6);
  const chooser = easy === undefined ? randomChooser(eraEventRuleset, rng) : easyChooser(eraEventRuleset, easy, rng);
  const onMap = game % 2 === 0 ? onTestMap(setup) : setup;
  const raced = game % 4 === 0 ? withQuickRace(onMap) : onMap;
  const near = game % 8 === 2 ? nearEnd(raced, "sae") : raced;
  // Counted in pairs of games, so the games near the end start with x1, which moves the score to SAE.
  const start = withEraEvents(near, Math.floor(game / 2));
  return playGame(eraEventRuleset, label, start, seed, chooser, watch).record;
}

const started = (events: readonly GameEvent[]): string[] =>
  events.flatMap((e) => (e.kind === "eraEventStarted" ? [e.event] : []));

/** What the games reached: events that ran, waited for an answer, were followed by an early lead card, or ended a game. */
type Seen = Record<"ran" | "waited" | "quantum" | "ended", number>;

/** Checks one step's era event, `done` being the ones that have happened in this game. */
function checkEraEvent({ before, events, after }: GameStep, done: Set<string>, seen: Seen): void {
  const { eraEvent, pending, status, inPlay } = after.public;
  for (const id of started(events)) {
    expect(done.has(id), `${id} happens twice`).toBe(false);
    done.add(id);
    seen.ran++;
    const kinds = events.map((e) => e.kind);
    const at = kinds.indexOf("eraEventStarted");
    expect(kinds.slice(0, at)).toContain("eraStarted");
    expect(kinds.slice(at)).not.toContain("cardDrawn");
  }
  const lasts = before?.public.eraEvent !== undefined || started(events).length > 0;
  if (lasts && status.kind === "over") seen.ended++;
  if (lasts && pending.length === 1 && pending[0]!.kind === "chooseCard") seen.quantum++;
  const { private: hidden, secret, public: pub } = after;
  const cards = [...hidden.lio.hand, ...hidden.sae.hand, ...secret.deck, ...inPlay, ...pub.discard, ...pub.removed];
  expect(cards.filter((id) => id.startsWith("x"))).toEqual([]);
  if (eraEvent === undefined) return;
  seen.waited++;
  expect(done.has(eraEvent)).toBe(true);
  expect(status.kind).toBe("active");
  expect(inPlay).toEqual([]);
  expect(pending.map((d) => d.kind)).not.toContain("chooseCard");
}

describe("the eras' events in random games", () => {
  it(
    `plays ${GAMES} games to the end, every check at every step, and reaches each way an event can go`,
    () => {
      const seen: Seen = { ran: 0, waited: 0, quantum: 0, ended: 0 };
      const fixed = noFixedSeen();
      const all = new Set<string>();
      for (let game = FIRST_GAME; game < FIRST_GAME + GAMES; game++) {
        const { played, steps } = withSteps((watch) => playEraEventGame(game, watch));
        const done = new Set<string>();
        for (const step of steps) {
          try {
            checkEraEvent(step, done, seen);
            checkFixed(step, fixed);
          } catch (error) {
            throw new Error(`Era-event game ${game}: ${String(error)}`, { cause: error });
          }
        }
        // Every era that entered had its event, and no other.
        const last = steps.at(-1)!.after.public.turn;
        const entered = (played.setup.eras ?? []).filter((e) => e.turn <= last).map((e) => e.eraEvent!);
        expect([...done].sort(byName), `game ${game}`).toEqual(entered.sort(byName));
        for (const id of done) all.add(id);
      }
      expect([...all].sort(byName)).toEqual(["x0", "x1", "x2", "x3"]);
      const { ran, waited, quantum, ended } = seen;
      for (const [what, n] of Object.entries({ ran, waited, quantum, ended, scored: fixed.scored })) {
        expect(n, what).toBeGreaterThan(0);
      }
    },
    Math.max(120_000, GAMES * 300),
  );
});

const byName = (a: string, b: string): number => a.localeCompare(b);
