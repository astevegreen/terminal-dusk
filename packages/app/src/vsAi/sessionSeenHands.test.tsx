// The hands a vs-AI session was shown (#886): a `handRevealed` event reaching the human's subscription lands in the
// snapshot's seenHands, and the log tells the other side's viewer "SAE has seen your hand." The frames go through the
// session's real subscription (onHumanFrame); only the frame's events are made by the test.
import type { GameEvent, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { lineText } from "../eventPresentation.ts";
import { fixtureConfig, fixtureRuleset } from "../testMode/fixture.ts";
import { createLocalMatch } from "../transport/localMatch.ts";
import type { LocalMatch } from "../transport/localMatch.ts";
import { createVsAiSession } from "./session.ts";
import type { VsAiSession } from "./session.ts";
import { standInAi } from "./test/standInAi.ts";
import { VsAiView } from "./VsAiScreen.tsx";

let tick = 0;
const clock = (): number => 1_700_000_000_000 + tick++;

/** A session whose human subscription the test can push a frame into, as the match would. */
function started(human: Side): { session: VsAiSession; deliver: (events: GameEvent[]) => void } {
  let push: ((frame: Frame) => void) | null = null;
  let latest: Frame | null = null;
  const standIn = standInAi({ hold: true });
  const session = createVsAiSession({
    human,
    gameSeed: "game-seed-seen-hands",
    aiSeed: 5,
    clock,
    makeAi: standIn.makeAi,
    makeMatch: (seed, matchClock) => {
      const made = createLocalMatch(fixtureRuleset, fixtureConfig, seed, matchClock);
      if (!made.ok) return made;
      const real = made.value;
      const transportFor: LocalMatch["transportFor"] = (viewer) => {
        const transport = real.transportFor(viewer);
        if (viewer !== human) return transport;
        return {
          ...transport,
          subscribe: (onFrame) => {
            push = onFrame;
            return transport.subscribe((frame) => {
              latest = frame;
              onFrame(frame);
            });
          },
        };
      };
      return { ok: true, value: { ...real, transportFor } };
    },
  });
  const deliver = (events: GameEvent[]): void => {
    if (push === null || latest === null) throw new Error("the session did not subscribe");
    latest = { ...latest, seq: latest.seq + 1, events };
    push(latest);
  };
  return { session, deliver };
}

describe("a vs-AI session and the hands it was shown (#886)", () => {
  it("draws the eye on the rival's hand count from the session's seen hands, on the real screen", () => {
    const { session, deliver } = started("lio");
    const screen = (): string =>
      renderToString(<VsAiView snapshot={session.getSnapshot()} session={session} onNewGame={() => {}} />);
    expect(screen()).not.toContain('data-testid="seen-eye"');
    deliver([
      {
        kind: "handRevealed",
        visibility: "lio",
        side: "sae",
        cards: ["s2", "s1"],
        publicForm: { kind: "handRevealedHidden", visibility: "public", side: "sae", cards: 2 },
      },
    ]);
    expect(screen()).toContain('data-testid="seen-eye"');
    session.stop();
  });

  it("keeps the hand a handRevealed event showed the human, with its cards in order", () => {
    const { session, deliver } = started("lio");
    expect(session.getSnapshot().seenHands).toEqual([]);
    deliver([
      {
        kind: "handRevealed",
        visibility: "lio",
        side: "sae",
        cards: ["s2", "s1"],
        publicForm: { kind: "handRevealedHidden", visibility: "public", side: "sae", cards: 2 },
      },
    ]);
    const [hand, ...rest] = session.getSnapshot().seenHands;
    expect(rest).toEqual([]);
    expect(hand).toMatchObject({ side: "sae", cards: ["s2", "s1"] });
    session.stop();
  });

  it("keeps nothing from the public form of a hand shown to the other side", () => {
    const { session, deliver } = started("lio");
    deliver([{ kind: "handRevealedHidden", visibility: "public", side: "sae", cards: 2 }]);
    expect(session.getSnapshot().seenHands).toEqual([]);
    session.stop();
  });

  it("logs 'SAE has seen your hand.' when the rival was shown the human's own hand", () => {
    const { session, deliver } = started("lio");
    deliver([{ kind: "handRevealedHidden", visibility: "public", side: "lio", cards: 3 }]);
    expect(session.getSnapshot().log.map(lineText).at(-1)).toBe("SAE has seen your hand.");
    session.stop();
  });

  it("logs the neutral line for the rival's hand, shown to the human's side only", () => {
    const { session, deliver } = started("lio");
    deliver([{ kind: "handRevealedHidden", visibility: "public", side: "sae", cards: 3 }]);
    expect(session.getSnapshot().log.map(lineText).at(-1)).toBe("SAE's hand of 3 cards was shown to the other side.");
    session.stop();
  });
});
