// end-old-matches.mjs as a person runs it, against a made-up project on this machine: node starts it as it is,
// with no options it only reads, and it never prints the key.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";

const SCRIPT = fileURLToPath(new URL("./end-old-matches.mjs", import.meta.url));
const KEY = "service-key-that-must-not-show";
const TIMEOUT = 60_000;

/** Runs the script with only these Supabase settings, and gives its exit code and all it printed. */
function run(settings, argv = []) {
  // PATH and the like stay; whatever Supabase settings this machine has are left out.
  const others = Object.entries(process.env).filter(
    ([name]) => !/^(SUPABASE_|API_URL$|SERVICE_ROLE_KEY$|SECRET_KEY$)/i.test(name),
  );
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [SCRIPT, ...argv], { env: { ...Object.fromEntries(others), ...settings } });
    let text = "";
    child.stdout.on("data", (chunk) => (text += String(chunk)));
    child.stderr.on("data", (chunk) => (text += String(chunk)));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, text }));
  });
}

describe("end-old-matches.mjs", () => {
  it(
    "counts what the project lists, with reads only, and never prints the key",
    async () => {
      const asked = [];
      const sent = [];
      const project = createServer((request, response) => {
        asked.push(`${request.method}`);
        sent.push([request.headers.apikey, request.headers.authorization]);
        const more = request.url.includes("match_id=gt.");
        response.setHeader("Content-Type", "application/json");
        response.end(JSON.stringify(more ? [] : [{ match_id: "m-1", ruleset: "rules-before" }]));
      });
      await new Promise((resolve) => project.listen(0, "127.0.0.1", resolve));
      const { port } = project.address();
      try {
        const env = { SUPABASE_URL: `http://127.0.0.1:${port}`, SUPABASE_SERVICE_ROLE_KEY: KEY };
        const { code, text } = await run(env);
        expect(text).toContain(`Project: 127.0.0.1:${port}`);
        expect(text).toContain("Active matches: 1. On other rules than this checkout's: 1.");
        expect(text).toContain(`0  ${firstDeckRuleset.id}`);
        expect(text).toContain("Nothing was changed.");
        expect(text).not.toContain(KEY);
        expect(code).toBe(0);
        expect(asked).toEqual(["GET", "GET"]);
        expect(sent[0]).toEqual([KEY, `Bearer ${KEY}`]);

        const newKey = "sb_secret_that_must_not_show";
        const again = await run({ SUPABASE_URL: env.SUPABASE_URL, SUPABASE_SECRET_KEY: newKey });
        expect(again.code).toBe(0);
        expect(again.text).not.toContain(newKey);
        expect(sent[2]).toEqual([newKey, undefined]);
      } finally {
        project.close();
      }
    },
    TIMEOUT,
  );

  it(
    "without the project's address and key says what to set, and does nothing",
    async () => {
      const { code, text } = await run({ SUPABASE_SERVICE_ROLE_KEY: KEY });
      expect(code).toBe(1);
      expect(text).toContain("Set SUPABASE_URL and SUPABASE_SECRET_KEY");
      expect(text).not.toContain(KEY);
    },
    TIMEOUT,
  );
});
