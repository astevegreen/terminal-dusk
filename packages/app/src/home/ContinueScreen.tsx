// Continue game (docs/design/screen-layout.md, "Home menu screens"): reads what there is to continue and draws
// ContinueView. The online games come from the signed-in player's `match` rows (myGames, with each game's deadline
// clock saying whose move it is); the games against the AI from the saves on this device (vsAi/savedGame.ts).
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { myGames } from "../online/myGames.ts";
import type { OnlineSetup } from "../online/OnlineScreen.tsx";
import type { SignIn, SignInSnapshot } from "../online/signIn.ts";
import type { KeyValueStore } from "../platform/storage.ts";
import { byLastPlayed } from "../vsAi/placeOfNewGame.ts";
import { clearAiGame, isFromOtherRules, readAiGames } from "../vsAi/savedGame.ts";
import { savedGameText } from "../vsAi/savedGameText.ts";
import type { KeptAiGame, SavedAiGame } from "../vsAi/savedGame.ts";
import type { VsAiGame } from "../vsAi/VsAiScreen.tsx";
import { ContinueView } from "./ContinueView.tsx";
import type { ContinueOnline } from "./ContinueView.tsx";

/** The screens' games against the AI, by the home entry that opens each (App's playerGames). */
export type PlayerAiGames<K extends string> = Readonly<Record<K, VsAiGame | undefined>>;

/**
 * The entry whose game a save belongs to, or null when the app no longer has that game: such a save is not offered, as
 * a running game is never swapped (#686).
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

/** What the device holds for this player: the games to continue, each on its entry, and how many from other rules. */
type Found<K extends string> = Readonly<{ games: readonly { saved: KeptAiGame; entry: K }[]; otherRules: number }>;
const NOTHING_SAVED = { games: [], otherRules: 0 } as const;

/**
 * The saved games against the AI, read once, last played first; one whose game the app no longer has is cleared. The
 * saves from other rules than this build's are only counted: they stay until `remove` or a new game.
 */
function useSavedGames<K extends string>(
  store: KeyValueStore | undefined,
  games: PlayerAiGames<K>,
): [Found<K>, remove: () => void] {
  const [found, setFound] = useState<Found<K>>(NOTHING_SAVED);
  // Every game a build ships is played under one ruleset.
  const rules = (Object.values(games) as (VsAiGame | undefined)[]).find((game) => game !== undefined)?.ruleset.id;
  useEffect(() => {
    if (!store || !rules) return;
    let live = true;
    void (async () => {
      const saves = await readAiGames(store, rules);
      const kept: { saved: KeptAiGame; entry: K }[] = [];
      for (const saved of saves) {
        if (isFromOtherRules(saved)) continue;
        const entry = entryOfSave(saved, games);
        if (entry === null) await clearAiGame(store, saved.slot);
        else kept.push({ saved, entry });
      }
      kept.sort((a, b) => byLastPlayed(a.saved, b.saved));
      if (live) setFound({ games: kept, otherRules: saves.filter(isFromOtherRules).length });
    })();
    return () => {
      live = false;
    };
  }, [store, games, rules]);
  const removeOld = async (): Promise<void> => {
    if (!store || !rules) return;
    // Read again, so only saves still from other rules go: another tab may have put a new game in their place.
    const old = (await readAiGames(store, rules)).filter(isFromOtherRules);
    await Promise.all(old.map(({ slot }) => clearAiGame(store, slot)));
  };
  const remove = (): void => {
    void removeOld();
    setFound((was) => ({ ...was, otherRules: 0 }));
  };
  return [found, remove];
}

export function ContinueScreen<K extends string>({
  store,
  online,
  signIn,
  games,
  onOpenOnline,
  onContinueAi,
  onBack,
}: Readonly<{
  store?: KeyValueStore | undefined;
  online?: OnlineSetup | undefined;
  signIn?: SignIn | undefined;
  /** The games against the AI by home entry (App's playerGames), memoised by the caller. */
  games: PlayerAiGames<K>;
  onOpenOnline: (matchId: string) => void;
  /** Opens a saved game on the entry whose game it is. */
  onContinueAi: (saved: KeptAiGame, entry: K) => void;
  onBack: () => void;
}>) {
  const onlineGames = useOnlineGames(online, signIn);
  const [found, removeOld] = useSavedGames(store, games);
  const back = useRef<HTMLButtonElement>(null);
  return (
    <ContinueView
      online={onlineGames}
      ai={found.games.map(({ saved }) => ({ slot: saved.slot, text: savedGameText(saved) }))}
      otherRules={found.otherRules}
      onOpenOnline={onOpenOnline}
      onContinueAi={(slot) => {
        const game = found.games.find(({ saved }) => saved.slot === slot);
        if (game) onContinueAi(game.saved, game.entry);
      }}
      onRemoveAi={() => {
        removeOld();
        // Its button goes with it, so the keyboard moves on to Back, not to the page.
        back.current?.focus();
      }}
      backRef={back}
      onBack={onBack}
    />
  );
}
