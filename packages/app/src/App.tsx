// The app's screens: the home panel on the map (home/HomeScreen.tsx, #769) and what each of its entries opens, which
// game against the AI a player gets (#686), the AI's difficulty those games start with (#508), and watch links.
import { Suspense, startTransition, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { onlineRoute, tutorialRoute } from "./appRoutes.tsx";
import { CodexScreen, ReplaysScreen, SettingsScreen, TestModeScreen, VsAiScreen, WatchRoute } from "./lazyScreens.tsx";
import { ContinueScreen } from "./home/ContinueScreen.tsx";
import { FullGameOfferScreen } from "./home/FullGameOfferScreen.tsx";
import { Home, isFullGameEntry } from "./home/HomeScreen.tsx";
import type { Screen } from "./home/HomeScreen.tsx";
import { replayLoader } from "./online/replayHttp.ts";
import type { OnlineSetup } from "./online/OnlineScreen.tsx";
import type { SignIn } from "./online/signIn.ts";
import { realTimers } from "./online/timers.ts";
import type { Timers } from "./online/timers.ts";
import type { PlatformPurchases } from "./platform/purchases.ts";
import type { KeyValueStore } from "./platform/storage.ts";
import { PurchaseDeskContext } from "./purchases/desk.ts";
import { tutorialEdition } from "./tutorial/edition.ts";
import type { OwnedEntitlements } from "./tutorial/edition.ts";
import { TutorialNudge, useTutorialNudge } from "./tutorial/tutorialNudge.tsx";
import { DEFAULT_TIER, useAiTier } from "./vsAi/difficulty.tsx";
import type { SavedAiGame } from "./vsAi/savedGame.ts";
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
  /** The free Era 1 game with no map (L12), played when `freeMapGame` is left out; then the same as `game`. */
  freeGame?: VsAiGame;
  /** The optional 2025-2027 game against the AI (#601); the same as `game` when left out. */
  futureGame?: VsAiGame;
  /** The free Era 1 game on the six-region map: its own button's game, and every AI button's for a free player (#686,
   *  #767); the same as `freeGame` when left out. */
  freeMapGame?: VsAiGame;
  /** Where the AI's difficulty is kept between visits (Platform.storage); left out, it is not kept. */
  store?: KeyValueStore;
  /** Supabase Auth and the session store; left out when this build has no online play set up. */
  online?: OnlineSetup;
  /** The player's owned copies of the Full Game and the platform they are checked against; left out, the player is
   *  free (#647). EntitledApp passes what it has read for the signed-in player (#686). */
  entitlements?: OwnedEntitlements;
  /** The sign-in session the online screen shares; left out, that screen makes its own. */
  signIn?: SignIn;
  /** What the home screen and the side picker say about the check of `entitlements`. */
  notice?: ReactNode;
  /** True until the check of what the player owns has first answered: the home screen shows no "Full Game" tags
   *  yet, so an owner is not shown the free player's. Left out, no check is running. */
  checking?: boolean;
  /** False while what the player owns is not known (still checking, or the check failed or they are signed out): a
   *  saved Full Game is then kept, never cleared as unopenable. Left out, it is known. */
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
  /** True while the games above are still being fetched (#1031): the home screen shows, and anything that needs a
   *  game stays blank until they arrive. Left out, they are all here. */
  gamesPending?: boolean;
};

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
  gamesPending = false,
}: Readonly<AppProps>) {
  // "testPlays" is Test mode's own route (#940), never an entry on the home panel.
  const [screen, setScreen] = useState<"home" | Screen | "testPlays" | "offer">("home");
  // The Full Game entry a free player tapped, whose offer the "offer" route shows (#1103).
  const [offerFor, setOfferFor] = useState<"vsAi" | "vsAiFuture">("vsAi");
  // What Continue game opened: an online game's match id, or a saved game against the AI on its entry's screen.
  const [openMatch, setOpenMatch] = useState<string | null>(null);
  const [resumed, setResumed] = useState<{ saved: SavedAiGame; entry: AiEntry } | null>(null);
  const goHome = (): void => {
    setOpenMatch(null);
    setResumed(null);
    setScreen("home");
  };
  const [watching, setWatching] = useState(watch ?? null);
  // Held here, above the screens, so the panel and every game against the AI share one difficulty (#508).
  const [tier, chooseTier] = useAiTier(store);
  const [nudge, tutorialPlayed] = useTutorialNudge(store);
  const openTutorial = (): void => {
    tutorialPlayed();
    startTransition(() => setScreen("tutorial"));
  };
  const edition = tutorialEdition(entitlements);
  const owns = edition === "full";
  // Kept between renders, so a screen is handed a new game only when what the player gets changes.
  const aiGames = useMemo(
    () => playerGames({ game, mapGame, freeGame, futureGame, freeMapGame }, owns),
    [game, mapGame, freeGame, futureGame, freeMapGame, owns],
  );
  // The purchase controls on any screen below; a signed-out player is taken to the online screen to sign in.
  const desk = useMemo(
    () =>
      purchases
        ? {
            purchases: purchases.purchases,
            note: purchases.note,
            owned: owns,
            openSignIn: () => {
              setWatching(null);
              setScreen("online");
            },
          }
        : null,
    [purchases, owns],
  );
  // The watch link has no sign-in (#811, owner's decision 1): its replay is asked for with the anon key.
  const watchReplay = useMemo(
    () => (online ? replayLoader(online.auth, () => Promise.resolve(null)) : undefined),
    [online],
  );
  // Continue game, and the screens it opens: an online game, or the saved game against the AI on its own entry.
  const continuePage = (): ReactNode => (
    <ContinueScreen
      store={store}
      online={online}
      signIn={signIn}
      games={aiGames}
      clearUnopenable={ownershipKnown && !checking}
      onOpenOnline={(matchId) => {
        setOpenMatch(matchId);
        setScreen("online");
      }}
      onContinueAi={(saved, entry) => {
        setResumed({ saved, entry });
        setScreen(entry);
      }}
      onBack={goHome}
    />
  );
  const aiPage = (entry: AiEntry): ReactNode => {
    const played = aiGames[entry];
    const resume = resumed?.entry === entry ? resumed.saved : undefined;
    return (
      <VsAiScreen
        key={resume ? "continue" : entry}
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
        // A free player's tap on a Full Game entry opens the offer, not the free game (#1103).
        if (!owns && !checking && isFullGameEntry(next)) {
          setOfferFor(next);
          startTransition(() => setScreen("offer"));
        } else if (next === "tutorial") openTutorial();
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
          onOpen={setWatching}
          onBack={() => setScreen("home")}
        />
      );
    }
    // Read only (#1106): it takes no game, so it can neither play a card nor start one.
    if (which === "codex") return <CodexScreen owns={owns} checking={checking} onBack={goHome} />;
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
    if (screen === "testMode" && testMode)
      return (
        <TestModeScreen clock={clock} {...(testPlaysGame ? { onPlayThreePlays: () => setScreen("testPlays") } : {})} />
      );
    if (screen === "testPlays" && testMode && testPlaysGame) {
      // The owner's playtest is against Medium (#940), whatever difficulty the home panel holds.
      return (
        <VsAiScreen
          key={screen}
          clock={clock}
          newSeed={newSeed}
          newAiSeed={newAiSeed}
          game={testPlaysGame}
          tier={DEFAULT_TIER}
          onBack={() => setScreen("testMode")}
          onHome={() => setScreen("testMode")}
          confirmHome
        />
      );
    }
    // The tutorial needs no account or entitlement: a guest plays it (#642), and an owner plays on past Era 1 (#647).
    if (screen === "tutorial") return tutorialRoute({ clock, newSeed, newAiSeed, entitlements, onHome: goHome });
    if (screen === "offer")
      return <FullGameOfferScreen name={FULL_GAME_NAMES[offerFor]} onBack={goHome} notice={notice} />;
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
      {/* A screen off the first path is fetched when opened: a blank frame, no words (#1031). */}
      <Suspense fallback={null}>{gamesPending ? waitingPage : page()}</Suspense>
    </PurchaseDeskContext.Provider>
  );
}

