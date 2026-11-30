// The home screen: the game's name, a button to play against the AI on the six-region map (A14, #439; #767) first,
// the 2025-2027 game and the free game, the tutorial (#642), a button to play online, a button into developer test
// mode and the sound controls (#646). The AI games, the tutorial and test mode need no account; only Play online asks
// to sign in.
import { ERA_1_FREE_BUTTON } from "@terminal-dusk/host/first-deck";
import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { HomeSound } from "./audio/soundControls.tsx";
import { OnlineScreen } from "./online/OnlineScreen.tsx";
import { WatchScreen } from "./online/watch/WatchScreen.tsx";
import { cardAffiliation as fixtureAffiliation, cardName, cardQuestion } from "./testMode/fixture.ts";
import type { OnlineSetup } from "./online/OnlineScreen.tsx";
import { pointsOf } from "./displayText.ts";
import type { SignIn } from "./online/signIn.ts";
import { realTimers } from "./online/timers.ts";
import type { Timers } from "./online/timers.ts";
import type { PlatformPurchases } from "./platform/purchases.ts";
import type { KeyValueStore } from "./platform/storage.ts";
import { PurchaseDeskContext } from "./purchases/desk.ts";
import { TestModeScreen } from "./testMode/TestModeScreen.tsx";
import { tutorialEdition } from "./tutorial/edition.ts";
import type { OwnedEntitlements } from "./tutorial/edition.ts";
import { TutorialScreen } from "./tutorial/TutorialScreen.tsx";
import { VsAiScreen } from "./vsAi/VsAiScreen.tsx";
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
  /** The Platform's purchases (#685); left out, nothing is sold and the offer's buy button is off. */
  purchases?: PlatformPurchases;
  /** The timers an online game polls with; appRoot.tsx passes the real ones, which are also the default. */
  timers?: Timers;
  /** The match id from a watch link (`?watch=<id>`): opens that game as a spectator instead of the home screen. */
  watch?: string;
};

const TAP = { minHeight: 44, minWidth: 44 } as const;

type Screen = "vsAi" | "vsAiFree" | "vsAiFuture" | "tutorial" | "online" | "testMode";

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
  purchases,
  timers = realTimers,
  watch,
}: Readonly<AppProps>) {
  const [screen, setScreen] = useState<"home" | Screen>("home");
  const [watching, setWatching] = useState(watch ?? null);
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
  const page = (): ReactNode => {
    if (watching !== null && online) {
      const play = {
        clock,
        timers,
        label: game?.cardName ?? cardName,
        question: game?.cardQuestion ?? cardQuestion,
        rules: game?.cardRules,
        points: game ? pointsOf(game.ruleset) : undefined,
        affiliation: game?.cardAffiliation ?? fixtureAffiliation,
      };
      return (
        <WatchScreen
          key={watching}
          auth={online.auth}
          matchId={watching}
          play={play}
          onBack={() => setWatching(null)}
        />
      );
    }
    if (screen === "testMode") return <TestModeScreen clock={clock} />;
    // The tutorial needs no account or entitlement: a guest plays it (#642), and an owner plays on past Era 1 (#647).
    if (screen === "tutorial") return tutorialRoute({ clock, newSeed, newAiSeed, entitlements });
    if (screen === "vsAi" || screen === "vsAiFree" || screen === "vsAiFuture") {
      const played = aiGames[screen];
      return (
        <VsAiScreen
          key={screen}
          clock={clock}
          newSeed={newSeed}
          newAiSeed={newAiSeed}
          {...(played ? { game: played } : {})}
          {...(store ? { store } : {})}
          notice={notice}
        />
      );
    }
    if (screen === "online") {
      return onlineRoute(
        { clock, game, online, signIn, timers },
        () => setScreen("home"),
        () => setScreen("vsAi"),
      );
    }
    return <Home onPick={setScreen} notice={notice} />;
  };
  return <PurchaseDeskContext.Provider value={desk}>{page()}</PurchaseDeskContext.Provider>;
}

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
 * six-region map, on every screen, and each ends with the Full Game offer.
 */
export function playerGames(given: GivenGames, owns: boolean) {
  const games = vsAiGames(given);
  if (owns) return { ...games, vsAiFree: games.vsAiFree && { ...games.vsAiFree, offerFullGame: false } };
  const free = games.vsAiFree;
  return { vsAi: free, vsAiFree: free, vsAiFuture: free };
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

/** The tutorial as the app opens it: the Full Game's edition for an owner on this platform, otherwise the free one. */
export function tutorialRoute({
  clock,
  newSeed,
  newAiSeed,
  entitlements,
}: Readonly<{
  clock: () => number;
  newSeed: () => string;
  newAiSeed: () => number;
  entitlements?: OwnedEntitlements | undefined;
}>) {
  return (
    <TutorialScreen clock={clock} newSeed={newSeed} newAiSeed={newAiSeed} edition={tutorialEdition(entitlements)} />
  );
}

/** The online screen as the app opens it: with the game's card names, questions and rules text and the app's timers. */
export function onlineRoute(
  {
    clock,
    game,
    online,
    signIn,
    timers,
  }: Readonly<{
    clock: () => number;
    game?: VsAiGame | undefined;
    online?: OnlineSetup | undefined;
    signIn?: SignIn | undefined;
    timers: Timers;
  }>,
  onBack: () => void,
  onPlayAi?: () => void,
) {
  return (
    <OnlineScreen
      onPlayAi={onPlayAi}
      online={online}
      signIn={signIn}
      clock={clock}
      timers={timers}
      label={game?.cardName}
      question={game?.cardQuestion}
      rules={game?.cardRules}
      points={game ? pointsOf(game.ruleset) : undefined}
      affiliation={game?.cardAffiliation}
      onBack={onBack}
    />
  );
}

/** The home screen's buttons; `onPick` opens the chosen screen. */
export function Home({ onPick, notice }: Readonly<{ onPick: (screen: Screen) => void; notice?: ReactNode }>) {
  return (
    <main>
      <h1>Terminal Dusk</h1>
      {notice}
      <button type="button" style={TAP} onClick={() => onPick("vsAi")}>
        Play against the AI
      </button>
      <button type="button" style={TAP} onClick={() => onPick("vsAiFuture")}>
        Play the 2025-2027 game
      </button>
      <button type="button" style={TAP} onClick={() => onPick("vsAiFree")}>
        {ERA_1_FREE_BUTTON}
      </button>
      <button type="button" style={TAP} onClick={() => onPick("tutorial")}>
        Tutorial
      </button>
      <button type="button" style={TAP} onClick={() => onPick("online")}>
        Play online
      </button>
      <button type="button" style={TAP} onClick={() => onPick("testMode")}>
        Test mode
      </button>
      <HomeSound />
    </main>
  );
}
