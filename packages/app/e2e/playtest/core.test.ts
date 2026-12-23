// The playtest harness's game-agnostic parts: the MCP server's protocol, click scaling, key plans, the page's network
// allow-list, the game server's settings, the personas and the round's command line.
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { jobName, parseArgs, parseModel } from "./args.ts";
import { VIEWPORT, modelViewport, scaleClick } from "./coords.ts";
import { GIFT_CODE, TEST_CARD } from "../buyer/shop.ts";
import { GAMES, ONLINE_ROLES } from "./games.ts";
import { pressPlan } from "./keys.ts";
import { allowedRequest } from "./network.ts";
import { DEBRIEF_PROMPT, PERSONAS, PLAY_PROMPT, playPrompt, systemPrompt } from "./personas.ts";
import { handleMessage, TOOL_FAILED } from "./protocol.ts";
import type { Response, Server } from "./protocol.ts";
import { gameServerVars, parseDebrief } from "./session.ts";

const result = (r: Response | null): Record<string, unknown> => (r && "result" in r ? (r.result as never) : {});
const errorCode = (r: Response | null): number | null => (r && "error" in r ? r.error.code : null);

describe("handleMessage", () => {
  const server: Server = {
    name: "game",
    version: "1",
    tools: [
      {
        name: "look",
        description: "Look.",
        inputSchema: { type: "object" },
        run: () => Promise.resolve({ content: [{ type: "text", text: "a screen" }] }),
      },
      {
        name: "boom",
        description: "Throws.",
        inputSchema: { type: "object" },
        run: () => Promise.reject(new Error("kaput")),
      },
    ],
  };

  it("answers initialize, tools/list and tools/call, and never lists a tool's code", async () => {
    const init = await handleMessage(
      { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "x" } },
      server,
    );
    expect(result(init)).toMatchObject({
      protocolVersion: "x",
      capabilities: { tools: {} },
      serverInfo: { name: "game" },
    });
    const list = result(await handleMessage({ jsonrpc: "2.0", id: 2, method: "tools/list" }, server));
    const tools = list["tools"] as { name: string }[];
    expect(tools.map((t) => t.name)).toEqual(["look", "boom"]);
    expect(tools[0]).not.toHaveProperty("run");
    const call = await handleMessage({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "look" } }, server);
    expect(result(call)).toEqual({ content: [{ type: "text", text: "a screen" }] });
  });

  it("turns a throwing tool into a plain tool error that tells the tester nothing of the harness", async () => {
    const stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    const boom = await handleMessage({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "boom" } }, server);
    expect(result(boom)).toEqual({ isError: true, content: [{ type: "text", text: TOOL_FAILED }] });
    expect(JSON.stringify(result(boom))).not.toContain("kaput");
    expect(stderr).toHaveBeenCalledWith(expect.stringContaining("kaput"));
    stderr.mockRestore();
  });

  it("turns unknown tool names into protocol errors", async () => {
    const unknownTool = await handleMessage(
      { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "nope" } },
      server,
    );
    expect(errorCode(unknownTool)).toBe(-32602);
    expect(errorCode(await handleMessage({ jsonrpc: "2.0", id: 6, method: "resources/list" }, server))).toBe(-32601);
    expect(errorCode(await handleMessage({ id: 7, method: "ping" }, server))).toBe(-32600);
  });

  it("ignores notifications", async () => {
    expect(await handleMessage({ jsonrpc: "2.0", method: "notifications/initialized" }, server)).toBeNull();
  });
});

describe("modelViewport and scaleClick", () => {
  it("shows the tester the desktop screen at full size by default, and keeps its shape when smaller", () => {
    expect(VIEWPORT).toEqual({ width: 1280, height: 800 });
    expect(modelViewport(undefined)).toEqual(VIEWPORT);
    expect(modelViewport("960")).toEqual({ width: 960, height: 600 });
    for (const w of ["1280", "2000", "0", "-5", "wide"]) expect(modelViewport(w)).toEqual(VIEWPORT);
  });

  it("maps a click back to the game screen, unchanged at full size, kept on the screen", () => {
    const small = { width: 640, height: 400 };
    expect(scaleClick(100, 200, VIEWPORT, VIEWPORT)).toEqual({ x: 100, y: 200 });
    expect(scaleClick(320, 200, small, VIEWPORT)).toEqual({ x: 640, y: 400 });
    expect(scaleClick(640, 400, small, VIEWPORT)).toEqual({ x: 1279, y: 799 });
    expect(scaleClick(-10, 9999, small, VIEWPORT)).toEqual({ x: 0, y: 799 });
  });
});

