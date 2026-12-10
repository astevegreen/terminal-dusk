// The AI's difficulty (#508): Easy, Medium or Hard, chosen on the home panel before a game against the AI (#769).
// Medium is the default for a new player, since Hard wins about 3 games in 4 against Medium (#507) and would put new
// players off. The choice is sent to the AI worker as its `tier`, and shown in the game's Details and in its replay.
import { useEffect, useRef, useState } from "react";
import type { KeyValueStore } from "../platform/storage.ts";
import type { AiTier } from "./aiOpponent.ts";

export const AI_TIERS: readonly AiTier[] = ["easy", "medium", "hard"];
export const DEFAULT_TIER: AiTier = "medium";
export const TIER_NAME: Record<AiTier, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };

/** The line that names the AI's difficulty, in the game's Details and in its replay. */
export const difficultyText = (tier: AiTier): string => `AI difficulty: ${TIER_NAME[tier]}`;

const TAP = { minHeight: 44, minWidth: 44 } as const;

/** Three radio buttons, each 44 px tall, one per difficulty; `tier` is the checked one. In a row of three on the
 *  home panel (home.css). */
export function DifficultyPicker({ tier, onTier }: Readonly<{ tier: AiTier; onTier: (tier: AiTier) => void }>) {
  return (
    <fieldset className="difficulty" aria-label="AI difficulty">
      <legend>AI difficulty</legend>
      <div className="difficulty-row">
        {AI_TIERS.map((t) => (
          <label key={t} style={{ ...TAP, display: "inline-flex", alignItems: "center" }}>
            <input type="radio" name="ai-difficulty" value={t} checked={t === tier} onChange={() => onTier(t)} />
            {TIER_NAME[t]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** The storage key the chosen difficulty is kept under (Platform.storage, Decision 7). */
export const TIER_KEY = "vsAi.difficulty";

/** The saved difficulty; Medium when nothing is saved or the saved value is not one of the three. */
export async function loadTier(store: KeyValueStore): Promise<AiTier> {
  const saved = await store.get(TIER_KEY);
  return AI_TIERS.find((t) => t === saved) ?? DEFAULT_TIER;
}

/** Keeps the chosen difficulty for the next visit. */
export function saveTier(store: KeyValueStore, tier: AiTier): Promise<void> {
  return store.set(TIER_KEY, tier);
}

/**
 * The difficulty the app holds for every game against the AI (#769), and how the player changes it: Medium until the
 * saved one is read, unless the player has already picked one by then. A pick is saved when there is a store.
 */
export function useAiTier(store: KeyValueStore | undefined): [AiTier, (tier: AiTier) => void] {
  const [tier, setTier] = useState<AiTier>(DEFAULT_TIER);
  const picked = useRef(false);
  useEffect(() => {
    if (!store) return;
    let live = true;
    void loadTier(store).then((saved) => {
      if (live && !picked.current) setTier(saved);
    });
    return () => {
      live = false;
    };
  }, [store]);
  const choose = (next: AiTier): void => {
    picked.current = true;
    setTier(next);
    if (store) void saveTier(store, next);
  };
  return [tier, choose];
}
