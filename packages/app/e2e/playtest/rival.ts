// The other player in the online game (#1238, Decision (architect)): no model, a script in a browser of its own that
// plays through the real screens as the tester does (e2e/answer.ts: the first move the game takes). It runs in the
// harness's process, so it may look up the tester's invite code or search with the service key, as a friend would be
// told the code. It is there so the tester has someone to play: it plays fast and badly, and never stops a round.
import type { Page } from "@playwright/test";
import { PRESET_LABEL } from "../../src/online/rankedText.ts";
import type { StackKeys } from "../../src/transport/test/localStack.ts";
import { answerOnce, endScoringWalk, questionIdOf } from "../answer.ts";
import { signInTester } from "./accounts.ts";
import type { Tester } from "./accounts.ts";
import type { OnlineRole } from "./games.ts";
import { openInvites, openSearch, pairSearches } from "./meeting.ts";
import { openGame, readTruth } from "./page.ts";
import { capped, firstLine, playOn } from "./rivalLoop.ts";
import type { Look, RivalEnd } from "./rivalLoop.ts";

/** How often it looks for the tester, or for its turn. */
const LOOK_MS = 1500;
const ACTION_MS = 15_000;

export type RivalReport = {
  role: OnlineRole;
  /** never met the tester; still playing when the tester stopped; the game ended; or it broke down. */
  ended: RivalEnd;
  answers: number;
  problems: string[];
};

export type Rival = {
  /** Its account's address. */
  email: string;
  /** The invite code the tester is given, when the rival started the game (the "join" role). */
  code: string | null;
  /** Leaves the game, removes the rival's account and says how it went. Never throws. */
  stop: () => Promise<RivalReport>;
};

const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
const press = (page: Page, name: string): Promise<void> => page.getByRole("button", { name, exact: true }).click();

async function toLobby(page: Page): Promise<void> {
  await press(page, "Play online");
  await page.locator("#lobby-new").waitFor();
}

/** Opens the game from My games once it is listed there; false when it is not yet. */
async function openFromLobby(page: Page): Promise<boolean> {
  await press(page, "Refresh");
  const open = page.getByRole("button", { name: "Open", exact: true }).first();
  await open.waitFor({ timeout: LOOK_MS }).catch(() => {});
  if (!(await open.isVisible())) return false;
  await open.click();
  return true;
}

async function createGame(page: Page): Promise<string> {
  await press(page, "Create game");
  const code = await page.locator('section[aria-labelledby="lobby-new"] div > p').first().textContent();
  return code!.trim();
}

/**
 * Answers the question on the screen, if there is one: the game holds it back while it shows a scoring or a hand, and
 * hides it while an answer is on its way to the server.
 */
export async function answerIfAsked(page: Page): Promise<boolean> {
  await endScoringWalk(page);
  if ((await questionIdOf(page)) === null) return false;
  await answerOnce(page);
  return true;
}

/** Joins the tester's newest open invite; false when there is none yet. */
async function joinTester(page: Page, keys: StackKeys, tester: Tester): Promise<boolean> {
  const code = (await openInvites(keys, tester.id))[0];
  if (code === undefined) return false;
  await page.getByLabel("Invite code").fill(code);
  await press(page, "Join");
  // A tester who lets their friend pick the side makes the lobby ask for it.
  const side = page.getByRole("button", { name: "Play SAE", exact: true });
  await side.or(page.locator(".game-menu-body")).first().waitFor({ state: "attached" });
  if (await side.isVisible()) await side.click();
  return true;
}

/**
 * Searches for a ranked game at the tester's pace and pairs the two; true once its game is open. It reads where it is
 * from the screen and the server each time, so a fresh page picks up a search that is already open.
 */
