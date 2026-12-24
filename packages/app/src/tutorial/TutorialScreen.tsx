// The tutorial screen (#642): the lesson's game against the Easy AI, played as LIO on the same game view as every
// game against the AI, with the coach's words drawn over it (TutorialCoach.tsx). A guest opens it with no sign-in and
// no entitlement: the edition comes from the App (#647): the Full Game for an owner, otherwise the free game, which the
// engine ends after Era 1's scoring. When the coaching ends the game goes on as a normal game; a free game's end adds
// the Full Game offer to the usual end of a game against the AI.
import { TUTORIAL_LESSONS } from "@terminal-dusk/host";
import type { Lesson, TutorialEdition } from "@terminal-dusk/host";
import {
  firstDeckCardName,
  firstDeckCardQuestion,
  firstDeckCardRules,
  firstDeckRuleset,
} from "@terminal-dusk/host/first-deck";
import type { CardId } from "@terminal-dusk/engine";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { pointsOf } from "../displayText.ts";
import { CoachFocus } from "../game/coachFocus.ts";
import { SharpTilesWanted } from "../game/map/SharpTiles.tsx";
import { useMoveSpeed } from "../game/movePlayer/SpeedControl.tsx";
import type { MakeAi } from "../vsAi/aiOpponent.ts";
import { openSession, VsAiView } from "../vsAi/VsAiScreen.tsx";
import { exposeForPlaytest } from "../vsAi/playtestProbe.ts";
import type { VsAiSession } from "../vsAi/session.ts";
import { createWorkerAi } from "../vsAi/workerAi.ts";
import { coachBeatFor } from "./coachBeat.ts";
import { FullGameOffer } from "./FullGameOffer.tsx";
import { TutorialCoach } from "./TutorialCoach.tsx";
import { NO_COACHING } from "./tutorialMatch.ts";
import type { TutorialMatch } from "./tutorialMatch.ts";
import { createTutorialSession } from "./tutorialSession.ts";
import type { TutorialSession } from "./tutorialSession.ts";
import "./tutorial.css";

const points = pointsOf(firstDeckRuleset);
const affiliation = (id: CardId) => firstDeckRuleset.cards.find((card) => card.id === id)?.affiliation;
type Place = NonNullable<CoachFocus>["place"];
const noMatch = {
  subscribeCoaching: () => () => {},
  coaching: () => NO_COACHING,
  skip: () => {},
  ok: () => {},
};

/** The lesson's game on the game view, with the coach over it and, at a free game's end, the Full Game offer. */
export function TutorialGame({
  lesson,
  started,
  edition,
  owner = false,
  onNewGame,
  onHome,
}: Readonly<{
  lesson: Lesson;
  started: TutorialSession;
  /** The edition this run of the lesson was started with. */
  edition: TutorialEdition;
  /** The player owns the Full Game by now, so no offer is made even at a free game's end (#686). */
  owner?: boolean;
  onNewGame: () => void;
  /** Home on the game over panel (#1084). */
  onHome?: (() => void) | undefined;
}>) {
  const { session } = started;
  const match: Pick<TutorialMatch, "coaching" | "subscribeCoaching" | "skip" | "ok"> = started.match ?? noMatch;
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const coaching = useSyncExternalStore(match.subscribeCoaching, match.coaching, match.coaching);
  // Only a build for the AI playtest harness reads the lesson this way (playtestProbe.ts); any other build adds nothing.
  useEffect(() => exposeForPlaytest(session.getSnapshot), [session]);
  const { piece, step } = coaching;
  // A step whose words follow the game (the battleground in reach) can move on to another country: the map follows it.
  const place = piece === null || typeof piece === "string" ? null : JSON.stringify(piece);
  const focus = useMemo<CoachFocus>(
    () => (place === null ? null : { step: `${step} ${place}`, place: JSON.parse(place) as Place }),
    [place, step],
  );
  return (
    <CoachFocus.Provider value={focus}>
      <VsAiView
        snapshot={snapshot}
        session={session}
        onNewGame={onNewGame}
        note={lesson.title}
        label={firstDeckCardName}
        question={firstDeckCardQuestion}
        affiliation={affiliation}
        rules={firstDeckCardRules}
        points={points}
        unavailable={coaching.unavailable}
        coach={
          <TutorialCoach
            lesson={lesson}
            coaching={coaching}
            seq={snapshot.frame?.seq}
            map={snapshot.frame?.view.public.map}
            onSkip={() => match.skip()}
            onOk={(step) => match.ok(step)}
            gameOver={snapshot.frame?.view.public.status.kind === "over"}
          />
        }
        offer={edition === "free" && !owner ? <FullGameOffer /> : undefined}
        onHome={onHome}
        confirmHome
      />
    </CoachFocus.Provider>
  );
}

export type TutorialScreenProps = {
  clock: () => number;
  newSeed: () => string;
  newAiSeed: () => number;
  /** The AI opponent; the Web Worker one when left out. */
  makeAi?: MakeAi;
  /** The lesson; the first bundled one when left out. */
  lesson?: Lesson;
  /** Which edition's game the lesson sets up: the App picks it from the player's entitlements (#647); free when left out. */
  edition?: TutorialEdition;
  /** Home on the game over panel (#1084): the home menu. */
  onHome?: (() => void) | undefined;
};

/** Starts one lesson's session when it mounts and stops it (and so the AI) when it goes. */
function Playing({
  start,
  ...game
}: Readonly<{ start: () => TutorialSession } & Omit<Parameters<typeof TutorialGame>[0], "started">>) {
  const [started, setStarted] = useState<TutorialSession | null>(null);
  useEffect(() => {
    let current: TutorialSession | null = null;
    return openSession(
      (): VsAiSession => {
        current = start();
        return current.session;
      },
      () => setStarted(current),
    );
  }, [start]);
  return started ? <TutorialGame {...game} started={started} /> : null;
}

export function TutorialScreen({
  clock,
  newSeed,
  newAiSeed,
  makeAi = createWorkerAi,
  lesson = TUTORIAL_LESSONS[0]!,
  edition = "free",
  onHome,
}: Readonly<TutorialScreenProps>) {
  // New game starts the lesson again from its first chapter, with the edition the player has by then. A running lesson
  // keeps the one it started with, so an answer about what the player owns never restarts it (#686).
  const [run, setRun] = useState({ number: 0, edition });
  // At Instant nothing plays between frames, so a step the learner cannot act on gets its beat from the AI waiting
  // (coachBeat.ts); the speed is read at each reply, so a change mid-lesson counts from the next one.
  const speed = useMoveSpeed();
  const beatMs = useRef(coachBeatFor(speed));
  useEffect(() => {
    beatMs.current = coachBeatFor(speed);
  }, [speed]);
  const start = useCallback(
    () =>
      createTutorialSession({
        lesson,
        edition: run.edition,
        clock,
        newSeed,
        newAiSeed,
        makeAi,
        coachBeatMs: () => beatMs.current,
      }),
    [lesson, run.edition, clock, newSeed, newAiSeed, makeAi],
  );
  return (
    <SharpTilesWanted value={false}>
      <Playing
        key={run.number}
        start={start}
        lesson={lesson}
        edition={run.edition}
        owner={edition === "full"}
        onHome={onHome}
        onNewGame={() => setRun(({ number }) => ({ number: number + 1, edition }))}
      />
    </SharpTilesWanted>
  );
}
