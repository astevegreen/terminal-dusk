// What App gives the replay viewer to save replays with. It is apart from saveReplay.tsx so the first page load, which
// makes it, doesn't fetch the file format (#1031).
import { createContext } from "react";
import type { PlatformFiles } from "../platform/files.ts";

export type ReplaySaver = { files: PlatformFiles; clock: () => number };

/** What an owner's device saves replays with; null when the player can't save one. */
export const SaveReplayContext = createContext<ReplaySaver | null>(null);