describe("pressPlan", () => {
  it("holds two ordinary keys together, and leaves single keys and modifier combinations as one press", () => {
    expect(pressPlan("ArrowUp+ArrowRight")).toEqual({ held: ["ArrowUp", "ArrowRight"] });
    expect(pressPlan("Shift+ArrowUp+ArrowLeft")).toEqual({ held: ["Shift", "ArrowUp", "ArrowLeft"] });
    for (const k of ["Tab", "9", "Shift+Tab", "Control+Shift+k", "+", "Shift++"])
      expect(pressPlan(k)).toEqual({ key: k });
  });
});

describe("allowedRequest", () => {
  const origin = "http://localhost:4173";

  it("lets the page load from the app's own server, data: and blob:, and nothing else", () => {
    expect(allowedRequest("http://localhost:4173/assets/index.js", [origin])).toBe(true);
    expect(allowedRequest("data:image/png;base64,AAAA", [origin])).toBe(true);
    expect(allowedRequest("blob:http://localhost:4173/1234", [origin])).toBe(true);
    for (const url of [
      "http://localhost:5173/assets/index.js",
      "https://localhost:4173/",
      "https://example.supabase.co/rest/v1/matches",
      "https://fonts.googleapis.com/css",
      "ws://localhost:4173/",
      "not a url",
    ])
      expect(allowedRequest(url, [origin])).toBe(false);
  });

  it("online, also lets it reach the stack it plays on, and no other server or port", () => {
    const from = [`${origin}/`, "http://127.0.0.1:44321"];
    expect(allowedRequest("http://127.0.0.1:44321/functions/v1/invite", from)).toBe(true);
    expect(allowedRequest(`${origin}/assets/index.js`, from)).toBe(true);
    // The stack's own mail catcher and database are not the player's to reach.
    for (const url of ["http://127.0.0.1:44324/api/v1/messages", "http://127.0.0.1:44322/", "https://example.com/"])
      expect(allowedRequest(url, from)).toBe(false);
  });
});

describe("game server settings and the debrief", () => {
  it("passes the seed, the AI's difficulty, the plant and the stall limit only when set", () => {
    const env = gameServerVars({
      gameUrl: "u",
      outDir: "o",
      kind: "purchase",
      seed: 7,
      tier: "easy",
      plant: "hide-turn",
      stallLimit: 25,
    });
    expect(env).toMatchObject({
      PLAYTEST_GAME_URL: "u",
      PLAYTEST_OUT_DIR: "o",
      PLAYTEST_GAME: "purchase",
      PLAYTEST_SEED: "7",
      PLAYTEST_AI: "easy",
      PLAYTEST_PLANT: "hide-turn",
      PLAYTEST_STALL_LIMIT: "25",
    });
    expect(Object.keys(gameServerVars({ gameUrl: "u", outDir: "o", stallLimit: 0 })).sort()).toEqual([
      "PLAYTEST_GAME_URL",
      "PLAYTEST_OUT_DIR",
    ]);
    const online = { stackUrl: "http://127.0.0.1:44321", sessionFile: "s.json" };
    expect(gameServerVars({ gameUrl: "u", outDir: "o", kind: "online", online })).toEqual({
      PLAYTEST_GAME_URL: "u",
      PLAYTEST_OUT_DIR: "o",
      PLAYTEST_GAME: "online",
      PLAYTEST_STACK_URL: online.stackUrl,
      PLAYTEST_SESSION_FILE: "s.json",
    });
    const email = { address: "a@terminal-dusk.test", mailUrl: "http://127.0.0.1:44324" };
    const byEmail = gameServerVars({ gameUrl: "u", outDir: "o", online: { stackUrl: online.stackUrl, email } });
    expect(byEmail).toMatchObject({ PLAYTEST_EMAIL: email.address, PLAYTEST_MAIL_URL: email.mailUrl });
    expect(byEmail).not.toHaveProperty("PLAYTEST_SESSION_FILE");
    expect(gameServerVars({ gameUrl: "u", outDir: "o", closed: true })["PLAYTEST_CLOSED"]).toBe("1");
  });

  it("reads the JSON object out of an answer, or gives null", () => {
    expect(parseDebrief('Sure! {"rating": 7, "keep_playing": "yes"} Thanks')).toEqual({
      rating: 7,
      keep_playing: "yes",
    });
    expect(parseDebrief("no json here")).toBeNull();
    expect(parseDebrief("{broken")).toBeNull();
    expect(parseDebrief(null)).toBeNull();
  });
});

