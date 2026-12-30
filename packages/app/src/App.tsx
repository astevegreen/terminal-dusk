// The app's screens: the home panel on the map (home/HomeScreen.tsx, #769) and what each of its entries opens, the AI's
// difficulty its games against the AI start with (#508), and watch links.
import { Suspense, startTransition, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { onlineRoute, testModeRoute, tutorialRoute } from "./appRoutes.tsx";
import type { TestScreen } from "./appRoutes.tsx";
import {
  CodexScreen,
  FileReplayRoute,
  ReplaysScreen,
  SettingsScreen,
  SignInToBuy,
  VsAiScreen,
  WatchRoute,
} from "./lazyScreens.tsx";
import { playerGames } from "./playerGames.ts";
import type { AiEntry } from "./playerGames.ts";
import { ownsGame } from "./entitlements/owned.ts";
import type { OwnedEntitlements } from "./entitlements/owned.ts";
import { ContinueScreen, entryOfSave } from "./home/ContinueScreen.tsx";
import { FullGameOfferScreen } from "./home/FullGameOfferScreen.tsx";
import { Home } from "./home/HomeScreen.tsx";
import type { Screen } from "./home/HomeScreen.tsx";
import { replayLoader } from "./online/replayHttp.ts";
import type { OnlineSetup } from "./online/OnlineScreen.tsx";
import type { SignIn } from "./online/signIn.ts";
import { realTimers } from "./online/timers.ts";
import type { Timers } from "./online/timers.ts";
import type { PlatformFiles } from "./platform/files.ts";
import type { PlatformPurchases } from "./platform/purchases.ts";
import type { KeyValueStore } from "./platform/storage.ts";
import { PurchaseDeskContext } from "./purchases/desk.ts";
import type { SignInReason } from "./purchases/desk.ts";
import type { ReplayRecording } from "./replay/recording.ts";
import { SaveReplayContext } from "./replay/saveContext.ts";
import { TutorialNudge, useTutorialNudge } from "./tutorial/tutorialNudge.tsx";
import { useAiTier } from "./vsAi/difficulty.tsx";
import { FREE_SAVED_GAMES, OWNER_SAVED_GAMES } from "./vsAi/savedGame.ts";
import type { KeptAiGame, SavedAiGame } from "./vsAi/savedGame.ts";
import type { VsAiGame } from "./vsAi/VsAiScreen.tsx";

export type AppProps = {
  clock: () => number;
  /** A fresh game seed. Seeds are made only in appRoot.tsx (hard rule 8) and never shown. */
  newSeed: () => string;
  /** A fresh seed for the AI's noise. */
  newAiSeed: () => number;
  /** The map-less game, whose card names watching and online play use; a screen against the AI with no game of its
   *  own plays it. The developer fixture when left out. Test mode always uses its own fixture. */
  game?: VsAiGame;
  /** "Play against the AI": the game on the six-region map (#767); the same as `game` when left out. */
  mapGame?: VsAiGame;
  /** The short Era 1 game with no map (L12), played when `freeMapGame` is left out; then the same as `game`. */
  freeGame?: VsAiGame;
  /** The optional 2025-2027 game against the AI (#601); the same as `game` when left out. */
  futureGame?: VsAiGame;
  /** The short Era 1 game on the six-region map (#767); the same as `freeGame` when left out. */
  freeMapGame?: VsAiGame;
  /** Where the AI's difficulty is kept between visits (Platform.storage); left out, it is not kept. */
  store?: KeyValueStore;
  /** Saves a file on the device (Platform.files), for an owner's Save replay; left out, no replay can be saved. */
  files?: PlatformFiles;
  /** Supabase Auth and the session store; left out when this build has no online play set up. */
  online?: OnlineSetup;
  /** The player's owned copies of the Full Game and the platform they are checked against; left out, the player owns
   *  nothing. EntitledApp passes what it has read for the signed-in player (#686). */
  entitlements?: OwnedEntitlements;
  /** The sign-in session the online screen shares; left out, that screen makes its own. */
  signIn?: SignIn;
  /** What the home screen and the side picker say about the check of `entitlements`. */
  notice?: ReactNode;
  /** True until the check of what the player owns has first answered: the home menu does not offer the Full Game yet,
   *  so an owner is not offered it. Left out, no check is running. */
  checking?: boolean;
  /** False while what the player owns is not known (still checking, or the check failed or they are signed out), for
   *  the sign-in page before a purchase. Left out, it is known. */
  ownershipKnown?: boolean;
  /** The Platform's purchases (#685); left out, nothing is sold and the offer's buy button is off. */
  purchases?: PlatformPurchases;
  /** The timers an online game polls with; appRoot.tsx passes the real ones, which are also the default. */
  timers?: Timers;
  /** The match id from a watch link (`?watch=<id>`): opens that game as a spectator instead of the home screen. */
  watch?: string;
  /** Whether the developer's Test mode is on the home panel and can be opened: appRoot.tsx turns it on in the dev
   *  server only, so a release build (web, desktop, phone) never has it (#911). Left out, it is off. */
  testMode?: boolean;
  /** The game Test mode's playtest button opens against the Medium AI: the base game at 3 plays a turn (#940). Only
   *  reachable with `testMode` on; left out, Test mode has no such button. */
  testPlaysGame?: VsAiGame;
  /** The same for Test mode's hands-of-6 button: hands of 6, a lead card and 3 plays (#1106). */
  testHandsGame?: VsAiGame;
  /** True while the games above are still being fetched (#1031): the home screen shows, and anything that needs a
   *  game stays blank until they arrive. Left out, they are all here. */
  gamesPending?: boolean;
};

const FOR_BUYING = { reason: { kind: "buy" }, back: "home" } as const;

export function App({
  clock,
  newSeed,
  newAiSeed,
  game,
  mapGame,
  freeGame,
  futureGame,
  freeMapGame,
  store,
  files,
  online,
  entitlements,
  signIn,
  notice,
  checking = false,
  ownershipKnown = true,
  purchases,
  timers = realTimers,
  watch,
  testMode = false,
  testPlaysGame,
  testHandsGame,
  gamesPending = false,
}: Readonly<AppProps>) {
  // "testPlays" and "testHands" are Test mode's own routes (#940, #1106), never entries on the home panel.
  const [screen, setScreen] = useState<"home" | Screen | TestScreen | "signIn">("home");
  // What Continue game opened: an online game's match id, or a saved game against the AI on its entry's screen.
  const [openMatch, setOpenMatch] = useState<string | null>(null);
  // `times` counts the openings, so a game continued from another continued game's screen opens a screen of its own.
  const [resumed, setResumed] = useState<{ saved: KeptAiGame; entry: AiEntry; times: number } | null>(null);
  const continueAi = (saved: KeptAiGame, entry: AiEntry): void => {
    setResumed((was) => ({ saved, entry, times: (was?.times ?? 0) + 1 }));
    setScreen(entry);
  };
  // What a purchase control opened the sign-in page for, and where Back goes from it.
  const [signInFor, setSignInFor] = useState<{ reason: SignInReason; back: "home" | "offer" }>(FOR_BUYING);
  // A gift code typed before signing in: kept in memory only, until it is redeemed or the player goes home.
  const [giftCode, setGiftCode] = useState("");
  const goHome = (): void => {
    setGiftCode("");
    setOpenMatch(null);
    setResumed(null);
    setScreen("home");
  };
  const [watching, setWatching] = useState(watch ?? null);
  // The replay opened from a file on the Replays screen, which Close goes back to.
  const [fromFile, setFromFile] = useState<ReplayRecording | null>(null);
  // Held here, above the screens, so the panel and every game against the AI share one difficulty (#508).
  const [tier, chooseTier] = useAiTier(store);
  const [nudge, tutorialPlayed] = useTutorialNudge(store);
  const openTutorial = (): void => {
    tutorialPlayed();
    startTransition(() => setScreen("tutorial"));
  };
  const owns = ownsGame(entitlements);
  // Saving a replay to a file is part of the Full Game; opening one is free (docs/architecture.md).
  const saver = useMemo(() => (owns && files ? { files, clock } : null), [owns, files, clock]);
  // Kept between renders, so a screen is handed a new game only when the app's games change.
  const aiGames = useMemo(
    () => playerGames({ game, mapGame, freeGame, futureGame, freeMapGame }),
    [game, mapGame, freeGame, futureGame, freeMapGame],
  );
  // The side picker's way to a saved game.
  const continuing = useMemo(
    () => ({
      canOpen: (saved: SavedAiGame) => entryOfSave(saved, aiGames) !== null,
      open: (saved: KeptAiGame) => {
        const entry = entryOfSave(saved, aiGames);
        if (entry !== null) continueAi(saved, entry);
      },
    }),
    [aiGames],
  );
  // The purchase controls on any screen below; a signed-out player is taken to a sign-in page that
  // says what for, and goes on with it (purchases/SignInToBuy.tsx).
  const desk = useMemo(
    () =>
      purchases
        ? {
            purchases: purchases.purchases,
            note: purchases.note,
            owned: owns,
            openSignIn: (reason: SignInReason) => {
              setWatching(null);
              if (reason.kind === "redeem") setGiftCode(reason.code);
              setSignInFor({ reason, back: screen === "offer" ? "offer" : "home" });
              setScreen("signIn");
            },
            giftCode,
            keepGiftCode: setGiftCode,
          }
        : null,
    [purchases, owns, screen, giftCode],
  );
  // The watch link has no sign-in (#811, owner's decision 1): its replay is asked for with the anon key.
  const watchReplay = useMemo(
    () => (online ? replayLoader(online.auth, () => Promise.resolve(null)) : undefined),
    [online],
  );
  // Continue game, and the screens it opens: an online game, or a saved game against the AI on its own entry.
  const continuePage = (): ReactNode => (
    <ContinueScreen
      store={store}
      online={online}
      signIn={signIn}
      games={aiGames}
      onOpenOnline={(matchId) => {
        setOpenMatch(matchId);
        setScreen("online");
      }}
      onContinueAi={continueAi}
      onBack={goHome}
    />
  );
  const aiPage = (entry: AiEntry): ReactNode => {
    const played = aiGames[entry];
    const resume = resumed?.entry === entry ? resumed.saved : undefined;
    return (
      <VsAiScreen
        key={resume ? `continue ${resumed?.times}` : entry}
        clock={clock}
        newSeed={newSeed}
        newAiSeed={newAiSeed}
        {...(played ? { game: played } : {})}
        tier={tier}
        notice={
          <>
            {notice}
            {nudge && <TutorialNudge onPlay={openTutorial} />}
          </>
        }
        {...(store ? { store } : {})}
        {...(resume ? { resume } : {})}
        continuing={continuing}
        // Saved games past a free player's one stay after a refund; only new ones are limited.
        keeps={owns ? OWNER_SAVED_GAMES : FREE_SAVED_GAMES}
        onBack={goHome}
        onHome={goHome}
      />
    );
  };
  const home = (
    <Home
      // A transition, so the home menu, and the keyboard on its entry, stay until a screen fetched on first open
      // (#1031) is ready, never a blank frame with focus on the page (#1041).
      onPick={(next) => {
        if (next === "tutorial") openTutorial();
        else startTransition(() => setScreen(next));
      }}
      notice={notice}
      tier={tier}
      onTier={chooseTier}
      testMode={testMode}
      owns={owns}
      checking={checking}
    />
  );
  // A watch link waits on a blank page for the games (#1031). A screen picked on the home menu waits on the home menu,
  // so the keyboard stays on the entry pressed and never falls to the page (#1041).
  const waitingPage = watching === null ? home : null;
  // The home menu's own screens, each with Back to it.
  const menuPage = (which: "replays" | "codex" | "settings"): ReactNode => {
    // The home menu's Replays (docs/design/screen-layout.md): a game picked there opens as its watch link would, and
    // Back from the viewer comes back to the list.
    if (which === "replays") {
      return (
        <ReplaysScreen
          online={online}
          signIn={signIn}
          clock={clock}
          // Kept for a copy on any platform, as the server does (kept_replays), not only this one's.
          owns={(entitlements?.owned.length ?? 0) > 0}
          checking={checking}
          onOpen={setWatching}
          onOpenFile={setFromFile}
          onBack={() => setScreen("home")}
        />
      );
    }
    // Read only (#1106): it takes no game, so it can neither play a card nor start one.
    if (which === "codex") return <CodexScreen onBack={goHome} />;
    return (
      <SettingsScreen
        tier={tier}
        onTier={chooseTier}
        online={online}
        signIn={signIn}
        onBack={() => setScreen("home")}
      />
    );
  };
  const page = (): ReactNode => {
    if (fromFile !== null) {
      return <FileReplayRoute game={game} clock={clock} recording={fromFile} onClose={() => setFromFile(null)} />;
    }
    if (watching !== null && online) {
      return (
        <WatchRoute
          key={watching}
          game={game}
          clock={clock}
          timers={timers}
          auth={online.auth}
          matchId={watching}
          loadReplay={watchReplay}
          connection={online.connection}
          onBack={() => setWatching(null)}
        />
      );
    }
    if (testMode && (screen === "testMode" || screen === "testPlays" || screen === "testHands")) {
      return testModeRoute({ screen, onScreen: setScreen, clock, newSeed, newAiSeed, testPlaysGame, testHandsGame });
    }
    // The tutorial needs no account or entitlement: a guest plays it (#642).
    if (screen === "tutorial") return tutorialRoute({ clock, newSeed, newAiSeed, onHome: goHome });
    if (screen === "offer") return <FullGameOfferScreen onBack={goHome} notice={notice} />;
    if (screen === "signIn" && signIn) {
      return (
        <SignInToBuy
          reason={signInFor.reason}
          signIn={signIn}
          known={ownershipKnown}
          notice={notice}
          onBack={signInFor.back === "offer" ? () => setScreen("offer") : goHome}
          onHome={goHome}
        />
      );
    }
    if (screen === "continue") return continuePage();
    if (screen === "vsAi" || screen === "vsAiFree" || screen === "vsAiFuture") return aiPage(screen);
    if (screen === "replays" || screen === "codex" || screen === "settings") return menuPage(screen);
    if (screen === "online") {
      return onlineRoute({ clock, game, online, signIn, timers, openMatch }, goHome, () => {
        setOpenMatch(null);
        setScreen("vsAi");
      });
    }
    return home;
  };
  return (
    <PurchaseDeskContext.Provider value={desk}>
      <SaveReplayContext.Provider value={saver}>
        {/* A screen off the first path is fetched when opened: a blank frame, no words (#1031). */}
        <Suspense fallback={null}>{gamesPending ? waitingPage : page()}</Suspense>
      </SaveReplayContext.Provider>
    </PurchaseDeskContext.Provider>
  );
}

export { playerGames } from "./playerGames.ts";
export { onlineRoute } from "./appRoutes.tsx";
