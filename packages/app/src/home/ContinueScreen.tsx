// Continue game (docs/design/screen-layout.md, "Home menu screens"): reads what there is to continue and draws
// ContinueView. The online games come from the signed-in player's `match` rows (myGames, with each game's deadline
// clock saying whose move it is); the game against the AI from the save on this device (vsAi/savedGame.ts).
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { myGames } from "../online/myGames.ts";
import type { OnlineSetup } from "../online/OnlineScreen.tsx";
import type { SignIn, SignInSnapshot } from "../online/signIn.ts";
import type { KeyValueStore } from "../platform/storage.ts";
import { OTHER_RULES, clearAiGame, readAiGame } from "../vsAi/savedGame.ts";
import type { SavedAiGame, SavedGameKey } from "../vsAi/savedGame.ts";
import type { VsAiGame } from "../vsAi/VsAiScreen.tsx";
import { ContinueView } from "./ContinueView.tsx";
import type { ContinueAi, ContinueOnline } from "./ContinueView.tsx";

/** How the screen names a saved game against the AI, by the game it is. */
export const SAVED_GAME_NAME: Record<SavedGameKey, string> = {
  mapGame: "The base game",
  freeMapGame: "The free game",
  futureGame: "The 1991 to 2027 game",
};

/** The screens' games against the AI for this player, by the home entry that opens each (App's playerGames). */
export type PlayerAiGames<K extends string> = Readonly<Record<K, VsAiGame | undefined>>;

/**
 * The entry whose game a save belongs to, or null when this player is no longer given that game (what they own
 * changed, or the app no longer has it): such a save is not offered, as a running game is never swapped (#686).
 */
export function entryOfSave<K extends string>(saved: SavedAiGame, games: PlayerAiGames<K>): K | null {
  const entries = Object.entries(games) as [K, VsAiGame | undefined][];
  return entries.find(([, game]) => game?.saveKey === saved.game)?.[0] ?? null;
}

const SIGNED_OUT: ContinueOnline = { kind: "signedOut" };

/** The online part for a sign-in snapshot before the games are read. */
function onlineBefore(snapshot: SignInSnapshot): ContinueOnline {
  if (snapshot.kind === "signedIn") return { kind: "loading" };
  return snapshot.kind === "loading" ? { kind: "loading" } : SIGNED_OUT;
}

const NO_SIGN_IN: SignIn["subscribe"] = () => () => {};
const NO_SNAPSHOT: SignInSnapshot = { kind: "email", busy: false, refusal: null };
// The same object each time, as useSyncExternalStore needs.
const NOT_SIGNED_IN = (): SignInSnapshot => NO_SNAPSHOT;

/** The signed-in player's online games, read once per player. */
function useOnlineGames(online: OnlineSetup | undefined, signIn: SignIn | undefined): ContinueOnline {
  const snapshot = useSyncExternalStore(
    signIn?.subscribe ?? NO_SIGN_IN,
    signIn?.getSnapshot ?? NOT_SIGNED_IN,
    signIn?.getSnapshot ?? NOT_SIGNED_IN,
  );
  const playerId = snapshot.kind === "signedIn" ? snapshot.userId : null;
  const [read, setRead] = useState<{ playerId: string; online: ContinueOnline } | null>(null);
  // start() does nothing once it has begun, as on the online screen.
  useEffect(() => void signIn?.start(), [signIn]);
  useEffect(() => {
    if (!online || !signIn || playerId === null) return;
    let live = true;
    void (async () => {
      const result = await myGames(online.auth, await signIn.accessToken(), playerId);
      if (!live) return;
      setRead({ playerId, online: result.ok ? { kind: "games", list: result.value } : { kind: "failed" } });
    })();
    return () => {
      live = false;
    };
  }, [online, signIn, playerId]);
  if (!online || !signIn) return { kind: "notSetUp" };
  if (playerId !== null && read?.playerId === playerId) return read.online;
  return onlineBefore(snapshot);
}

/** What the device holds for this player: a game to continue on its entry, one from other rules, or nothing. */
type Found<K extends string> = { saved: SavedAiGame; entry: K } | typeof OTHER_RULES | null;

/**
 * The saved game against the AI, read once; one whose game this player is not given is cleared. A save from other rules
 * than this build's is only named: it stays until `remove` or a new game.
 */
function useSavedGame<K extends string>(
  store: KeyValueStore | undefined,
  games: PlayerAiGames<K>,
  clearUnopenable: boolean,
): [Found<K>, remove: () => void] {
  const [found, setFound] = useState<Found<K>>(null);
  useEffect(() => {
    // Every game a build ships is played under one ruleset.
    const rules = (Object.values(games) as (VsAiGame | undefined)[]).find((game) => game !== undefined)?.ruleset;
    if (!store || !rules) return;
    let live = true;
    void (async () => {
      const saved = await readAiGame(store, rules.id);
      if (saved === null) return;
      if (saved === OTHER_RULES) {
        if (live) setFound(OTHER_RULES);
        return;
      }
      const entry = entryOfSave(saved, games);
      if (entry === null) {
        // Cleared only when it is known this player is not given that game: while what they own is unread, or the
        // read failed, a paying player's save must survive.
        if (clearUnopenable) await clearAiGame(store);
        return;
      }
      if (live) setFound({ saved, entry });
    })();
    return () => {
      live = false;
    };
  }, [store, games, clearUnopenable]);
  const remove = (): void => {
    if (store) void clearAiGame(store);
    setFound(null);
  };
  return [found, remove];
}

export function ContinueScreen<K extends string>({
  store,
  online,
  signIn,
  games,
  clearUnopenable = true,
  onOpenOnline,
  onContinueAi,
  onBack,
}: Readonly<{
  store?: KeyValueStore | undefined;
  online?: OnlineSetup | undefined;
  signIn?: SignIn | undefined;
  /** This player's games against the AI by home entry (App's playerGames), memoised by the caller. */
  games: PlayerAiGames<K>;
  /** False while what the player owns is unknown (still checking, or the check failed): a save that `games` has no
   *  entry for is then kept, not cleared. Left out, it is known. */
  clearUnopenable?: boolean;
  onOpenOnline: (matchId: string) => void;
  /** Opens the saved game on the entry whose game it is. */
  onContinueAi: (saved: SavedAiGame, entry: K) => void;
  onBack: () => void;
}>) {
  const onlineGames = useOnlineGames(online, signIn);
  const [found, removeSaved] = useSavedGame(store, games, clearUnopenable);
  const back = useRef<HTMLButtonElement>(null);
  const game = found === OTHER_RULES ? null : found;
  const ai: ContinueAi | null = game
    ? { side: game.saved.human, tier: game.saved.tier, game: SAVED_GAME_NAME[game.saved.game] }
    : null;
  return (
    <ContinueView
      online={onlineGames}
      ai={found === OTHER_RULES ? "otherRules" : ai}
      onOpenOnline={onOpenOnline}
      onContinueAi={() => game && onContinueAi(game.saved, game.entry)}
      onRemoveAi={() => {
        removeSaved();
        // Its button goes with it, so the keyboard moves on to Back, not to the page.
        back.current?.focus();
      }}
      backRef={back}
      onBack={onBack}
    />
  );
}
