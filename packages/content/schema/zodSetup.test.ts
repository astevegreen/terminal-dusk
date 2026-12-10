// Zod runs jitless wherever a schema is loaded (zodSetup.ts), so the web app's content security policy never sees it
// build a parser from a string. tutorialLines.ts gets the setting through what it imports, not by its own import.
import { describe, expect, it } from "vitest";
import * as z from "zod";

describe("Zod's settings", () => {
  it("are jitless once the tutorial lines' schema is loaded", async () => {
    await import("./tutorialLines.ts");
    expect(z.config().jitless).toBe(true);
  });
});
