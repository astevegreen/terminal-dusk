// What a round writes down when testers sign in by an emailed code: never the code, and everything else as it was.
import { describe, expect, it } from "vitest";
import { lineWithoutCodes, withoutCodes } from "./codes.ts";

describe("withoutCodes", () => {
  it("hides a code however a tester writes or types it", () => {
    for (const said of ["the code is 482913.", "482 913", "482-913", "4 8 2 9 1 3", '["4", "8", "2", "9", "1", "3"]'])
      expect(withoutCodes(said)).toMatch(/^\D*$/);
    expect(withoutCodes({ tool: "type_text", args: { text: "482913" } })).toEqual({
      tool: "type_text",
      args: { text: "[code]" },
    });
  });

  it("hides digit keys, so a code pressed one key at a time is not logged either", () => {
    expect(withoutCodes({ args: { keys: ["4", "8×2", "Enter", "F5", "a"] } })).toEqual({
      args: { keys: ["#", "#", "Enter", "F5", "a"] },
    });
  });

  it("hides the parts of a code typed over several calls, also in arguments kept as JSON in a string", () => {
    expect(withoutCodes({ name: "type_text", input: { text: "482" } }).input).toEqual({ text: "###" });
    const args = (value: object) => ({ function: { name: "f", arguments: JSON.stringify(value) } });
    expect(withoutCodes(args({ keys: ["4"] }))).toEqual(args({ keys: ["#"] }));
    expect(withoutCodes(args({ text: "913" }))).toEqual(args({ text: "###" }));
    expect(withoutCodes(args({ note: "it is:\n482913" }))).toEqual(args({ note: "it is:\n[code]" }));
  });

  it("leaves an invite code, and a message that is only a number, alone", () => {
    for (const entry of [{ text: "234Z2Z56" }, { type: "text", text: "12" }])
      expect(withoutCodes(entry)).toEqual(entry);
  });

  it("leaves times, addresses, counts and the game's own numbers alone", () => {
    const entry = {
      t: "2026-12-22T10:11:12.123Z",
      at: "2026-12-22T10:11:12.123456Z",
      email: "playtester-0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d@terminal-dusk.test",
      tokens: 482913,
      text: "Turn 3, 1991, score 12, 1234567 and 12345",
      nothing: null,
    };
    expect(withoutCodes(entry)).toEqual(entry);
  });
});

describe("lineWithoutCodes", () => {
  it("drops the code and the pictures from a transcript line", () => {
    const data = "A".repeat(2000);
    const line = JSON.stringify({ content: [{ type: "text", text: "Your code is 482913." }, { source: { data } }] });
    expect(JSON.parse(lineWithoutCodes(line))).toEqual({
      content: [{ type: "text", text: "Your code is [code]." }, { source: { data: "[base64 image, 2000 chars]" } }],
    });
  });

  it("hides a code in a line that is not JSON", () => {
    expect(lineWithoutCodes("half a line 482913")).toBe("half a line [code]");
  });
});
