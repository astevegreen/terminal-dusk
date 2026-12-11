// Mounts the app into the #root element of the page. The clock and the seeds are made here and passed down, so
// nothing below needs the browser's clock or random numbers. The caller says which sound files there are and how
// online play is set up: main.tsx from the build, the browser tests' owner page with no sounds and a stand-in server.
import { StrictMode, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { preloadScreens } from "./lazyScreen.tsx";
import { SoundSettingsContext } from "./audio/soundControls.tsx";
import { soundSettings } from "./audio/soundSettings.ts";
import { AudioPlayerContext } from "./audio/useEventSounds.tsx";
import { EntitledApp } from "./entitlements/EntitledApp.tsx";
import { speedSettings } from "./game/movePlayer/moveSpeed.ts";
import { MoveSpeedContext } from "./game/movePlayer/SpeedControl.tsx";
import type { OnlineSetup } from "./online/OnlineScreen.tsx";
import { realTimers } from "./online/timers.ts";
import { matchIdFromSearch } from "./online/watch/watchLink.ts";
import { unlockOnGesture, webAudio } from "./platform/audio.ts";
import type { SoundFiles } from "./platform/audio.ts";
import { webStore } from "./platform/storage.ts";

type AppGames = typeof import("./appGames.ts").appGames;

const randomWords = (count: number): Uint32Array => crypto.getRandomValues(new Uint32Array(count));
const newSeed = (): string => Array.from(randomWords(4), (n) => n.toString(16).padStart(8, "0")).join("");
const newAiSeed = (): number => randomWords(1)[0] ?? 0;

/**
 * The app, with the games it ships once their file has arrived (#1031): the cards and the rules are not needed to paint
 * the home screen, so they are fetched beside it. Until then App shows only the home screen.
 */
function Games({
  loading,
  children,
}: Readonly<{ loading: Promise<AppGames>; children: (games: AppGames | null) => ReactNode }>) {
  const [games, setGames] = useState<AppGames | null>(null);
  useEffect(() => {
    let live = true;
    void loading.then((loaded) => {
      if (live) setGames(loaded);
    });
    return () => {
      live = false;
    };
  }, [loading]);
  return children(games);
}

/** Starts the app. Without `online`, this build has no online play and no account, so the player is free. */
export function mountApp(sounds: SoundFiles, online: OnlineSetup | undefined): void {
  // Sound, the same on every platform: the manifest's files, unlocked by the player's first tap or key press, as loud
  // as the player's saved setting says (#646).
  const audio = webAudio(sounds, () => new AudioContext());
  unlockOnGesture(window, audio);
  const sound = soundSettings(webStore(localStorage), audio);
  // How fast a move plays (#885), kept between games like the sound.
  const speed = speedSettings(webStore(localStorage));
  const watchId = matchIdFromSearch(location.search);
  const loading = import("./appGames.ts").then((m) => m.appGames);
  // The other screens are fetched now too, in the background: the first page does not wait for them, but a player who
  // loses the connection once it is up (a phone on a train) can still open the tutorial and play against the AI.
  // A fetch that fails is tried again when the screen is opened (lazyScreen.tsx), so nothing is said here.
  preloadScreens().catch(() => {});
  const root = document.getElementById("root");
  if (!root) throw new Error("the page has no #root element");
  createRoot(root).render(
    <StrictMode>
      <AudioPlayerContext.Provider value={audio}>
        <SoundSettingsContext.Provider value={sound}>
          <MoveSpeedContext.Provider value={speed}>
            <Games loading={loading}>
              {(games) => (
                <EntitledApp
                  clock={() => Date.now()}
                  newSeed={newSeed}
                  newAiSeed={newAiSeed}
                  {...games}
                  gamesPending={games === null}
                  store={webStore(localStorage)}
                  timers={realTimers}
                  {...(watchId === null ? {} : { watch: watchId })}
                  // Test mode, the developer's fixture, only on the dev server: every `vite build` is a release (#911).
                  testMode={import.meta.env.DEV}
                  {...(online ? { online } : {})}
                />
              )}
            </Games>
          </MoveSpeedContext.Provider>
        </SoundSettingsContext.Provider>
      </AudioPlayerContext.Provider>
    </StrictMode>,
  );
}
