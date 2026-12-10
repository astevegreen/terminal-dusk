// The short names of the two sides, kept apart from displayText.ts so the first page load needs none of that file (#1031).
import type { Side } from "@terminal-dusk/engine";

export const SIDE_NAME: Record<Side, string> = { lio: "LIO", sae: "SAE" };
