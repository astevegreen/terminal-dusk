// The routes App opens that need no state of its own: the tutorial, the online screen and the developer's Test mode.
import { pointsOf } from "./pointsOf.ts";
import { OnlineScreen, TestModeScreen, TutorialScreen, VsAiScreen } from "./lazyScreens.tsx";
import type { OnlineSetup } from "./online/OnlineScreen.tsx";
import type { SignIn } from "./online/signIn.ts";
import type { Timers } from "./online/timers.ts";
import { tutorialEdition } from "./tutorial/edition.ts";
import type { OwnedEntitlements } from "./tutorial/edition.ts";
import { DEFAULT_TIER } from "./vsAi/difficulty.tsx";
import type { VsAiGame } from "./vsAi/VsAiScreen.tsx";

/** The tutorial as the app opens it: the Full Game's edition for an owner on this platform, otherwise the free one. */
export function tutorialRoute({
  clock,
  newSeed,
  newAiSeed,
  entitlements,
  onHome,
}: Readonly<{
  clock: () => number;
  newSeed: () => string;
  newAiSeed: () => number;
  entitlements?: OwnedEntitlements | undefined;
  /** Home on the game over panel (#1084). */
  onHome?: (() => void) | undefined;
}>) {
  return (
    <TutorialScreen
      clock={clock}
      newSeed={newSeed}
      newAiSeed={newAiSeed}
      edition={tutorialEdition(entitlements)}
      onHome={onHome}
    />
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
    openMatch,
  }: Readonly<{
    clock: () => number;
    game?: VsAiGame | undefined;
    online?: OnlineSetup | undefined;
    signIn?: SignIn | undefined;
    timers: Timers;
    /** A game to open at once (Continue game), or null for the lobby. */
    openMatch?: string | null | undefined;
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
      openMatch={openMatch ?? undefined}
    />
  );
}

/** Test mode's own screens: its fixture, and the two real games it opens, never entries on the home panel. */
export type TestScreen = "testMode" | "testPlays" | "testHands";

/**
 * Test mode as the app opens it, and the games its buttons start against the AI: 3 plays a turn (#940), and hands of 6
 * with 3 plays (#1106). Both are against Medium, whatever difficulty the home panel holds, are never saved, and go
 * back to Test mode. The caller opens this only with Test mode on.
 */
export function testModeRoute({
  screen,
  onScreen,
  clock,
  newSeed,
  newAiSeed,
  testPlaysGame,
  testHandsGame,
}: Readonly<{
  screen: TestScreen;
  onScreen: (screen: TestScreen) => void;
  clock: () => number;
  newSeed: () => string;
  newAiSeed: () => number;
  testPlaysGame?: VsAiGame | undefined;
  testHandsGame?: VsAiGame | undefined;
}>) {
  const game = { testMode: undefined, testPlays: testPlaysGame, testHands: testHandsGame }[screen];
  const back = (): void => onScreen("testMode");
  if (!game) {
    return (
      <TestModeScreen
        clock={clock}
        {...(testPlaysGame ? { onPlayThreePlays: () => onScreen("testPlays") } : {})}
        {...(testHandsGame ? { onPlayHandsOfSix: () => onScreen("testHands") } : {})}
      />
    );
  }
  return (
    <VsAiScreen
      key={screen}
      clock={clock}
      newSeed={newSeed}
      newAiSeed={newAiSeed}
      game={game}
      tier={DEFAULT_TIER}
      onBack={back}
      onHome={back}
      confirmHome
    />
  );
}
