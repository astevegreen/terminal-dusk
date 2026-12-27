// The state behind a game against the AI: one local match on the developer fixture, the human's latest frame
// and log, and the AI side's frames, which the session answers through the AI opponent. It holds display data
// only; the rules stay in the host, and the AI sees only its own side's view.
import type { AnswerValue, CardId, EraId, Ruleset, Seed, Side } from "@terminal-dusk/engine";
import { withRecent } from "../game/movePlayer/recentFrames.ts";
import type { Frame, HostError } from "@terminal-dusk/host";
import { eraText, mapNames } from "../displayText.ts";
import type { GameNames, MapNames } from "../displayText.ts";
import { logEntry } from "../eventPresentation.ts";
import { withSeenHands } from "../game/seenHands.ts";
import type { SeenHand } from "../game/seenHands.ts";
import type { LogLine } from "../eventPresentation.ts";
import { cardName, fixtureConfig, fixtureRuleset } from "../testMode/fixture.ts";
import { toRecording } from "../replay/recording.ts";
import type { ReplayRecording } from "../replay/recording.ts";
import { createLocalMatch } from "../transport/localMatch.ts";
import type { LocalMatch, LocalMove } from "../transport/localMatch.ts";
import type { AiTier, MakeAi } from "./aiOpponent.ts";
import { DEFAULT_TIER } from "./difficulty.tsx";

export type VsAiSnapshot = {
  human: Side;
  /** The AI's difficulty in this game (#508). */
  tier: AiTier;
  /** The human's latest frame, or null when the match could not be made. */
  frame: Frame | null;
  /** The latest frames, oldest first, `frame` last (game/movePlayer/recentFrames.ts): the game screen plays any that
   *  reached it in one render with a newer one. */
  recent: readonly Frame[];
  /** The game's events as log lines for the human, oldest first, naming their cards (#775). */
  log: LogLine[];
  /** The hands the human was shown, oldest first (#886): from the events it received only. */
  seenHands: readonly SeenHand[];
  /** The era of the latest eraStarted event in the human's log, or null if none yet. */
  era: EraId | null;
  /** The error code of the human's last refused answer or of a failed start, or null. */
  refusal: string | null;
  /** The error code of a refused AI answer (a bug to report), or null. Once set, the AI is stopped. */
  aiRefusal: string | null;
  /** True once the device refused to keep the game (private window, full storage): Continue game will not find it. */
  saveRefused: boolean;
  /** True when the saved game to continue would not replay: no game opens, and the save stays on the device. */
  saveStuck: boolean;
  /** True once the game is over and its replay is ready (the replay itself is not in the snapshot). */
  replayReady: boolean;
};

export type VsAiOptions = {
  human: Side;
  gameSeed: Seed;
  aiSeed: number;
  clock: () => number;
  makeAi: MakeAi;
  /** The AI's difficulty (#508); Medium when left out. */
  tier?: AiTier;
  /** The rules the match and the AI use; the developer fixture when left out. Must fit what makeMatch makes. */
  ruleset?: Ruleset;
  /** Makes the match; the developer fixture when left out. Tests use it to watch the transports. */
  makeMatch?: (seed: Seed, clock: () => number) => { ok: true; value: LocalMatch } | { ok: false; error: HostError };
  /** How the log names cards; the developer fixture's names when left out. Must fit what makeMatch makes. */
  label?: (id: CardId) => string;
  /** The moves of a saved unfinished game (Continue game): the match replays them before play goes on, and the AI is
   *  asked only about what waits after them. A save the rules refuse opens no game, and stays until
   *  the player removes it (removeSave) or a new game replaces it. */
  resume?: readonly LocalMove[];
  /** Keeps the game on the device: called with its moves after each accepted move, the last one too, and with null once
   *  the result has been shown (resultShown) or the player removes it.
   *  The session never touches storage itself (hard rule 8). A save that returns a promise of false was refused by the device. */
  onSave?: (moves: readonly LocalMove[] | null) => unknown;
};

