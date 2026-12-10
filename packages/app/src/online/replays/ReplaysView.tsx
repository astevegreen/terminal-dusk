// The home menu's Replays screen for a signed-in player, drawn from one answer of myReplays (docs/design/screen-layout.md,
// "Home menu screens"): loading, the refusal with Try again, a plain line when there is nothing, or the finished games
// newest first, each with Watch replay. No hooks, so tests can walk it without a browser.
import type { LobbyResult } from "../lobbyHttp.ts";
import { LOBBY_REFUSAL } from "../lobbyText.ts";
import type { MyGame } from "../myGames.ts";
import { SCREEN_THEME } from "../../game/themes/eraTheme.ts";
import { replayLine } from "./replaysText.ts";

const TAP = { minHeight: 44, minWidth: 44 } as const;

export const NO_REPLAYS = "No finished online games in the last 5 days.";
export const KEPT_NOTE = "Replays are kept for 5 days after a game ends.";

function Body({
  replays,
  now,
  onOpen,
  onRetry,
}: Readonly<{
  replays: LobbyResult<MyGame[]> | null;
  now: number;
  onOpen: (matchId: string) => void;
  onRetry: () => void;
}>) {
  if (replays === null) return <p>Loading your replays…</p>;
  if (!replays.ok) {
    return (
      <>
        <p role="alert">{LOBBY_REFUSAL[replays.error.code]}</p>
        <button type="button" style={TAP} onClick={onRetry}>
          Try again
        </button>
      </>
    );
  }
  if (replays.value.length === 0) {
    return (
      <>
        <p>{NO_REPLAYS}</p>
        <p>{KEPT_NOTE}</p>
      </>
    );
  }
  return (
    <ul>
      {replays.value.map((game) => (
        <li key={game.matchId}>
          <span>{replayLine(game, now)}</span>{" "}
          <button type="button" style={TAP} onClick={() => onOpen(game.matchId)}>
            Watch replay
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The signed-in Replays screen; `replays` is null while the list is asked for. */
export function ReplaysView({
  replays,
  now,
  onOpen,
  onRetry,
  onBack,
}: Readonly<{
  replays: LobbyResult<MyGame[]> | null;
  now: number;
  onOpen: (matchId: string) => void;
  onRetry: () => void;
  onBack: () => void;
}>) {
  return (
    <main className="screen" data-theme={SCREEN_THEME} style={{ maxWidth: "100%", boxSizing: "border-box" }}>
      <h1>Replays</h1>
      <Body replays={replays} now={now} onOpen={onOpen} onRetry={onRetry} />
      <button type="button" style={TAP} onClick={onBack}>
        Back
      </button>
    </main>
  );
}
