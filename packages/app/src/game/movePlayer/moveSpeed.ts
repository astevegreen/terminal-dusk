// How fast a move plays (#885; docs/design/screen-layout.md, "The move player"): the length of each event's beat at
// each speed, and the player's choice of speed, kept between games in Platform.storage under one key on the sound
// setting's pattern (soundSettings.ts). Decision (architect) on #885.
import type { KeyValueStore } from "../../platform/storage.ts";

export type MoveSpeed = "slow" | "normal" | "fast" | "instant";

/** The speeds, in the order the menu offers them. */
export const MOVE_SPEEDS: readonly MoveSpeed[] = ["slow", "normal", "fast", "instant"];

/** Their names in the menu. */
export const SPEED_NAME: Readonly<Record<MoveSpeed, string>> = {
  slow: "Slow",
  normal: "Normal",
  fast: "Fast",
  instant: "Instant",
};

/**
 * One beat at each speed, in milliseconds. Normal is the owner's (about 0.7 s, #883); Slow and Fast are technical
 * defaults for the owner to tune. At Instant nothing plays: each frame shows at once, as before the move player.
 */
export const BEAT_MS: Readonly<Record<MoveSpeed, number>> = { slow: 1200, normal: 700, fast: 350, instant: 0 };

export const DEFAULT_SPEED: MoveSpeed = "normal";

export const SPEED_KEY = "move.speed";

/** The speeds as saved text, to check a saved value against. */
const SPEED_TEXTS: readonly (string | null)[] = MOVE_SPEEDS;

const isSpeed = (text: string | null): text is MoveSpeed => SPEED_TEXTS.includes(text);

/** The saved speed; the default when nothing is saved or the saved text is not a speed. */
export function parseSpeed(text: string | null): MoveSpeed {
  return isSpeed(text) ? text : DEFAULT_SPEED;
}

/** How long one beat of another side's event lasts at `speed`. */
export function beatMs(speed: MoveSpeed): number {
  return BEAT_MS[speed];
}

/** How long one beat of the viewer's own event lasts: Fast, or faster when `speed` is (#883). */
export function ownBeatMs(speed: MoveSpeed): number {
  return Math.min(BEAT_MS[speed], BEAT_MS.fast);
}

export type SpeedSettings = {
  /** The chosen speed now. */
  get(): MoveSpeed;
  /** Changes the speed and saves it. */
  set(speed: MoveSpeed): void;
  /** Calls `listener` after each change; the returned function stops it. */
  subscribe(listener: () => void): () => void;
  /** Settles once the saved speed has been read. */
  loaded: Promise<void>;
};

export function speedSettings(store: KeyValueStore): SpeedSettings {
  let current = DEFAULT_SPEED;
  // A choice made before the saved speed is read wins over it.
  let chosen = false;
  const listeners = new Set<() => void>();

  const apply = (next: MoveSpeed): void => {
    current = next;
    for (const listener of listeners) listener();
  };

  async function load(): Promise<void> {
    const saved = await store.get(SPEED_KEY);
    if (!chosen) apply(parseSpeed(saved));
  }

  return {
    get: () => current,
    set: (speed) => {
      chosen = true;
      apply(speed);
      void store.set(SPEED_KEY, speed);
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    loaded: load(),
  };
}
