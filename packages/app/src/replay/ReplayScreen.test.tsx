import { renderToString } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { buttonsOf } from "../testMode/promptTree.ts";
import { eraText, mapNames } from "../displayText.ts";
import { logEntry, logLine } from "../eventPresentation.ts";
import { createVsAiSession } from "../vsAi/session.ts";
import { playOut } from "../vsAi/test/scriptedHuman.ts";
import { standInAi } from "../vsAi/test/standInAi.ts";
import { ReplayView, spectatorFrame } from "./ReplayScreen.tsx";
import type { ReplayRecording } from "./recording.ts";

const GAME_SEED = "replay-seed-never-shown-5d20";
const clock = (): number => 1_700_000_000_000;

let recording: ReplayRecording;
beforeAll(async () => {
  const standIn = standInAi();
  const session = createVsAiSession({ human: "lio", gameSeed: GAME_SEED, aiSeed: 5, clock, makeAi: standIn.makeAi });
  await playOut(session, standIn);
  const finished = session.replay();
  if (!finished) throw new Error("the fixture game did not leave a replay");
  recording = finished;
});

const view = (index: number, onGo: (i: number) => void = () => {}, onClose: () => void = () => {}) => (
  <ReplayView
    recording={recording}
    label={cardName}
    question={cardQuestion}
    affiliation={cardAffiliation}
    onClose={onClose}
    index={index}
    onGo={onGo}
  />
);
const html = (index: number): string => renderToString(view(index));
const disabled = (out: string, name: string): boolean =>
  new RegExp(`<button[^>]*disabled=""[^>]*>${name}</button>`).test(out);
/** A frame's log-line names: its map's regions and countries (L7, #487). */
const namesOf = (f: (typeof recording.frames)[number]) => ({
  card: cardName,
  era: eraText,
  ...mapNames(f.view.public),
});
const lines = (upTo: number): string[] =>
  recording.frames.slice(0, upTo + 1).flatMap((f) => f.events.map((e) => logLine(e, namesOf(f))));
/** The log's lines as drawn in `out`, oldest first (the newest last), as their words: a card's name in a line is a button (#775). */
const logItems = (out: string): string[] => {
  const from = out.indexOf('<ol aria-label="Log entries"');
  const list = from < 0 ? "" : out.slice(from, out.indexOf("</ol>", from));
  const words = (html: string): string =>
    html
      .split("<")
      .map((piece, i) => (i === 0 ? piece : piece.slice(piece.indexOf(">") + 1)))
      .join("");
  return (
    list
      // A move's first line has its side's head as an attribute (#892).
      .split(/<li(?: [^>]*)?>/)
      .slice(1)
      .map((item) =>
        words(item.slice(0, item.indexOf("</li>")))
          .replaceAll("&#x27;", "'")
          .replaceAll("&quot;", '"')
          .replaceAll("&lt;", "<")
          .replaceAll("&gt;", ">")
          .replaceAll("&amp;", "&"),
      )
  );
};
/** Presses the named button of the viewer at `index` and returns the step it asked to go to (or null). */
function press(index: number, name: string): number | null {
  let went: number | null = null;
  const button = buttonsOf(view(index, (i) => (went = i))).find((b) => b.text === name);
  button?.click();
  return went;
}

describe("the AI's difficulty in the replay (#508)", () => {
  it("names the difficulty of a game against the AI at every step", () => {
    expect(recording.aiTier).toBe("medium");
    expect(html(0)).toContain("AI difficulty: Medium");
    expect(html(recording.frames.length - 1)).toContain("AI difficulty: Medium");
  });
  it("names none for a recording with no difficulty", () => {
    const plain: ReplayRecording = { ...recording };
    delete plain.aiTier;
    const out = renderToString(
      <ReplayView
        recording={plain}
        label={cardName}
        question={cardQuestion}
        affiliation={cardAffiliation}
        onClose={() => {}}
        index={0}
        onGo={() => {}}
      />,
    );
    expect(out).not.toContain("AI difficulty");
  });
});