/** The home entries that open a game against the AI. */
type AiEntry = "vsAi" | "vsAiFree" | "vsAiFuture";

/** The games the app is given, any of them possibly left out. */
type GivenGames = Readonly<{
  game?: VsAiGame | undefined;
  mapGame?: VsAiGame | undefined;
  freeGame?: VsAiGame | undefined;
  futureGame?: VsAiGame | undefined;
  freeMapGame?: VsAiGame | undefined;
}>;

/**
 * The game each screen against the AI plays for this player (#686). An owner of the Full Game gets each screen's own
 * game and no offer; the free game's screen is still the Era 1 game. A free player gets that Era 1 game, on the
 * six-region map, on every screen a saved or online game opens (the home menu opens the offer instead, #1103), and each ends with the Full Game offer; on a Full Game screen its side picker's note
 * says which game that screen is for and that this is the free one (#913).
 */
export function playerGames(given: GivenGames, owns: boolean) {
  const games = vsAiGames(given);
  if (owns) return { ...games, vsAiFree: games.vsAiFree && { ...games.vsAiFree, offerFullGame: false } };
  const free = games.vsAiFree;
  return {
    vsAi: inPlaceOf(FULL_GAME_NAMES.vsAi, free),
    vsAiFree: free,
    vsAiFuture: inPlaceOf(FULL_GAME_NAMES.vsAiFuture, free),
  };
}

/** What a free player is told each Full Game screen is for, before its note says what they play instead (#913). */
export const FULL_GAME_NAMES = { vsAi: "The base game, all three eras,", vsAiFuture: "The 1991 to 2027 game" } as const;

/** The free game, played on a Full Game screen: its note first says the screen's own game is the Full Game's. */
function inPlaceOf(name: string, free: VsAiGame | undefined): VsAiGame | undefined {
  if (!free) return free;
  const note = `${name} is part of the Full Game. This is ${free.note.charAt(0).toLowerCase()}${free.note.slice(1)}`;
  return { ...free, note };
}

/**
 * The game each screen has, on the six-region map where the app gives one (#767): its own, or `game` when it has none.
 * The free game's screen ends with the Full Game offer (#668); playerGames decides who plays which.
 */
export function vsAiGames({ game, mapGame, freeGame, futureGame, freeMapGame }: GivenGames) {
  const free = freeMapGame ?? freeGame ?? game;
  return {
    vsAi: mapGame ?? game,
    vsAiFree: free && { ...free, offerFullGame: true },
    vsAiFuture: futureGame ?? game,
  };
}

export { onlineRoute, tutorialRoute } from "./appRoutes.tsx";
