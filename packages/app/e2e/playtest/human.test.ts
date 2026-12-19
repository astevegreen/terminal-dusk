// The owner's runner (runners/human.ts): inputs close together are logged as one action, as an AI tester's are.
import { describe, expect, it } from "vitest";
import { batchAction, collapseKeys } from "./runners/human.ts";

describe("human runner", () => {
  it("logs a batch of inputs as one action, a repeated key once with its count", () => {
    expect(collapseKeys(["Tab", "Tab", "Enter", "Tab"])).toEqual(["Tab×2", "Enter", "Tab"]);
    expect(
      batchAction([
        { kind: "key", key: "Tab" },
        { kind: "key", key: "Tab" },
      ]),
    ).toEqual({ tool: "press", args: { keys: ["Tab×2"] } });
    expect(
      batchAction([
        { kind: "click", x: 1, y: 2, button: "left" },
        { kind: "click", x: 5, y: 6, button: "right" },
      ]),
    ).toEqual({ tool: "click", args: { viewportX: 5, viewportY: 6, button: "right", clicks: 2 } });
    expect(
      batchAction([
        { kind: "scroll", deltaY: 100 },
        { kind: "scroll", deltaY: -40 },
      ]),
    ).toEqual({ tool: "scroll", args: { deltaY: 60 } });
    const mixed = batchAction([
      { kind: "click", x: 1, y: 1, button: "left" },
      { kind: "key", key: "Enter" },
    ]);
    expect(mixed).toMatchObject({ tool: "press", args: { keys: ["Enter"], viewportX: 1 } });
  });
});