async function searchRanked(page: Page, keys: StackKeys, tester: Tester, me: Tester): Promise<boolean> {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  if (await button("Open the game").isVisible()) {
    await button("Open the game").click();
    return true;
  }
  const wanted = await openSearch(keys, tester.id);
  if (wanted === null) return false;
  if (await button("Find a ranked game").isVisible()) await press(page, "Find a ranked game");
  const mine = await openSearch(keys, me.id);
  // The screen shows the form until it has read that a search is open.
  await button(mine === null ? "Search" : "Cancel search").waitFor();
  if (mine !== wanted) {
    if (mine !== null) await press(page, "Cancel search");
    await press(page, PRESET_LABEL[wanted]);
    await press(page, "Search");
    await button("Cancel search").waitFor();
  }
  // On the real server a job pairs the searches every minute; the local one has no such job.
  await pairSearches(keys);
  return false;
}

/**
 * Starts the rival for one tester: it meets them as `role` says and then plays until the game ends or it is stopped.
 * With "join" it has already made its game when this returns.
 */
export async function startRival(o: {
  gameUrl: string;
  keys: StackKeys;
  tester: Tester;
  role: OnlineRole;
  dir: string;
  seed: number;
  /** For the tests: the rival's page, so they can disturb it. */
  onPage?: (page: Page) => void;
}): Promise<Rival> {
  const account = await signInTester(o.keys, o.dir, "rival-sign-in.json");
  const report: RivalReport = { role: o.role, ended: "never met", answers: 0, problems: [] };
  let browser: Awaited<ReturnType<typeof openGame>>["browser"] | undefined;
  let stopped = false;
  let playing: Promise<void> | undefined;
  const close = async (): Promise<void> => {
    stopped = true;
    await browser?.close().catch(() => {});
    // A pairing already on its way to the server finishes first, so its match goes with the account.
    await playing;
    await account.remove().catch((e: unknown) => report.problems.push(`its account was not removed: ${firstLine(e)}`));
  };

  try {
    const opened = await openGame({
      gameUrl: o.gameUrl,
      kind: "online",
      online: account.online,
      pending: { dialogs: [], pageErrors: report.problems, blocked: [] },
      seed: o.seed,
      instant: true,
    });
    browser = opened.browser;
    const { page } = opened;
    page.setDefaultTimeout(ACTION_MS);
    o.onPage?.(page);
    await toLobby(page);
    const code = o.role === "join" ? await createGame(page) : null;

    /** Gets into the game from whichever screen it is on; false while there is nothing to open yet. */
    const enter = async (screen: string | undefined): Promise<boolean> => {
      if (screen === "home") {
        await toLobby(page);
        return false;
      }
      // A game that has begun is under My games, whatever became of the page it was joined from.
      if (screen === "lobby" && (await openFromLobby(page))) return true;
      if (o.role === "ranked") return searchRanked(page, o.keys, o.tester, account);
      // Any other screen is on its way to one of these, or a mistake (signed out, say): then this wait fails.
      if (screen !== "lobby") await page.locator(".home-panel, #lobby-new, .game-menu-body").first().waitFor();
      else if (o.role === "host") return joinTester(page, o.keys, o.tester);
      return false;
    };
    const look = async (): Promise<Look> => {
      const truth = await readTruth(page);
      if (!truth.inGame) {
        if (!(await enter(truth.screen))) return "waiting";
        await page.locator(".game-menu-body").waitFor({ state: "attached" });
        // Back in a game it was already in, it has got nowhere new.
        if (report.ended === "still playing") return "waiting";
        report.ended = "still playing";
        return "moved";
      }
      if (truth.status === "over") return "over";
      if (!truth.decisionId) return "waiting";
      if (!(await answerIfAsked(page))) return "waiting";
      report.answers++;
      return "moved";
    };
    playing = playOn({
      look,
      startAgain: () => page.reload(),
      pause: () => sleep(LOOK_MS),
      stopped: () => stopped,
      report,
    });
    return {
      email: account.email,
      code,
      stop: async () => {
        await close();
        return { ...report, problems: capped(report.problems) };
      },
    };
  } catch (error) {
    await close();
    throw error;
  }
}
