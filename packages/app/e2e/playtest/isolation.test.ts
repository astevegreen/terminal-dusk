// The playtest's isolation checks (isolation.ts) and the sandboxed `claude -p` arguments (runners/claudeProcess.ts):
// a tester sees the game only through the game server's tools.
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ALLOWED_TOOLS, GAME_TOOLS, checkInit, findLeaks, instructionFilesAbove, testerEnv } from "./isolation.ts";
import { DEFAULT_DISABLED_PLUGINS, claudeArgs } from "./runners/claudeProcess.ts";

const init = (over: Record<string, unknown> = {}) => ({
  type: "system",
  subtype: "init",
  tools: [...ALLOWED_TOOLS],
  mcp_servers: [{ name: "game", status: "connected" }],
  skills: [],
  plugins: [],
  ...over,
});

describe("checkInit", () => {
  it("passes a session with exactly the game tools and server", () => {
    expect(checkInit(init())).toEqual([]);
    // Only a tester who signs in by email has an inbox.
    expect(checkInit(init({ tools: ALLOWED_TOOLS.filter((t) => !t.endsWith("__read_email")) }))).toEqual([]);
    expect(checkInit(init({ tools: ALLOWED_TOOLS.slice(0, -1) }), { email: true })).toEqual([
      "missing game tool: mcp__game__read_email",
    ]);
  });

  it("flags a built-in tool, a stray server, a plugin and a missing game tool", () => {
    const problems = checkInit(
      init({
        tools: [...ALLOWED_TOOLS.slice(1), "Read"],
        mcp_servers: [
          { name: "game", status: "connected" },
          { name: "notion", status: "connected" },
        ],
        plugins: [{ name: "cartograph" }],
      }),
    );
    expect(problems).toEqual(
      expect.arrayContaining([
        "unexpected tool: Read",
        `missing game tool: ${ALLOWED_TOOLS[0]}`,
        "unexpected MCP server: notion",
        "plugins loaded: cartograph",
      ]),
    );
  });

  it("expects the mouse tools beside the keyboard and notepad, and nothing else", () => {
    for (const t of ["hover", "scroll", "drag", "click", "press", "note", "quit"]) expect(GAME_TOOLS).toContain(t);
    expect(checkInit(init({ tools: [...ALLOWED_TOOLS, "mcp__game__eval"] }))).toEqual([
      "unexpected tool: mcp__game__eval",
    ]);
    expect(checkInit(init({ tools: ALLOWED_TOOLS.filter((t) => !t.endsWith("__drag")) }))).toEqual([
      "missing game tool: mcp__game__drag",
    ]);
  });

  it("flags a game server that failed to connect, and a missing init event", () => {
    expect(checkInit(init({ mcp_servers: [{ name: "game", status: "failed" }] }))).toContain(
      "game server status: failed",
    );
    expect(checkInit(undefined)).toEqual(["no system/init event"]);
  });
});

describe("findLeaks", () => {
  it("finds repo markers and reports account names without echoing them", () => {
    expect(findLeaks("see the Terminal Dusk Agent Bridge notes", ["someone"])).toEqual([
      "Agent Bridge",
      "Terminal Dusk",
    ]);
    expect(findLeaks("mail SomeOne@example.com", ["someone@example.com"])).toEqual(["account name"]);
    expect(findLeaks("NONE", ["someone"])).toEqual([]);
  });
});

describe("instructionFilesAbove", () => {
  it("finds instruction files in the folder and every parent", () => {
    const root = resolve("/fixture-home");
    const present = new Set([join(root, ".claude", "CLAUDE.md"), join(root, "a", "AGENTS.md")]);
    const found = instructionFilesAbove(join(root, "a", "b"), (p) => present.has(p));
    expect(found.sort((a, b) => a.localeCompare(b))).toEqual([...present].sort((a, b) => a.localeCompare(b)));
    expect(instructionFilesAbove(join(root, "x"), () => false)).toEqual([]);
  });
});

describe("testerEnv", () => {
  it("passes only OS basics, whatever their case", () => {
    const env = testerEnv({
      Path: String.raw`C:\bin`,
      SystemRoot: String.raw`C:\Windows`,
      ANTHROPIC_API_KEY: "k",
      CLAUDE_CODE_PLUGIN_DIRS: "x",
      CLAUDE_CODE_USER_EMAIL: "e",
      CLAUDE_CODE_MESSAGING_TOKEN: "t",
      GH_TOKEN: "g",
    });
    expect(env).toEqual({
      Path: String.raw`C:\bin`,
      SystemRoot: String.raw`C:\Windows`,
      CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1",
      ENABLE_CLAUDEAI_MCP_SERVERS: "false",
    });
  });
});

describe("claudeArgs", () => {
  const base = { model: "haiku", systemPromptFile: "s.txt", mcpConfigFile: "m.json", maxTurns: 5 };

  it("turns off built-in tools, foreign MCP servers, commands, user settings and prompts", () => {
    const args = claudeArgs(base);
    const after = (flag: string): string => args[args.indexOf(flag) + 1]!;
    expect(after("--tools")).toBe("");
    expect(args).toContain("--strict-mcp-config");
    expect(args).toContain("--disable-slash-commands");
    expect(after("--permission-mode")).toBe("dontAsk");
    expect(after("--setting-sources")).toBe("project,local");
    expect(after("--allowedTools")).toBe(ALLOWED_TOOLS.join(","));
    const settings = JSON.parse(after("--settings")) as { enabledPlugins: object; autoMemoryEnabled: boolean };
    expect(settings.enabledPlugins).toEqual(Object.fromEntries(DEFAULT_DISABLED_PLUGINS.map((p) => [p, false])));
    expect(settings.autoMemoryEnabled).toBe(false);
    expect(args).not.toContain("--resume");
  });

  it("switches off the plugins it is given", () => {
    const args = claudeArgs({ ...base, disabledPlugins: ["x@builtin"] });
    const settings = JSON.parse(args[args.indexOf("--settings") + 1]!) as { enabledPlugins: object };
    expect(settings.enabledPlugins).toEqual({ "x@builtin": false });
  });

  it("resumes for the debrief, and keeps user settings only for the control probe", () => {
    expect(claudeArgs({ ...base, resume: "abc" }).slice(0, 3)).toEqual(["-p", "--resume", "abc"]);
    expect(claudeArgs({ ...base, control: true })).not.toContain("--setting-sources");
  });
});