describe("the replay viewer on a finished fixture game", () => {
  it("starts at Move 1 with First and Back disabled and Play, Forward and Last enabled", () => {
    const out = html(0);
    expect(out).toContain(`Move 1 of ${recording.frames.length}`);
    expect(disabled(out, "First")).toBe(true);
    expect(disabled(out, "Back")).toBe(true);
    expect(disabled(out, "Forward")).toBe(false);
    expect(disabled(out, "Last")).toBe(false);
  });

  it("has First, Back, Play, Forward, Last and Close buttons of at least 44 px", () => {
    const out = html(1);
    for (const name of ["First", "Back", "Play", "Forward", "Last", "Close"]) {
      expect(out).toMatch(new RegExp(`min-height:44px;min-width:44px"[^>]*>${name}</button>`));
    }
  });

  it("Forward, Back, First, Last and Close ask for the right step", () => {
    const last = recording.frames.length - 1;
    expect(press(0, "Forward")).toBe(1);
    expect(press(2, "Back")).toBe(1);
    expect(press(2, "First")).toBe(0);
    expect(press(1, "Last")).toBe(last);
    let closed = false;
    buttonsOf(
      view(
        0,
        () => {},
        () => (closed = true),
      ),
    )
      .find((b) => b.text === "Close")
      ?.click();
    expect(closed).toBe(true);
  });

  it("shows each step's turn and plays, and a log that grows going forward and shrinks going back", () => {
    for (let i = 0; i < recording.frames.length; i++) {
      const pub = recording.frames[i]!.view.public;
      const out = html(i);
      expect(out).toContain(`Turn ${pub.turn} of ${pub.turns}`);
      expect(out).toContain(`Plays this turn: ${pub.playsMade} of ${2 * pub.playsPerTurn}`);
      expect(pub.playsMade).toBeLessThanOrEqual(2 * pub.playsPerTurn);
      expect(out).toContain(`Move ${i + 1} of ${recording.frames.length}`);
    }
    // The step that used to read "Plays made: 2 of 1" (#410): more plays than one side's allowance.
    expect(recording.frames.some((f) => f.view.public.playsMade > f.view.public.playsPerTurn)).toBe(true);
    const grows = recording.frames.findIndex((f, i) => i > 0 && f.events.length > 0);
    expect(grows).toBeGreaterThan(0);
    const newLine = logLine(recording.frames[grows]!.events[0]!, namesOf(recording.frames[grows]!));
    expect(logItems(html(grows))).toContain(newLine);
    // Each step shows exactly the lines of the steps so far, the newest last.
    for (const at of [grows - 1, grows, recording.frames.length - 1]) expect(logItems(html(at))).toEqual(lines(at));
    expect(logItems(html(grows - 1))).toHaveLength(lines(grows).length - recording.frames[grows]!.events.length);
  });

  it("draws each card a log line names as a button that opens the card (#775)", () => {
    // The fixture game's spectator log names no card, so its last step also has LIO discarding two cards.
    const cards = recording.frames[0]!.view.sides.lio.hand.slice(0, 2);
    expect(cards).toHaveLength(2);
    const last = recording.frames.at(-1)!;
    const discard = { kind: "cardsDiscarded", visibility: "public", side: "lio", by: "lio", cards } as const;
    const withDiscard = { ...recording, frames: [...recording.frames.slice(0, -1), { ...last, events: [discard] }] };
    const out = renderToString(
      <ReplayView
        recording={withDiscard}
        label={cardName}
        question={cardQuestion}
        affiliation={cardAffiliation}
        onClose={() => {}}
        index={withDiscard.frames.length - 1}
        onGo={() => {}}
      />,
    );
    expect(logItems(out).at(-1)).toBe(logLine(discard, namesOf(last)));
    for (const card of cards) expect(out).toContain(`aria-label="${cardName(card)}: open the card"`);
    // The opening cards' line (#812) names two cards too: two of the buttons are its own. Each played card's line
    // (#890) names one.
    const events = recording.frames.flatMap((f) => f.events);
    const opening = events.filter((e) => e.kind === "openingRevealed").length;
    const plays = events.filter((e) => e.kind === "cardPlayed").length;
    expect(plays).toBeGreaterThan(0);
    expect(out.split('class="log-card"').length - 1).toBe(2 + 2 * opening + plays);
    expect(logEntry(discard, namesOf(last)).parts.filter((p) => typeof p !== "string")).toHaveLength(2);
  });

  it("counts both hands on the Hands button at every step, where the deck count is not", () => {
    for (let i = 0; i < recording.frames.length; i++) {
      const { lio, sae } = recording.frames[i]!.view.sides;
      const out = html(i);
      expect(out).toContain(`aria-label="Both hands, ${lio.hand.length + sae.hand.length} cards"`);
      expect(out).toContain(`<span class="strip-pile-count">${lio.hand.length} · ${sae.hand.length}</span>`);
      expect(out).not.toContain("strip-counts");
      expect(out).toContain(`Deck: ${recording.frames[i]!.view.counts.deck} cards`);
    }
  });
  it("puts the Hands button before Discard and Removed, after the step controls", () => {
    const out = html(1);
    const places = [
      "Replay controls",
      'data-pile="hands"',
      'data-pile="discard"',
      'data-pile="removed"',
      'class="game-log-button"',
    ];
    const at = places.map((p) => out.indexOf(p));
    expect(at.every((n) => n >= 0)).toBe(true);
    expect(at).toEqual(at.toSorted((a, b) => a - b));
  });
  it("puts Close in the menu", () => {
    const menu = /<div[^>]*class="game-menu-body"[^>]*>[^]*?<\/div>/.exec(html(1))?.[0] ?? "";
    expect(menu).toContain(">Close</button>");
  });

  it("follows the era events: no era line before the first, then the latest one", () => {
    // The fixture game has no eras, so two eraStarted events are added to copies of its frames (2 and 4).
    const eraEvent = (era: string) => ({ kind: "eraStarted", visibility: "public", era, cardsAdded: 3 }) as const;
    const withEras: ReplayRecording = {
      ...recording,
      frames: recording.frames.map((f, i) =>
        i === 2
          ? { ...f, events: [...f.events, eraEvent("era-2")] }
          : i === 4
            ? { ...f, events: [...f.events, eraEvent("future")] }
            : f,
      ),
    };
    const at = (index: number): string =>
      renderToString(
        <ReplayView
          recording={withEras}
          label={cardName}
          question={cardQuestion}
          affiliation={cardAffiliation}
          onClose={() => {}}
          index={index}
          onGo={() => {}}
        />,
      );
    for (const i of [0, 1]) expect(at(i)).not.toMatch(/Era \d|Future cards|Era not shown yet/);
    for (const i of [2, 3]) expect(at(i)).toContain('<span class="sr-only">The Shock (Era 2, 2001–2008)</span>');
    expect(at(4)).toContain('<span class="sr-only">Future cards (2025–2027)</span>');
    expect(at(2)).not.toContain("Era not shown yet");
    expect(at(recording.frames.length - 1)).toContain('<span class="sr-only">Future cards (2025–2027)</span>');
    // Stepping back before the first era event goes back to no era line.
    expect(at(1)).not.toContain("The Shock (Era 2, 2001–2008)");
  });

  it("says Game active before the last step, then the final status and the seed hash at the last", () => {
    const last = recording.frames.length - 1;
    for (let i = 0; i < last; i++) {
      const out = html(i);
      expect(out).toContain("Game active");
      expect(out).not.toContain("Seed checked");
      expect(out).not.toContain("Game over");
    }
    const out = html(last);
    // The fixture game runs to its last turn, and nobody scores yet, so it ends with no winner.
    expect(out).toContain("Game over: no winner, the last turn ended");
    // The seed check is in Details; the result is the thin banner's (ReplayScreen.dom.test.tsx).
    expect(/data-testid="this-game"[^]*?data-testid="records"/.exec(out)?.[0]).toContain(
      `Seed checked: ${recording.seedHash}`,
    );
    expect(out).not.toContain("Game active");
    expect(disabled(out, "Forward")).toBe(true);
    expect(disabled(out, "Last")).toBe(true);
    expect(disabled(out, "Back")).toBe(false);
  });

  it("never renders the game seed", () => {
    for (let i = 0; i < recording.frames.length; i++) expect(html(i)).not.toContain(GAME_SEED);
  });
});

describe("the replay on the game screen (#493)", () => {
  it("draws each step as a spectator's frame: public state, counts and that step's events, no hand, no decision", () => {
    const frame = recording.frames[3]!;
    const spectator = spectatorFrame(recording, frame);
    expect(spectator.viewer).toBe("spectator");
    expect(spectator.view.mine).toBeNull();
    expect(spectator.decision).toBeNull();
    expect(spectator.view.public).toBe(frame.view.public);
    expect(spectator.events).toBe(frame.events);
    expect(spectator.seq).toBe(frame.seq);
  });
  it("is the game screen: the map area, the status bar and one replay controls landmark", () => {
    const out = html(0);
    expect(out).toContain('data-testid="map-area"');
    expect(out).toContain('data-testid="status-bar"');
    expect(out.match(/aria-label="Replay controls"/g)).toHaveLength(1);
    expect(out).toContain("Spectating");
  });
});
