// The state behind the online lobby (docs/architecture.md, Decision 5), built on the lobby client's calls
// (lobby.ts, myGames.ts): the New game choices, the invite code just created, joining by code (with the side
// question when the invite lets the joiner pick), the player's own open invites and the player's games. The screen only draws its snapshot and
// calls its methods. The token is fetched for each call and never kept in the snapshot.
import type { Side } from "@terminal-dusk/engine";
import type { DeadlineRule, MatchDeadline, Platform } from "@terminal-dusk/host";
import { cancelInvite, createGame, joinGame, openInvites, previewInvite } from "./lobby.ts";
import type { Joined, OpenInvite, SideMode } from "./lobby.ts";
import { refuse } from "./lobbyHttp.ts";
import type { LobbyEndpoint, LobbyRefusal, LobbyResult } from "./lobbyHttp.ts";
import { myGames } from "./myGames.ts";
import type { MyGame } from "./myGames.ts";

export type LobbySnapshot = {
  /** The New game choices. */
  sides: SideMode;
  deadline: MatchDeadline;
  /** New game: `code` is the invite code just created. */
  create: { busy: boolean; code: string | null; refusal: LobbyRefusal | null };
  /** Join a game: `askSide` is the previewed code while the player is asked LIO or SAE. */
  join: { busy: boolean; askSide: string | null; joined: Joined | null; refusal: LobbyRefusal | null };
  /**
   * Open invites: `list` is null until read; a failed read keeps the last list, since its codes still work. `cancelling`
   * is the code being cancelled, and `cancelRefusal` why the last cancel did nothing.
   */
  invites: {
    busy: boolean;
    list: OpenInvite[] | null;
    refusal: LobbyRefusal | null;
    cancelling: string | null;
    cancelRefusal: LobbyRefusal | null;
  };
  /** My games: `list` is null until read, and after a failed read. */
  games: { busy: boolean; list: MyGame[] | null; refusal: LobbyRefusal | null };
};

export type LobbyOptions = {
  endpoint: LobbyEndpoint;
  /** The signed-in player's id. */
  playerId: string;
  /** Null when signed out; rejects when the token can't be had for now, which is refused as `network`. */
  accessToken: () => Promise<string | null>;
  /** The platform the game is created on; made in main.tsx. */
  platform: Platform;
  /** Puts text on the clipboard; made in main.tsx. */
  copy: (text: string) => Promise<void> | void;
};

export type LobbySession = {
  getSnapshot(): LobbySnapshot;
  subscribe(listener: () => void): () => void;
  /** Reads My games and the open invites the first time; does nothing afterwards. */
  start(): Promise<void>;
  chooseSides(sides: SideMode): void;
  chooseDays(days: MatchDeadline["days"]): void;
  chooseRule(rule: DeadlineRule): void;
  /** Creates a private game with the current choices. */
  create(): Promise<void>;
  /** Copies the invite code just created; does nothing when there is none. */
  copyCode(): Promise<void>;
  /** Copies the code of an open invite. */
  copyInvite(code: string): Promise<void>;
  /** Cancels an open invite, then reads the open invites again. */
  cancelInvite(code: string): Promise<void>;
  /** Reads the open invites again. */
  refreshInvites(): Promise<void>;
  /** Previews `code`, then joins it or asks for a side. */
  join(code: string): Promise<void>;
  /** Joins the previewed code with `side`; does nothing unless the side question is shown. */
  pickSide(side: Side): Promise<void>;
  /** The code field changed: the side question is dropped. */
  codeChanged(): void;
  /** Reads My games and the open invites again. */
  refresh(): Promise<void>;
};

/** The defaults the New game part starts on. */
export const DEFAULT_SIDES: SideMode = { mode: "random" };
export const DEFAULT_DEADLINE: MatchDeadline = { rule: "graceThenLoss", days: 3 };

/** The refusals for a player with as many online games as they may have. */
const atLimit = (refusal: LobbyRefusal | null): boolean => refusal === "freeGameLimit" || refusal === "onlineGameLimit";

const normalCode = (code: string): string => code.trim().toUpperCase();

