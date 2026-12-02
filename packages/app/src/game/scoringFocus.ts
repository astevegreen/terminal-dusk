// The region the scoring walk is on (#777), for the map to zoom to: null when no scoring walks. ScoringWalk provides
// it and ZoomableMap reads it, so GameScreen passes nothing between them.
import type { RegionId } from "@terminal-dusk/engine";
import { createContext } from "react";

export const ScoringFocus = createContext<RegionId | null>(null);
