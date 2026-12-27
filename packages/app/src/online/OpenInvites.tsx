// The lobby's "Open invites" part: the player's own private-game invites that nobody has joined yet, each with its
// code, how the game is set up, Copy and Cancel. A failed read shows its message here and nowhere else, and keeps the
// invites already read. Like the rest of LobbyView it uses no hooks.
import type { MatchDeadline } from "@terminal-dusk/host";
import type { OpenInvite, SideMode } from "./lobby.ts";
import type { LobbyRefusal } from "./lobbyHttp.ts";
import type { LobbySession, LobbySnapshot } from "./lobbySession.ts";
import { INVITE_GONE, LOBBY_REFUSAL, SIDE_NAME } from "./lobbyText.ts";

const TAP = { minHeight: 44, minWidth: 44 } as const;

export const INVITES_LOADING = "Loading your open invites…";
export const NO_INVITES = "You have no open invites.";

const RULE_WORDS: Record<MatchDeadline["rule"], string> = {
  lossOnTime: "loss on time",
  graceThenLoss: "one extra deadline, then loss on time",
  defaultAnswer: "the game plays for a late player",
};

function sidesWords(sides: SideMode): string {
  if (sides.mode === "random") return "Random sides";
  return sides.mode === "host" ? `You play ${SIDE_NAME[sides.hostSide]}` : "Your friend picks the side";
}

/** The day an invite ends, such as "3 Jan", in the player's own time zone. */
const dayText = (at: number): string => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

function clockWords(deadline: MatchDeadline | null): string {
  if (deadline === null) return "No time limit";
  const { days, rule } = deadline;
  return `${days} ${days === 1 ? "day" : "days"} for each move: ${RULE_WORDS[rule]}`;
}

/** How an invite's game is set up and until when it can be joined, in one line. */
export function inviteLine({ sides, deadline, expiresAt }: OpenInvite): string {
  return `${sidesWords(sides)}. ${clockWords(deadline)}. Open until ${dayText(expiresAt)}.`;
}

const cancelWords = (refusal: LobbyRefusal): string =>
  refusal === "inviteNotFound" ? INVITE_GONE : LOBBY_REFUSAL[refusal];

type Actions = Pick<LobbySession, "copyInvite" | "cancelInvite" | "refreshInvites">;
type Props = Readonly<{ invites: LobbySnapshot["invites"]; actions: Actions }>;

function InviteList({ invites, actions }: Props) {
  const { list, refusal, cancelling } = invites;
  if (list === null) return refusal === null ? <p>{INVITES_LOADING}</p> : null;
  if (list.length === 0) return refusal === null ? <p>{NO_INVITES}</p> : null;
  return (
    <ul>
      {list.map((invite) => (
        <li key={invite.code}>
          <strong>{invite.code}</strong>{" "}
          <button
            type="button"
            style={TAP}
            aria-label={`Copy code ${invite.code}`}
            onClick={() => void actions.copyInvite(invite.code)}
          >
            Copy
          </button>
          <button
            type="button"
            style={TAP}
            aria-label={`Cancel invite ${invite.code}`}
            disabled={cancelling !== null}
            onClick={() => void actions.cancelInvite(invite.code)}
          >
            Cancel
          </button>
          <div>{inviteLine(invite)}</div>
        </li>
      ))}
    </ul>
  );
}

export function OpenInvites({ invites, actions }: Props) {
  const { busy, refusal, cancelRefusal } = invites;
  return (
    <section style={{ flex: "1 1 240px", minWidth: 0 }} aria-labelledby="lobby-invites">
      <h2 id="lobby-invites">Open invites</h2>
      {cancelRefusal !== null && <p role="alert">{cancelWords(cancelRefusal)}</p>}
      {refusal !== null && <p role="alert">{LOBBY_REFUSAL[refusal]}</p>}
      <InviteList invites={invites} actions={actions} />
      {refusal !== null && (
        <button type="button" style={TAP} disabled={busy} onClick={() => void actions.refreshInvites()}>
          Try again
        </button>
      )}
    </section>
  );
}