export function createLobbySession(options: LobbyOptions): LobbySession {
  const { endpoint, playerId, platform } = options;
  const listeners = new Set<() => void>();
  let started = false;
  // Each My games read is numbered, and each read of the open invites; only the newest one started may change its list.
  let reads = 0;
  let inviteReads = 0;
  let snapshot: LobbySnapshot = {
    sides: DEFAULT_SIDES,
    deadline: DEFAULT_DEADLINE,
    create: { busy: false, code: null, refusal: null },
    join: { busy: false, askSide: null, joined: null, refusal: null },
    invites: { busy: false, list: null, refusal: null, cancelling: null, cancelRefusal: null },
    games: { busy: false, list: null, refusal: null },
  };

  const publish = (change: Partial<LobbySnapshot>): void => {
    snapshot = { ...snapshot, ...change };
    for (const listener of [...listeners]) listener();
  };
  const setJoin = (change: Partial<LobbySnapshot["join"]>): void => publish({ join: { ...snapshot.join, ...change } });
  const setInvites = (change: Partial<LobbySnapshot["invites"]>): void =>
    publish({ invites: { ...snapshot.invites, ...change } });

  /**
   * Runs `call` with the player's token. A token that can't be had for now (the refresh failed for a moment) is
   * refused as `network`, not `notSignedIn`: the player is still signed in, and trying again may work.
   */
  const withToken = async <T>(call: (token: string | null) => Promise<LobbyResult<T>>): Promise<LobbyResult<T>> => {
    let token: string | null;
    try {
      token = await options.accessToken();
    } catch {
      return refuse("network");
    }
    return call(token);
  };

  const readGames = async (): Promise<void> => {
    const id = ++reads;
    publish({ games: { ...snapshot.games, busy: true } });
    const result = await withToken((token) => myGames(endpoint, token, playerId));
    if (id !== reads) return;
    publish({
      games: result.ok
        ? { busy: false, list: result.value, refusal: null }
        : { busy: false, list: null, refusal: result.error.code },
    });
  };

  const readInvites = async (): Promise<void> => {
    const id = ++inviteReads;
    setInvites({ busy: true });
    const result = await withToken((token) => openInvites(endpoint, token));
    if (id !== inviteReads) return;
    setInvites(
      result.ok ? { busy: false, list: result.value, refusal: null } : { busy: false, refusal: result.error.code },
    );
  };

  const readBoth = async (): Promise<void> => {
    await Promise.all([readGames(), readInvites()]);
  };

  /** A read the player asked for: what the last cancel said is old by then. A cancel's own read keeps it. */
  const asked = (read: () => Promise<void>) => (): Promise<void> => {
    setInvites({ cancelRefusal: null });
    return read();
  };

  const copyText = async (text: string): Promise<void> => {
    try {
      await options.copy(text);
    } catch {
      // A refused clipboard leaves the code on screen to copy by hand.
    }
  };

  const finishJoin = async (result: LobbyResult<Joined>): Promise<void> => {
    if (!result.ok) {
      setJoin({ busy: false, askSide: null, refusal: result.error.code });
      // What holds the place may have come from another device: show it, so the player can finish or cancel it.
      if (atLimit(result.error.code)) await readBoth();
      return;
    }
    setJoin({ busy: false, askSide: null, joined: result.value, refusal: null });
    await readGames();
  };

  const choosing = (): boolean => !snapshot.create.busy;

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    async start() {
      if (started) return;
      started = true;
      await readBoth();
    },

    chooseSides(sides) {
      if (choosing()) publish({ sides });
    },
    chooseDays(days) {
      if (choosing()) publish({ deadline: { ...snapshot.deadline, days } });
    },
    chooseRule(rule) {
      if (choosing()) publish({ deadline: { ...snapshot.deadline, rule } });
    },

    async create() {
      if (snapshot.create.busy) return;
      const { sides, deadline } = snapshot;
      publish({ create: { busy: true, code: null, refusal: null } });
      const result = await withToken((token) => createGame(endpoint, token, { sides, deadline, platform }));
      publish({
        create: result.ok
          ? { busy: false, code: result.value, refusal: null }
          : { busy: false, code: null, refusal: result.error.code },
      });
      if (result.ok) await readInvites();
      else if (atLimit(result.error.code)) await readBoth();
    },

    async copyCode() {
      const code = snapshot.create.code;
      if (code !== null) await copyText(code);
    },

    copyInvite: copyText,

    async cancelInvite(code) {
      if (snapshot.invites.cancelling !== null) return;
      setInvites({ cancelling: code, cancelRefusal: null });
      const result = await withToken((token) => cancelInvite(endpoint, token, code));
      const refusal = result.ok ? null : result.error.code;
      if (refusal !== null && refusal !== "inviteStarted" && refusal !== "inviteNotFound") {
        setInvites({ cancelling: null, cancelRefusal: refusal });
        return;
      }
      // Cancelled, joined or gone: the invite is not open any more, so its code leaves the screen even if the reads fail.
      const list = snapshot.invites.list?.filter((one) => one.code !== code) ?? null;
      setInvites({ cancelling: null, cancelRefusal: refusal, list });
      const { create } = snapshot;
      if (create.code === code) publish({ create: { ...create, code: null } });
      // Its place is free (unless a friend joined), so New game and Join a game no longer say they are all taken.
      if (create.refusal === "inviteLimit") publish({ create: { ...create, refusal: null } });
      if (refusal !== "inviteStarted") {
        if (atLimit(create.refusal)) publish({ create: { ...create, refusal: null } });
        if (atLimit(snapshot.join.refusal)) setJoin({ refusal: null });
      }
      await (refusal === "inviteStarted" ? readBoth() : readInvites());
    },

    refreshInvites: asked(readInvites),

    async join(code) {
      if (snapshot.join.busy) return;
      const normal = normalCode(code);
      setJoin({ busy: true, askSide: null, joined: null, refusal: null });
      const preview = await withToken((token) => previewInvite(endpoint, token, normal));
      if (!preview.ok) {
        setJoin({ busy: false, refusal: preview.error.code });
        return;
      }
      if (preview.value.mode === "invitee") {
        setJoin({ busy: false, askSide: normal });
        return;
      }
      await finishJoin(await withToken((token) => joinGame(endpoint, token, normal)));
    },

    async pickSide(side) {
      const code = snapshot.join.askSide;
      if (code === null || snapshot.join.busy) return;
      setJoin({ busy: true, refusal: null });
      await finishJoin(await withToken((token) => joinGame(endpoint, token, code, side)));
    },

    codeChanged() {
      // While a join is in flight the field is disabled; its result decides what shows.
      if (snapshot.join.busy || snapshot.join.askSide === null) return;
      setJoin({ askSide: null });
    },

    refresh: asked(readBoth),
  };
}