describe("personas", () => {
  // Words that would tell the tester what the game is before the screen does.
  const GAME_WORDS = [
    "terminal dusk",
    "escalation",
    "influence",
    "crisis",
    "lio",
    "sae",
    "era",
    "thaw",
    "cold war",
    "superpower",
    "1991",
    "2025",
    "battleground",
    "contingency",
  ];

  it("never describes the game in the tester's prompts", () => {
    const prompts = Object.keys(PERSONAS).flatMap((persona) =>
      GAMES.flatMap((game) =>
        [undefined, ...ONLINE_ROLES].map(
          (role) => `${systemPrompt(persona)}\n${playPrompt(game, role && { role, code: "7D7JE39H" })}`,
        ),
      ),
    );
    for (const prompt of prompts) {
      const words = prompt.toLowerCase().match(/[a-z0-9]+/g) ?? [];
      const text = ` ${words.join(" ")} `;
      for (const word of GAME_WORDS) expect(text).not.toContain(` ${word} `);
    }
  });

  it("sends a purchase tester to the shop with a pretend card and a gift code, and an online one to play others (#1238)", () => {
    expect(playPrompt("free")).toBe(PLAY_PROMPT);
    expect(playPrompt("full")).toBe(PLAY_PROMPT);
    const purchase = playPrompt("purchase");
    expect(purchase.startsWith(PLAY_PROMPT)).toBe(true);
    for (const said of [TEST_CARD, GIFT_CODE, "no real money"]) expect(purchase).toContain(said);
    const online = playPrompt("online");
    expect(online.startsWith(PLAY_PROMPT)).toBe(true);
    expect(online).toContain("already signed in");
    expect(online).not.toContain(TEST_CARD);
  });

  it("tells an online tester how to meet the other player, with the code when they join (#1238)", () => {
    const told = ONLINE_ROLES.map((role) => playPrompt("online", { role, code: "7D7JE39H" }));
    for (const prompt of told) expect(prompt.startsWith(playPrompt("online"))).toBe(true);
    expect(told.map((prompt) => prompt.includes("7D7JE39H"))).toEqual([false, true, false]);
    expect(new Set(told).size).toBe(3);
  });

  it("gives a tester who signs in by email their address and an inbox, and nobody else (#1238)", () => {
    const email = { address: "a@terminal-dusk.test", mailUrl: "http://127.0.0.1:44324" };
    const told = playPrompt("online", { role: "host", email });
    expect(told).toContain(email.address);
    expect(told).not.toContain("already signed in");
    // Where the harness reads the mail is not the tester's business.
    expect(told).not.toContain(email.mailUrl);
    expect(systemPrompt("newcomer", { email: true })).toContain("read_email");
    expect(systemPrompt("newcomer")).not.toContain("read_email");
  });

  it("has the newcomer and the veteran, lists every tool, and asks to note inline, not to quit merely satisfied", () => {
    expect(Object.keys(PERSONAS)).toEqual(["newcomer", "veteran"]);
    const prompt = systemPrompt("veteran");
    for (const t of ["look", "press", "type_text", "click", "hover", "scroll", "drag", "optional note", "quit"])
      expect(prompt).toContain(t);
    expect(PLAY_PROMPT).toMatch(/do not stop early/);
    expect(() => systemPrompt("pirate")).toThrow(/Unknown persona/);
  });

  it("asks the debrief where the tester stopped and how they think the game works", () => {
    const shape = DEBRIEF_PROMPT.slice(DEBRIEF_PROMPT.indexOf("{"), DEBRIEF_PROMPT.lastIndexOf("}") + 1);
    for (const field of ["turn", "era", "who_was_ahead", "score", "escalation", "trying_to"])
      expect(shape).toContain(`"${field}"`);
    for (const field of ["winning", "escalation", "events_vs_actions"]) expect(shape).toContain(`"${field}"`);
    expect(DEBRIEF_PROMPT).toContain('"how_you_think_it_works"');
  });
});