export type VsAiSession = {
  getSnapshot(): VsAiSnapshot;
  subscribe(listener: () => void): () => void;
  /** Sends the human's answer; a refusal shows up in the snapshot. */
  answer(value: AnswerValue): Promise<void>;
  /** The finished game as a recording for the replay viewer, or null while it is not ready. */
  replay(): ReplayRecording | null;
  /** The player has seen how the game ended: the finished game is kept no longer. Until then Continue game opens it, so
   *  a page loaded again during the last scoring still comes to the result (playtest, 27 Dec 2026). */
  resultShown(): void;
  /** Takes a saved game that would not open (`saveStuck`) off the device. */
  removeSave(): void;
  /** Stops the AI and the session. Nothing is asked or sent afterwards. */
  stop(): void;
};

const fixtureMatch = (seed: Seed, clock: () => number) => createLocalMatch(fixtureRuleset, fixtureConfig, seed, clock);

/** The code shown when the AI gives no answer to a decision it was asked about. */
export const NO_ANSWER = "noAnswer";

export function createVsAiSession(options: VsAiOptions): VsAiSession {
  const { human, clock } = options;
  const tier = options.tier ?? DEFAULT_TIER;
  const aiSide: Side = human === "lio" ? "sae" : "lio";
  const listeners = new Set<() => void>();
  let snapshot: VsAiSnapshot = {
    human,
    tier,
    frame: null,
    recent: [],
    log: [],
    seenHands: [],
    era: null,
    refusal: null,
    aiRefusal: null,
    saveRefused: false,
    saveStuck: false,
    replayReady: false,
  };
  const publish = (change: Partial<VsAiSnapshot>): void => {
    snapshot = { ...snapshot, ...change };
    for (const listener of [...listeners]) listener();
  };
  // True once the player has seen the finished game's result.
  let seen = false;
  const base = {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    removeSave(): void {
      if (snapshot.saveStuck) options.onSave?.(null);
    },
    resultShown(): void {
      const { frame } = snapshot;
      if (seen || frame === null || frame.view.public.status.kind === "active") return;
      seen = true;
      options.onSave?.(null);
    },
  };

  const made = (options.makeMatch ?? fixtureMatch)(options.gameSeed, clock);
  if (!made.ok) {
    snapshot = { ...snapshot, refusal: made.error.code, saveStuck: options.resume !== undefined };
    return { ...base, answer: () => Promise.resolve(), replay: () => null, stop: () => {} };
  }
  const humanTransport = made.value.transportFor(human);
  const aiTransport = made.value.transportFor(aiSide);
  const ai = options.makeAi(options.ruleset ?? fixtureRuleset, aiSide, options.aiSeed, tier);
  let stopped = false;
  let aiStopped = false;
  let lastSeq = -1;
  const asked = new Set<string>();
  let aiFrame: Frame | null = null;
  // True while a saved game's moves are replayed: frames build the log as in play, but the AI is not asked and
  // nothing is saved.
  let restoring = options.resume !== undefined;
  const save = (): void => {
    if (restoring || stopped || seen || !options.onSave) return;
    const saved = options.onSave(made.value.moves());
    if (!(saved instanceof Promise)) return;
    const refused = (): void => {
      // Once the result is shown the game's save is removed on purpose, so not finding it again is no failure.
      if (!stopped && !seen && !snapshot.saveRefused) publish({ saveRefused: true });
    };
    // A save that fails outright (a rejected promise) is refused too, never an unhandled rejection.
    saved.then((kept: unknown) => {
      if (!kept) refused();
    }, refused);
  };
  const names: Omit<GameNames, keyof MapNames> = { card: options.label ?? cardName, era: eraText };

  const stopAi = (): void => {
    if (aiStopped) return;
    aiStopped = true;
    ai.stop();
  };

  const onHumanFrame = (frame: Frame): void => {
    // A frame with the seq already logged (the one a subscription starts with) adds no lines.
    let { log, era, seenHands } = snapshot;
    if (frame.seq > lastSeq) {
      seenHands = withSeenHands(seenHands, frame, snapshot.frame, era);
      const context = { ...names, viewer: frame.viewer, ...mapNames(frame.view.public) };
      log = [...log, ...frame.events.map((event) => logEntry(event, context))];
      lastSeq = frame.seq;
      for (const event of frame.events) if (event.kind === "eraStarted") era = event.era;
    }
    const recent = withRecent(snapshot.recent, frame);
    publish({ frame, recent, log, era, seenHands, refusal: null, replayReady: made.value.archive() !== null });
    save();
  };

  // Sends the AI's answer to `decisionId` if the AI's latest frame still waits on it. A stale seq means a newer
  // frame arrived while the answer was queued, so it is checked again against that frame.
  const send = async (decisionId: string, value: AnswerValue | null): Promise<void> => {
    for (;;) {
      const latest = aiFrame;
      if (aiStopped || !latest || latest.decision?.id !== decisionId) return;
      if (value === null) {
        publish({ aiRefusal: NO_ANSWER });
        stopAi();
        return;
      }
      const result = await aiTransport.submit({ decisionId, expectedSeq: latest.seq, value });
      if (result.ok) return;
      if (result.error.code === "staleSeq" && aiFrame !== latest) continue;
      if (!aiStopped) publish({ aiRefusal: result.error.code });
      stopAi();
      return;
    }
  };

  // The AI is asked once per decision, so its answers depend only on the seeds and the human's answers.
  const onAiFrame = (frame: Frame): void => {
    aiFrame = frame;
    const decision = frame.decision;
    if (restoring || aiStopped || !decision || frame.view.public.status.kind !== "active" || asked.has(decision.id))
      return;
    asked.add(decision.id);
    // An AI that fails instead of answering counts as giving no answer, so the game never waits on it for ever.
    // It is asked at once, as before (an async function runs up to its first await straight away), and an AI that
    // throws before giving a promise is caught the same way as one that rejects.
    const ask = async (): Promise<AnswerValue | null> => {
      try {
        return await ai.answer(frame.view);
      } catch {
        return null;
      }
    };
    void ask()
      .then((value) => send(decision.id, value))
      .catch(() => {
        if (!aiStopped) publish({ aiRefusal: NO_ANSWER });
        stopAi();
      });
  };

  const unsubscribeHuman = humanTransport.subscribe(onHumanFrame);
  const unsubscribeAi = aiTransport.subscribe(onAiFrame);
  if (options.resume !== undefined) {
    const restored = made.value.restore(options.resume);
    restoring = false;
    if (restored.ok) {
      // The old moves are not played again on screen: the game opens on where it stands.
      if (snapshot.frame) publish({ recent: [snapshot.frame] });
      if (snapshot.frame) save();
      if (aiFrame) onAiFrame(aiFrame);
    } else {
      stopAi();
      unsubscribeHuman();
      unsubscribeAi();
      stopped = true;
      const refusal = restored.error.code;
      publish({ frame: null, recent: [], log: [], seenHands: [], era: null, refusal, saveStuck: true });
    }
  }

  return {
    ...base,
    async answer(value) {
      const { frame } = snapshot;
      const decision = frame?.decision;
      if (stopped || !frame || !decision) return;
      // A new answer clears the last refusal, so a repeated refusal shows again rather than looking unchanged.
      if (snapshot.refusal !== null) publish({ refusal: null });
      let seq = frame.seq;
      for (;;) {
        const result = await humanTransport.submit({ decisionId: decision.id, expectedSeq: seq, value });
        if (stopped || result.ok) return;
        // On a decision both sides answer at once, the AI's answer can reach the match between the tap and this
        // submission and move the seq on. The tap still answers the same waiting decision, so it is sent again
        // against the newer frame, as the AI's own answers are (send above).
        const latest = snapshot.frame;
        if (result.error.code === "staleSeq" && latest && latest.seq > seq && latest.decision?.id === decision.id) {
          seq = latest.seq;
          continue;
        }
        publish({ refusal: result.error.code });
        return;
      }
    },
    replay() {
      const archive = made.value.archive();
      // The replay names the AI's difficulty, which explains how the AI played (#508).
      return archive ? { ...toRecording(archive), aiTier: tier } : null;
    },
    stop() {
      stopped = true;
      stopAi();
      unsubscribeHuman();
      unsubscribeAi();
    },
  };
}
