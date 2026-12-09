// The watcher's status line (#768), apart from the view so the held menu line (online/heldLines.tsx) can use it.
import { gameOverText } from "../../displayText.ts";
import { SIDE_NAME } from "../lobbyText.ts";
import type { OnlineGameSnapshot } from "../onlineGame.ts";

/** The status line for a watcher: never "your move" or "you won", since a watcher plays neither side. */
export function watchText({ turn, frame }: Pick<OnlineGameSnapshot, "turn" | "frame">): string {
  if (frame === null || turn === "loading" || turn === "mine") return "Loading the game";
  const pub = frame.view.public;
  if (pub.status.kind === "over") return gameOverText(pub.status, "spectator");
  const waiting = pub.pending[0]?.side;
  return waiting === undefined ? "Loading the game" : `Waiting for ${SIDE_NAME[waiting]}`;
}
