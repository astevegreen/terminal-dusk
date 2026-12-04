// The move speed in use, and its choice in the status strip's menu (#885; docs/design/screen-layout.md, "The move
// player"): Slow, Normal, Fast or Instant, kept between games (moveSpeed.ts). A device that asks for less motion gets
// Instant whatever is chosen, and the menu says so; the choice itself is kept. Reduced motion is a browser setting, the
// same on every device, so it is no Platform difference (Decision 7).
import { createContext, memo, useContext, useId, useSyncExternalStore } from "react";
import { MOVE_SPEEDS, SPEED_NAME } from "./moveSpeed.ts";
import type { MoveSpeed, SpeedSettings } from "./moveSpeed.ts";
import "./speedControl.css";

/** The app's move speed setting (appRoot.tsx). A screen drawn without one plays every move at Instant. */
export const MoveSpeedContext = createContext<SpeedSettings | null>(null);

/** The media query for a device that asks for less motion. */
export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

type MediaSource = { matchMedia?: (query: string) => MediaQueryList };

const browser = (): MediaSource | undefined => (typeof window === "undefined" ? undefined : window);

/** Whether `source` (the window) asks for less motion now; false where it cannot tell. */
export const asksLessMotion = (source: MediaSource | undefined): boolean =>
  source?.matchMedia?.(REDUCED_MOTION).matches ?? false;

function watchMotion(source: MediaSource | undefined, onChange: () => void): () => void {
  const list = source?.matchMedia?.(REDUCED_MOTION);
  if (list === undefined) return () => undefined;
  list.addEventListener("change", onChange);
  return () => list.removeEventListener("change", onChange);
}

/** True while the device asks for less motion, kept up to date as the setting changes. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => watchMotion(browser(), onChange),
    () => asksLessMotion(browser()),
    () => false,
  );
}

const noSetting = (): (() => void) => () => undefined;
const instant = (): MoveSpeed => "instant";

/** The speed moves play at: the chosen one, or Instant with no setting or when the device asks for less motion. */
export function useMoveSpeed(): MoveSpeed {
  const settings = useContext(MoveSpeedContext);
  const chosen = useSyncExternalStore(
    settings?.subscribe ?? noSetting,
    settings?.get ?? instant,
    settings?.get ?? instant,
  );
  return useReducedMotion() ? "instant" : chosen;
}

function SpeedChoices({ settings }: Readonly<{ settings: SpeedSettings }>) {
  const chosen = useSyncExternalStore(settings.subscribe, settings.get, settings.get);
  const reduced = useReducedMotion();
  const name = useId();
  return (
    <fieldset className="game-speed">
      <legend>Move speed</legend>
      <div className="game-speed-row">
        {MOVE_SPEEDS.map((speed) => (
          <label key={speed}>
            <input
              type="radio"
              name={name}
              value={speed}
              checked={chosen === speed}
              onChange={() => settings.set(speed)}
            />
            {SPEED_NAME[speed]}
          </label>
        ))}
      </div>
      {reduced && <p className="game-speed-note">Your device asks for less motion, so moves show at once.</p>}
    </fieldset>
  );
}

function SpeedControlInner() {
  const settings = useContext(MoveSpeedContext);
  return settings === null ? null : <SpeedChoices settings={settings} />;
}

/** Wrapped in `memo`, like GamePanels: the test walkers that call function components directly step over its hooks. */
export const SpeedControl = memo(SpeedControlInner);
