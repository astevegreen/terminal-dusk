// The home menu's Continue game screen (docs/design/screen-layout.md, "Home menu screens"): the online games waiting
// on your move, newest first, and your last unfinished game against the AI. Choosing one opens it where it stands.
// Drawn from plain data with no hooks, so tests can walk it without a browser; ContinueScreen.tsx reads the data.
import type { Ref } from "react";
import { REMOVE_SAVED } from "../refusalText.ts";
import { SIDE_NAME } from "../sideName.ts";
import type { Side } from "@terminal-dusk/engine";
import type { MyGame } from "../online/myGames.ts";
import { SCREEN_THEME } from "../game/themes/eraTheme.ts";
import type { AiTier } from "../vsAi/aiOpponent.ts";
import { difficultyText } from "../vsAi/difficulty.tsx";

const TAP = { minHeight: 44, minWidth: 44 } as const;

/** The online part: the games read for a signed-in player, or why there are none to show. */
export type ContinueOnline =
  | { kind: "notSetUp" }
  | { kind: "signedOut" }
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "games"; list: readonly MyGame[] };

/** The saved unfinished game against the AI, as the screen names it. */
export type ContinueAi = { side: Side; tier: AiTier; game: string };

/** Shown in place of a saved game played under other rules than this build's: it is kept, and never played on. */
export const AI_OTHER_RULES =
  "The rules have changed since your saved game was played, so it cannot be continued. A new game takes its place.";

export const NOTHING_TO_CONTINUE = "Nothing to continue";
export const ONLINE_SIGNED_OUT = "Sign in under Play online to see your online games.";
export const ONLINE_FAILED = "Could not read your online games.";

/** The online games waiting on the player's move, newest first (myGames already sorts them so). */
export function waitingOnMe(list: readonly MyGame[]): MyGame[] {
  return list.filter((game) => game.status.kind === "active" && game.myDeadline !== undefined);
}

function OnlineNote({ online }: Readonly<{ online: ContinueOnline }>) {
  if (online.kind === "signedOut") return <p>{ONLINE_SIGNED_OUT}</p>;
  if (online.kind === "loading") return <output>Loading your online games…</output>;
  if (online.kind === "failed") return <p role="alert">{ONLINE_FAILED}</p>;
  return null;
}

export function ContinueView({
  online,
  ai,
  onOpenOnline,
  onContinueAi,
  onRemoveAi,
  onBack,
  backRef,
}: Readonly<{
  online: ContinueOnline;
  /** The saved game, or that it is from other rules. */
  ai: ContinueAi | "otherRules" | null;
  onOpenOnline: (matchId: string) => void;
  onContinueAi: () => void;
  /** Takes a saved game from other rules off the device. */
  onRemoveAi: () => void;
  onBack: () => void;
  backRef?: Ref<HTMLButtonElement> | undefined;
}>) {
  const games = online.kind === "games" ? waitingOnMe(online.list) : [];
  // "Nothing to continue" only once nothing is still loading: a list on its way may yet hold a game.
  const empty = ai === null && games.length === 0 && online.kind !== "loading";
  return (
    <main className="screen" data-theme={SCREEN_THEME}>
      <h1>Continue game</h1>
      {empty && <p>{NOTHING_TO_CONTINUE}</p>}
      {games.length > 0 && (
        <section aria-labelledby="continue-online">
          <h2 id="continue-online">Online, your move</h2>
          <ul>
            {games.map((game) => (
              <li key={game.matchId}>
                <span>{`You play ${SIDE_NAME[game.mySide]}${game.ranked ? ", ranked" : ""}. Your move.`}</span>{" "}
                <button type="button" style={TAP} onClick={() => onOpenOnline(game.matchId)}>
                  Open
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <OnlineNote online={online} />
      {ai === "otherRules" && (
        <section aria-labelledby="continue-ai">
          <h2 id="continue-ai">Against the AI</h2>
          <p>{AI_OTHER_RULES}</p>
          <button type="button" style={TAP} onClick={onRemoveAi}>
            {REMOVE_SAVED}
          </button>
        </section>
      )}
      {ai !== null && ai !== "otherRules" && (
        <section aria-labelledby="continue-ai">
          <h2 id="continue-ai">Against the AI</h2>
          <p>{`${ai.game}. You play ${SIDE_NAME[ai.side]}. ${difficultyText(ai.tier)}.`}</p>
          <button type="button" style={TAP} onClick={onContinueAi}>
            Continue
          </button>
        </section>
      )}
      <button type="button" style={TAP} onClick={onBack} ref={backRef}>
        Back
      </button>
    </main>
  );
}
