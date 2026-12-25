// For a test outside the content package that needs a card asking each side its own question (#1106, P1): import this
// before anything that reads the deck, and the first deck is the frozen one plus that made-up card
// (content/src/test/twoQuestionsDeck.ts). As frozenDeck.ts beside it, the app's tests swap it in from here.
import { vi } from "vitest";

vi.mock("@terminal-dusk/content/first-deck", () => import("@terminal-dusk/content/test/two-questions-deck"));
