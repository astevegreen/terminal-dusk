// The test page behind eraEvent.e2e.ts (#1106): the real game screen, and the Codex with `?view=codex`, with a made-up
// event that happens by itself as Era 2 starts. The game page draws a real frame of the six-region game, then the next
// one, which scores Era 1, starts Era 2 and runs the event up to the first side's placing. `?viewer=` picks the side.
// The words are about as long as a real event's, so their room is measured. No real game holds this event.
import type { Decision, GameEvent, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import {
  firstDeckCardName,
  firstDeckCardQuestion,
  firstDeckCardRules,
  firstDeckRuleset,
  sixRegionMapConfig,
} from "@terminal-dusk/host/first-deck";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { CodexScreen } from "../../src/codex/CodexScreen.tsx";
import { eraText, mapNames, pointsOf } from "../../src/displayText.ts";
import { EraEventsContext } from "../../src/eraEvents.ts";
import type { EraEventCard } from "../../src/eraEvents.ts";
import { logEntry } from "../../src/eventPresentation.ts";
import { GamePage } from "../../src/game/GamePage.tsx";
import { GameScreen } from "../../src/game/GameScreen.tsx";
import { themeOfPage } from "../../src/game/themes/eraTheme.ts";
import { createLocalMatch } from "../../src/transport/localMatch.ts";

const EVENT: EraEventCard = {
  id: "test-event",
  era: "era-2",
  name: "The Long Test Summit",
  text:
    "Era 2 starts. Escalation drops by 1, and each side adds 1 influence in Afghanistan. Then each side, the one behind on the score first (SAE if level), gets 3 points (4 if a made-up card is lasting) for placing " +
    "influence in Afghanistan, Pakistan, Iraq and Saudi Arabia only.",
  history:
    "Nothing of this happened. These sentences are made up so that the screen can be measured with a history note as long as a real one: a date, two places, a number of people and what followed. " +
    "Nobody met and nothing was signed. Within a month the whole thing was forgotten. Two years later somebody asked about it, and there was still nothing to tell.",
};
const EVENTS = [EVENT];

const params = new URLSearchParams(location.search);
const VIEWER: Side = params.get("viewer") === "lio" ? "lio" : "sae";
const PLACE_IN = ["afghanistan", "pakistan", "iraq", "saudi-arabia"];
const label = (card: string): string => (card === EVENT.id ? EVENT.name : firstDeckCardName(card));

function firstFrame(): Frame {
  const made = createLocalMatch(firstDeckRuleset, sixRegionMapConfig(), "0123456789abcdef", () => 0);
  if (!made.ok) throw new Error(made.error.code);
  let frame: Frame | null = null;
  made.value.transportFor(VIEWER).subscribe((f) => {
    frame = f;
  });
  if (frame === null) throw new Error("no frame");
  const shown: Frame = frame;
  return { ...shown, decision: null, view: { ...shown.view, public: { ...shown.view.public, pending: [] } } };
}

/** The frame after `before`: Era 1 scores, Era 2 starts, and its event asks SAE to place. */
function eventFrame(before: Frame): Frame {
  const pub = before.view.public;
  const changed = (side: Side): GameEvent => ({
    kind: "influenceChanged",
    visibility: "public",
    side,
    country: "afghanistan",
    change: 1,
    source: EVENT.id,
  });
  const events: GameEvent[] = [
    ...(pub.map?.scoring?.regions ?? []).map((r): GameEvent => ({
      kind: "regionScored",
      visibility: "public",
      region: r.region,
      lio: 1,
      sae: 2,
    })),
    { kind: "eraStarted", visibility: "public", era: "era-2", cardsAdded: 0 },
    { kind: "eraEventStarted", visibility: "public", era: "era-2", event: EVENT.id },
    changed("lio"),
    changed("sae"),
    { kind: "pointsSpent", visibility: "public", side: "sae", amount: 3 },
  ];
  const decision: Decision = {
    id: "event-sae",
    side: "sae",
    kind: "placeInfluence",
    options: { points: 3, countries: PLACE_IN },
  };
  const listed = pub.influence ?? [];
  const held = listed.some((e) => e.country === "afghanistan")
    ? listed
    : [...listed, { country: "afghanistan", lio: 0, sae: 0 }];
  const influence = held.map((e) => (e.country === "afghanistan" ? { ...e, lio: e.lio + 1, sae: e.sae + 1 } : e));
  return {
    ...before,
    seq: before.seq + 1,
    events,
    decision: VIEWER === "sae" ? decision : null,
    view: {
      ...before.view,
      public: {
        ...pub,
        era: "era-2",
        eraEvent: EVENT.id,
        turn: 4,
        influence,
        pending: [decision],
        stack: [{ kind: "program", source: EVENT.id, steps: [], next: 0, vars: [] }],
      },
    },
  };
}

const logOf = (frame: Frame) =>
  frame.events.map((event) => logEntry(event, { card: label, era: eraText, ...mapNames(frame.view.public) }));

function Game() {
  const [before] = useState(firstFrame);
  const [frame, setFrame] = useState(before);
  useEffect(() => setFrame(eventFrame(before)), [before]);
  const era = frame === before ? null : "era-2";
  return (
    <GamePage theme={themeOfPage(frame, era)}>
      <GameScreen
        frame={frame}
        log={logOf(frame)}
        era={era}
        label={label}
        question={firstDeckCardQuestion}
        affiliation={(id) => firstDeckRuleset.cards.find((card) => card.id === id)?.affiliation}
        rules={firstDeckCardRules}
        points={pointsOf(firstDeckRuleset)}
        onAnswer={() => undefined}
      />
    </GamePage>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("the test page has no #root element");
createRoot(root).render(
  <EraEventsContext.Provider value={EVENTS}>
    {params.get("view") === "codex" ? <CodexScreen owns={false} checking={false} onBack={() => undefined} /> : <Game />}
  </EraEventsContext.Provider>,
);
