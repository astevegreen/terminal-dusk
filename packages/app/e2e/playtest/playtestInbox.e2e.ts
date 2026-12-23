// A whole session of a tester who signs in by email, through a real runner and game server, with a scripted model and
// mail catcher (#1238): the model types the code in every way the logs could miss, and no file of the session may hold
// it. The real sign-in is e2e-stack/playtestEmail.e2e.ts, which needs the server stack; this runs in CI.
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { serveBuiltApp } from "../builtApp.ts";
import { playApi } from "./runners/apiRunner.ts";

const CODE = "482913";
const ADDRESS = "playtester@terminal-dusk.test";
const CALLS: [string, object][] = [
  ["read_email", {}],
  ["type_text", { text: CODE, note: `the code is:\n${CODE}` }],
  ["type_text", { text: CODE.slice(0, 3) }],
  ["type_text", { text: CODE.slice(3) }],
  ...[...CODE].map((digit): [string, object] => ["press", { keys: [digit] }]),
  ["quit", { reason: `typed ${CODE}` }],
];

/** One server standing in for the model's API and the mail catcher; `heard` keeps what the model was told. */
async function scripted(heard: string[]): Promise<{ url: string; stop: () => Promise<void> }> {
  let turn = 0;
  const reply = (path: string, body: string): object => {
    if (path.startsWith("/api/v1/search")) return { messages: [{ ID: "1" }] };
    if (path.startsWith("/api/v1/message/")) return { Subject: `Your code: ${CODE}`, Text: `Your code is ${CODE}.` };
    heard.push(body);
    const call = CALLS[turn++];
    if (!call) return { choices: [{ message: { content: `{"stuck": ["typing ${CODE}"]}` } }] };
    const [name, args] = call;
    const tool = { id: `c${turn}`, type: "function", function: { name, arguments: JSON.stringify(args) } };
    return { choices: [{ message: { content: null, tool_calls: [tool] }, finish_reason: "tool_calls" }] };
  };
  const server = createServer((request, response) => {
    let body = "";
    request.on("data", (chunk: Buffer) => (body += chunk.toString()));
    request.on("end", () => {
      response.setHeader("content-type", "application/json");
      response.end(JSON.stringify(reply(request.url ?? "", body)));
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const stop = () => new Promise<void>((done) => server.close(() => done()));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, stop };
}

test("a session signed in by email writes the code to no file, however the tester types it", async () => {
  // Skipped on a phone, on purpose: the harness shows testers the 1280x800 desktop screen only (coords.ts VIEWPORT).
  test.skip(!test.info().project.name.startsWith("desktop"), "the playtest harness plays at the desktop size only");
  test.setTimeout(120_000);
  const heard: string[] = [];
  const dir = mkdtempSync(join(tmpdir(), "td-playtest-inbox-"));
  const app = await serveBuiltApp({ playtest: true });
  const model = await scripted(heard);
  const before = { key: process.env["OPENAI_API_KEY"], base: process.env["OPENAI_BASE_URL"] };
  process.env["OPENAI_API_KEY"] = "none";
  process.env["OPENAI_BASE_URL"] = model.url;
  try {
    const email = { address: ADDRESS, mailUrl: model.url };
    const result = await playApi({
      runner: "openai-api",
      dir,
      game: { gameUrl: app.url, kind: "online", online: { stackUrl: model.url, email } },
      model: "scripted",
      system: "",
      opts: { turns: 30, timeoutMin: 2 },
    });
    expect(result).toMatchObject({ ended: "quit", turns: CALLS.length });
    // The tester did read the code; only what is written down lacks it.
    expect(heard[1]).toContain(CODE);
    const files = readdirSync(dir).filter((name) => name.endsWith(".jsonl"));
    expect(files.sort()).toEqual(["actions.jsonl", "transcript.jsonl"]);
    for (const name of files) {
      const text = readFileSync(join(dir, name), "utf8");
      for (const part of [CODE, `"${CODE.slice(0, 3)}`, `"${CODE.slice(3)}`]) expect(text).not.toContain(part);
      expect(text).not.toMatch(/keys\W+\d/);
      expect(text).toContain("[code]");
    }
  } finally {
    for (const [name, value] of [
      ["OPENAI_API_KEY", before.key],
      ["OPENAI_BASE_URL", before.base],
    ] as const) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    await model.stop();
    await app.stop();
    rmSync(dir, { recursive: true, force: true, maxRetries: 2 });
  }
});
