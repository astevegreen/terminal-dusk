// The place the tutorial coach's step explains (#781), for the map to bring into view: null when the step is about no
// place. TutorialScreen provides it and ZoomableMap reads it, as it reads ScoringFocus, so no props pass between them.
// `step` names the step, so the map brings the place into view once per step and never fights the player's dragging.
import type { CountryId, RegionId } from "@terminal-dusk/engine";
import { createContext } from "react";

export type CoachFocus = { step: string; place: { region: RegionId } | { country: CountryId } } | null;

export const CoachFocus = createContext<CoachFocus>(null);
