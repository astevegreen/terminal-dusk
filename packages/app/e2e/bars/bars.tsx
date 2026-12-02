// The test page behind onlineBars.e2e.ts (L10, #490): the real Online and Watch game views (OnlineGameView,
// WatchView), drawn from a real frame of the six-region game made on a local match, with a snapshot written here in
// place of the one the online session would fetch. So their status strips, whose page lines (Back, the turn and
// deadline lines, "Watching") wait in the strip's menu (#770), are measured in a browser without the online stack. `?view=` picks the screen: `online-mine`, `online-rival` (the default) or `watch`.
// For #785, `?era=era-2` or `era-3` shows the same frame as if the game were in that era (the frame's era and the
// session's, which choose the theme in the views themselves), and `?ring` gives each side to move a deadline ring.
import { createRoot } from "react-dom/client";
import type { EraId, Viewer } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import {
  firstDeckCardName,
  firstDeckCardQuestion,
  firstDeckCardRules,
  firstDeckRuleset,
  sixRegionMapConfig,
} from "@terminal-dusk/host/first-deck";
import { pointsOf } from "../../src/displayText.ts";
import type { OnlineGameSnapshot } from "../../src/online/onlineGame.ts";
import { OnlineGameView } from "../../src/online/OnlineGameView.tsx";
import { WatchView } from "../../src/online/watch/WatchView.tsx";
import { createLocalMatch } from "../../src/transport/localMatch.ts";

const NOW = 1_800_000_000_000;
const HOUR = 3_600_000;
// The longest lines the views write: a deadline with its extension still to come, and a long log line.
const DEADLINE = {
  side: "lio",
  at: NOW + 95 * HOUR,
  rule: "graceThenLoss",
  days: 3,
  graceLeft: true,
  now: NOW,
} as const;
const LOG = ["LIO placed 1 influence in Poland for 1 point.", "SAE placed 1 influence in Ukraine for 1 point."];
const params = new URLSearchParams(location.search);
const ERA: EraId = params.get("era") ?? "era-1";
// Two days of three left on each side's clock: drawn only round the side to move (statusStrip.tsx). Without `?ring`
// the snapshot has no rings, as before.
const RINGS = params.has("ring")
  ? { rings: { lio: { at: NOW + 48 * HOUR, days: 3 as const }, sae: { at: NOW + 48 * HOUR, days: 3 as const } } }
  : {};

function frameFor(viewer: Viewer): Frame {
  const made = createLocalMatch(firstDeckRuleset, sixRegionMapConfig(), "0123456789abcdef", () => NOW);
  if (!made.ok) throw new Error(made.error.code);
  let frame: Frame | null = null;
  made.value.transportFor(viewer).subscribe((f) => {
    frame = f;
  });
  if (frame === null) throw new Error("no frame");
  const shown: Frame = frame;
  return { ...shown, view: { ...shown.view, public: { ...shown.view.public, era: ERA } } };
}

const display = {
  label: firstDeckCardName,
  question: firstDeckCardQuestion,
  rules: firstDeckCardRules,
  affiliation: (id: string) => firstDeckRuleset.cards.find((card) => card.id === id)?.affiliation,
  onBack: () => undefined,
};

function screen(view: string) {
  if (view === "watch") {
    const snapshot: OnlineGameSnapshot = {
      frame: frameFor("spectator"),
      log: LOG,
      era: ERA,
      turn: "rival",
      deadline: null,
      ...RINGS,
      refusal: null,
      signedOut: false,
    };
    return <WatchView snapshot={snapshot} replay={null} {...display} />;
  }
  // online-used: your move, with the extra deadline already used, the Details panel's longest deadline line (#504).
  const mine = view === "online-mine" || view === "online-used";
  const deadline = mine ? { ...DEADLINE, graceLeft: view !== "online-used" } : { ...DEADLINE, side: "sae" as const };
  const frame = frameFor("lio");
  const snapshot: OnlineGameSnapshot = {
    // On the rival's turn this side has no decision to answer.
    frame: mine ? frame : { ...frame, decision: null },
    log: LOG,
    era: ERA,
    turn: mine ? "mine" : "rival",
    deadline,
    ...RINGS,
    refusal: null,
    signedOut: false,
  };
  const game = { answer: () => Promise.resolve(), close: () => undefined };
  return <OnlineGameView snapshot={snapshot} game={game} points={pointsOf(firstDeckRuleset)} {...display} />;
}

const root = document.getElementById("root");
if (!root) throw new Error("the test page has no #root element");
createRoot(root).render(screen(params.get("view") ?? "online-rival"));