describe("parseArgs", () => {
  const seed = (): number => 1234;

  it("plays the free game against the Easy AI by default, at full image width, with a logged seed", () => {
    const o = parseArgs([], seed);
    expect(o).toMatchObject({ game: "free", ai: "easy", seed: 1234, imgWidth: 1280, stallLimit: 25, repeat: 1 });
    expect(o.personas).toEqual(["newcomer", "veteran"]);
    expect(parseArgs(["--game", "full", "--ai", "hard", "--seed", "99"], seed)).toMatchObject({
      game: "full",
      ai: "hard",
      seed: 99,
    });
    expect(() => parseArgs(["--game", "campaign"], seed)).toThrow(/--game must be one of free, full, purchase, online/);
    expect(() => parseArgs(["--ai", "brutal"], seed)).toThrow(/--ai must be one of easy, medium, hard/);
    expect(() => parseArgs(["--seed", "0"], seed)).toThrow(/--seed/);
  });

  it("gives each game room to finish by default, and keeps --turns and --timeout-min when given (#1238)", () => {
    expect(parseArgs([], seed)).toMatchObject({ turns: 200, timeoutMin: 60 });
    expect(parseArgs(["--game", "full"], seed)).toMatchObject({ turns: 1000, timeoutMin: 240 });
    expect(parseArgs(["--game", "purchase"], seed)).toMatchObject({ turns: 80, timeoutMin: 30 });
    expect(parseArgs(["--game", "online"], seed)).toMatchObject({ turns: 1000, timeoutMin: 300, onlineRole: "host" });
  });

  it("takes how an online tester meets the rival, and plays ranked pairs one at a time (#1238)", () => {
    const online = (role: string) => parseArgs(["--game", "online", "--online-role", role], seed);
    expect(online("join")).toMatchObject({ onlineRole: "join", concurrency: 3 });
    expect(online("ranked")).toMatchObject({ onlineRole: "ranked", concurrency: 1 });
    expect(parseArgs([], seed).onlineRole).toBeNull();
    expect(() => online("watch")).toThrow(/--online-role must be one of host, join, ranked/);
    expect(() => parseArgs(["--online-role", "join"], seed)).toThrow(/--game online only/);
    expect(parseArgs(["--game", "full", "--turns", "50", "--timeout-min", "10"], seed)).toMatchObject({
      turns: 50,
      timeoutMin: 10,
    });
  });

  it("signs an online tester in beforehand, or by an emailed code when asked (#1238)", () => {
    expect(parseArgs([], seed).signIn).toBeNull();
    expect(parseArgs(["--game", "online"], seed).signIn).toBe("ready");
    expect(parseArgs(["--game", "online", "--sign-in", "email"], seed).signIn).toBe("email");
    expect(() => parseArgs(["--sign-in", "email"], seed)).toThrow(/--game online only/);
  });

  it("reads runners and model prefixes, and keeps a model name whose colon is not a runner prefix", () => {
    const o = parseArgs(["--models", "claude:haiku,anthropic:claude-x,openai:gpt-x,gemini:gem-x,sonnet"], seed);
    expect(o.jobs).toEqual([
      { runner: "claude-cli", model: "haiku" },
      { runner: "anthropic-api", model: "claude-x" },
      { runner: "openai-api", model: "gpt-x" },
      { runner: "gemini-api", model: "gem-x" },
      { runner: "claude-cli", model: "sonnet" },
    ]);
    expect(parseModel("vendor/model:free", "openai-api")).toEqual({ runner: "openai-api", model: "vendor/model:free" });
    expect(() => parseModel("gemini:")).toThrow(/No model/);
    expect(() => parseArgs(["--runner", "bard"], seed)).toThrow(/--runner must be one of/);
  });

  it("refuses unknown flags, a flag with no value, bad counts, an image off the screen, and a bad plant or compare", () => {
    expect(() => parseArgs(["--bogus"], seed)).toThrow(/Unknown argument/);
    for (const flag of ["--models", "--turns", "--game", "--ai", "--seed", "--plant"])
      expect(() => parseArgs([flag], seed)).toThrow(/needs a value/);
    for (const flag of ["--turns", "--concurrency", "--timeout-min", "--repeat"])
      for (const bad of ["0", "-3", "2.5", "ten", "1e3"]) expect(() => parseArgs([flag, bad], seed)).toThrow(flag);
    for (const bad of ["200", "1400"]) expect(() => parseArgs(["--img-width", bad], seed)).toThrow(/--img-width/);
    expect(() => parseArgs(["--plant", "nope"], seed)).toThrow(/Unknown plant/);
    expect(() => parseArgs(["--compare", join(tmpdir(), "no-such-round")], seed)).toThrow(/no round\.json/);
    expect(() => parseArgs(["--personas", "pirate"], seed)).toThrow(/Unknown persona/);
  });

  it("plays one owner session by hand, and names each tester's folder", () => {
    const o = parseArgs(["--runner", "human", "--models", "opus", "--concurrency", "3"], seed);
    expect(o.jobs).toEqual([{ runner: "human", model: "owner" }]);
    expect(o).toMatchObject({ personas: ["owner"], concurrency: 1 });
    expect(jobName(o.jobs[0]!, "owner")).toBe("owner");
    expect(jobName({ runner: "claude-cli", model: "haiku" }, "newcomer")).toBe("haiku-newcomer");
    expect(jobName({ runner: "claude-cli", model: "haiku" }, "newcomer", 2, 3)).toBe("haiku-newcomer-r2");
    expect(jobName({ runner: "openai-api", model: "a/b:free" }, "veteran", 1, 2)).toBe("openai-a-b-free-veteran-r1");
  });
});
