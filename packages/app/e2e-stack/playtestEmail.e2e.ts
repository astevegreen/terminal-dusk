// The AI playtest harness's `--sign-in email`, with no model (#1238): a tester signs in on the game's own screens
// through their game server's tools alone, reading the code with read_email, and nothing the harness writes holds it.
// Needs the auth-email function to send to the mail catcher (docs/playtests/README.md, Sign in by email); without the
// stack or its mail it skips and says why.
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { emailTester, mailForOnline } from "../e2e/playtest/accounts.ts";
import type { Tester } from "../e2e/playtest/accounts.ts";
import { testerEnv } from "../e2e/playtest/isolation.ts";
import { spawnGameServer } from "../e2e/playtest/mcpClient.ts";
import type { McpClient } from "../e2e/playtest/mcpClient.ts";
import { openGame } from "../e2e/playtest/page.ts";
import { errorText } from "../e2e/playtest/protocol.ts";
import { serveGame } from "../e2e/playtest/serve.ts";
import { gameServerVars } from "../e2e/playtest/session.ts";
import type { Action } from "../e2e/playtest/signals.ts";
import { stackKeys, whyUnavailable } from "../src/transport/test/localStack.ts";
import { codeFrom, newestMail } from "./mail.ts";

const keys = stackKeys();
let unavailable = await whyUnavailable(keys);
let mailUrl = "";
let served: Awaited<ReturnType<typeof serveGame>> | undefined;
let tester: Tester | undefined;
let dir = "";

test.beforeAll(async () => {
  if (!keys || unavailable !== null) return;
  try {
    mailUrl = await mailForOnline(keys);
    served = await serveGame("online", keys);
  } catch (error) {
    unavailable = errorText(error);
  }
});
test.afterAll(async () => {
  await served?.stop();
});
test.beforeEach(async () => {
  if (unavailable !== null) console.warn(`signing in by email in a playtest: did not run: ${unavailable}`);
  // Skipped without the stack or its mail, on purpose, as phase4.e2e.ts is: CI has neither.
  test.skip(unavailable !== null, `did not run: ${unavailable}`);
  test.setTimeout(120_000);
  dir = mkdtempSync(join(tmpdir(), "td-playtest-email-"));
  tester = await emailTester(keys!, mailUrl);
});
test.afterEach(async () => {
  await tester?.remove();
  tester = undefined;
  if (dir) rmSync(dir, { recursive: true, force: true, maxRetries: 2 });
});

/** Where a player finds "Play online" on the home page: the game server's screen is laid out the same. */
async function playOnlineAt(): Promise<{ x: number; y: number }> {
  const pending = { dialogs: [], pageErrors: [], blocked: [] };
  const { browser, page } = await openGame({ gameUrl: served!.url, pending });
  try {
    const box = await page.getByRole("button", { name: "Play online" }).boundingBox();
    return { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 };
  } finally {
    await browser.close();
  }
}

const readEmail = async (server: McpClient): Promise<string> => {
  const [said] = (await server.callTool("read_email")).content;
  return said?.type === "text" ? said.text : "";
};

test("a tester signs in with the code from their inbox, and nothing the harness writes holds it", async () => {
  const { email } = tester!;
  const vars = gameServerVars({ gameUrl: served!.url, outDir: dir, kind: "online", online: tester!.online });
  const server = spawnGameServer({ ...testerEnv(), ...vars });
  const logged = (): Action[] =>
    readFileSync(join(dir, "actions.jsonl"), "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as Action);
  try {
    await server.initialize();
    expect((await server.listTools()).map((t) => t.name)).toContain("read_email");
    expect(await readEmail(server)).toBe("Your inbox is empty.");
    await server.callTool("click", await playOnlineAt());
    await server.callTool("press", { keys: ["Tab"] });
    await server.callTool("type_text", { text: email });
    await server.callTool("press", { keys: ["Enter"] });
    let code: string | null = null;
    await expect(async () => {
      code = codeFrom(await readEmail(server), email);
      if (code === null) throw new Error("no code yet");
    }).toPass({ timeout: 30_000 });
    const digits = [...code!];
    await server.callTool("press", { keys: ["Tab"] });
    await server.callTool("press", { keys: digits.slice(0, 3), note: `the code is ${code!}` });
    await server.callTool("type_text", { text: digits.slice(3).join("") });
    await server.callTool("press", { keys: ["Enter"] });
    await expect(async () => {
      await server.callTool("look");
      expect(logged().at(-1)?.truth?.screen).toBe("lobby");
    }).toPass({ timeout: 30_000 });

    const typed = logged().filter((a) => a.tool === "type_text" || a.tool === "press");
    expect(typed.map((a) => a["args"])).toEqual([
      { keys: ["Tab"] },
      { text: email },
      { keys: ["Enter"] },
      { keys: ["Tab"] },
      { keys: ["#", "#", "#"] },
      { text: "###" },
      { keys: ["Enter"] },
    ]);
    const written = readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile() && !f.name.endsWith(".jpg"))
      .map((f) => readFileSync(join(f.parentPath, f.name), "utf8"));
    expect(written.length).toBeGreaterThan(0);
    // Compared here, not by a matcher, so a failure never prints the code.
    expect(written.some((text) => text.includes(code!))).toBe(false);
  } finally {
    await server.close();
  }
  await tester!.remove();
  expect(await newestMail(mailUrl, email)).toBeNull();
});
