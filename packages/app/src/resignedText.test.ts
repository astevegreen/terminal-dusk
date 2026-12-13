import { describe, expect, it } from "vitest";
import { gameOverText, statusReasonText } from "./displayText.ts";

const resigned = { kind: "over", winner: "sae", reason: "resigned" } as const;

describe("the reason a resigned game ended", () => {
  it("tells the player who resigned 'you resigned'", () => {
    expect(statusReasonText(resigned, "lio")).toBe("you resigned");
    expect(gameOverText(resigned, "lio")).toBe("Game over: SAE, you resigned");
  });

  it("tells the winner, a watcher and a replay that the other side resigned", () => {
    expect(statusReasonText(resigned, "sae")).toBe("the other side resigned");
    expect(statusReasonText(resigned, "spectator")).toBe("the other side resigned");
    expect(statusReasonText(resigned)).toBe("the other side resigned");
  });
});
