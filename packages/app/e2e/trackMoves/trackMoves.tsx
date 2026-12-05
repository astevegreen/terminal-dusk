// The test page behind trackMoves.e2e.ts (#889): the real game-against-the-AI view on a real frame of the six-region game
// (../vsAiPage.tsx), inside the app's move speed setting, as moves/moves.tsx has it. `window.trackPage.play(kind)` brings
// one frame whose events move a track, as a game against the AI brings the rival's move, and LIO's next decision with it:
// the score moving two steps to LIO, Escalation rising two steps, an Escalation crisis, and a tech race attempt that
// succeeds or fails. The frame's public state already holds the new values, as the engine's frames do.
import type { Decision, GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { speedSettings } from "../../src/game/movePlayer/moveSpeed.ts";
import { MoveSpeedContext } from "../../src/game/movePlayer/SpeedControl.tsx";
import { webStore } from "../../src/platform/storage.ts";
import { mountVsAiPage } from "../vsAiPage.tsx";

export type TrackKind = "score" | "escalation" | "crisis" | "techOk" | "techFail";

export type TrackPage = {
  /** The score, Escalation and tech marker the game starts with. */
  start: { score: number; escalation: number; tech: number };
  /** Brings the frame for `kind`. */
  play: (kind: TrackKind) => void;
};

const speed = speedSettings(webStore(localStorage));
const view = mountVsAiPage((game) => <MoveSpeedContext.Provider value={speed}>{game}</MoveSpeedContext.Provider>);
const first = view.start.view.public;
const score = first.score ?? 0;
const escalation = first.escalation ?? 0;
const tech = first.techRace?.marker ?? 0;

const next: Decision = { id: "tracks-next", side: "lio", kind: "yesNo", options: {} };

/** The frame after the one on screen: `events`, then LIO's decision, with `change` made to the public part. */
function after(events: GameEvent[], change: (pub: Frame["view"]["public"]) => Partial<Frame["view"]["public"]>): void {
  const frame: Frame = view.snapshot().frame ?? view.start;
  const pub = frame.view.public;
  view.set({
    ...view.snapshot(),
    frame: {
      ...frame,
      seq: frame.seq + 1,
      events,
      decision: next,
      view: { ...frame.view, public: { ...pub, ...change(pub), pending: [next] } },
    },
  });
}

const attempt = (from: number, to: number, draw: number): GameEvent => ({
  kind: "techRaceAttempted",
  visibility: "public",
  side: "sae",
  card: "s2",
  points: 1,
  cost: 1,
  draw,
  bonus: 0,
  from,
  to,
  first: false,
});

const page: TrackPage = {
  start: { score, escalation, tech },
  play: (kind) => {
    if (kind === "score") {
      const ev: GameEvent = { kind: "scoreChanged", visibility: "public", from: score, to: score - 2 };
      after([ev], () => ({ score: score - 2 }));
    } else if (kind === "escalation") {
      const ev: GameEvent = { kind: "escalationChanged", visibility: "public", from: escalation, to: escalation + 2 };
      after([ev], () => ({ escalation: escalation + 2 }));
    } else if (kind === "crisis") {
      after([{ kind: "escalationCrisis", visibility: "public", side: "sae", value: 4 }], () => ({}));
    } else if (kind === "techOk") {
      after([attempt(tech, tech + 1, 5)], (pub) => ({ techRace: { ...pub.techRace!, marker: tech + 1 } }));
    } else {
      after([attempt(tech, tech, 3)], () => ({}));
    }
  },
};

Object.assign(window, { trackPage: page });
