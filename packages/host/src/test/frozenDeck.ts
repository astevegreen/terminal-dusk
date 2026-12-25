// For a test outside the host that plays one known game (#1106): import this before anything that reads the deck, and
// the first deck is the frozen one (content/src/test/frozenDeck.ts), so a card change does not move the game. The app's
// tests may not import the content package themselves (the boundary check), so the swap is made here.
import { vi } from "vitest";

vi.mock("@terminal-dusk/content/first-deck", () => import("@terminal-dusk/content/test/frozen-deck"));
