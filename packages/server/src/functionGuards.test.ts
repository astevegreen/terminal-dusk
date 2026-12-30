// Who guards each Edge Function. Supabase's own sign-in check (`verify_jwt`) reads only the older kind of key, so it
// is off for every function (supabase/config.toml) and each function checks its caller itself. GUARDS names that
// check for every function, and a function missing from it fails. Each player function is then called with its real
// wiring, on a stand-in database client, without a sign-in: 401, and nothing in the database is touched.
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import CONFIG from "../supabase/config.toml?raw";
import { checkoutDeps, checkoutFetchHandler } from "./checkoutEdge.ts";
import { handleDeleteAccount } from "./deleteAccountHandler.ts";
import { serveFetch, supabaseAuthenticate } from "./edge.ts";
import type { FetchRequest, MakeResponse } from "./edge.ts";
import {
  deleteAccountFunctionDeps,
  inviteFunctionDeps,
  redeemFunctionDeps,
  seekFunctionDeps,
  submitFunctionDeps,
} from "./functionDeps.ts";
import { inviteFetchHandler, secureInviteRandom } from "./inviteEdge.ts";
import { redeemFetchHandler } from "./redeemEdge.ts";
import { seekFetchHandler } from "./seekEdge.ts";
import { seenFetchHandler } from "./seenEdge.ts";
import { fetchHandler } from "./submitEdge.ts";
import { SupabaseNotifyStore } from "./supabaseNotifyStore.ts";
import { SupabaseStore } from "./supabaseStore.ts";

/** Each function's own check. "signIn" is tried below; the others are tried in the files named. */
const GUARDS: Record<string, "signIn" | "sweepSecret" | "signature" | "open"> = {
  checkout: "signIn",
  "delete-account": "signIn",
  invite: "signIn",
  redeem: "signIn",
  seek: "signIn",
  seen: "signIn",
  submit: "signIn",
  // sweepEdge.test.ts
  "expire-replays": "sweepSecret",
  matchmake: "sweepSecret",
  "sweep-deadlines": "sweepSecret",
  "sweep-turn-alerts": "sweepSecret",
  // authEmailEdge.test.ts and paddleWebhookHandler.test.ts
  "auth-email": "signature",
  "paddle-webhook": "signature",
  // A finished game's replay is for anyone with its watch link (replayHandler.test.ts).
  replay: "open",
};

type Made = { body: string | null; status: number };
type Handler = (request: FetchRequest) => Promise<Made>;
const respond: MakeResponse<Made> = (body, init) => ({ body, status: init.status });
const quiet = { now: () => 1_700_000_000_000, log: () => {} };

/** The `signIn` functions as their entries build them (supabase/functions/<name>/index.ts). */
const PLAYER_FUNCTIONS: Record<string, (db: SupabaseClient) => Handler> = {
  checkout: (db) => {
    const never = () => Promise.reject(new Error("a payment provider was called"));
    const env = { PADDLE_API_BASE: "https://pay.test", PADDLE_API_KEY: "k", PADDLE_PRICE_ID: "p" };
    const settings = { ...env, PADDLE_PRODUCT_ID: "q", APP_URL: "https://app.test" };
    return checkoutFetchHandler(checkoutDeps(settings, db, { fetch: never, ...quiet }), respond);
  },
  "delete-account": (db) => {
    const deps = deleteAccountFunctionDeps(db, { rulesets: [], ...quiet });
    return serveFetch((request) => handleDeleteAccount(deps, request), respond);
  },
  invite: (db) => inviteFetchHandler(inviteFunctionDeps(db, { ...quiet, random: secureInviteRandom() }), respond),
  redeem: (db) => redeemFetchHandler(redeemFunctionDeps(db, quiet), respond),
  seek: (db) => seekFetchHandler(seekFunctionDeps(db, { ...quiet, ticketId: () => "t-1" }), respond),
  seen: (db) => {
    const stores = { store: new SupabaseStore(db), notify: new SupabaseNotifyStore(db) };
    return seenFetchHandler({ authenticate: supabaseAuthenticate(db), ...stores }, respond);
  },
  submit: (db) => fetchHandler(submitFunctionDeps(db, { rulesets: [], ...quiet }), respond),
};

/** A client whose auth server knows no token, recording every other use of it. */
function strangerDb() {
  const touched: string[] = [];
  const use = (name: string) => () => {
    touched.push(name);
    throw new Error(`${name} was used`);
  };
  const auth = { getUser: async () => ({ data: { user: null }, error: { message: "invalid token" } }) };
  const db = { auth, from: use("from"), rpc: use("rpc"), storage: { from: use("storage") } };
  return { db: db as unknown as SupabaseClient, touched };
}

const post = (authorization: string | null): FetchRequest => ({
  method: "POST",
  headers: {
    get: (name) => ({ authorization, apikey: "sb_publishable_made-up" })[name.toLowerCase()] ?? null,
  },
  text: async () => "{}",
});

/** Each `[functions.<name>]` section of config.toml with its lines. */
const sections = new Map(
  CONFIG.split(/\r?\n(?=\[)/).flatMap((text) => {
    const name = /^\[functions\.([\w-]+)\]/.exec(text)?.[1];
    return name === undefined ? [] : [[name, text] as const];
  }),
);
const FOLDERS = Object.keys(
  import.meta.glob(["../supabase/functions/*/index.ts"], { query: "?raw", import: "default", eager: true }),
).map((path) => path.split("/").at(-2));

describe("every Edge Function's guard", () => {
  it("is named in GUARDS, for exactly the functions in the folder and in config.toml", () => {
    expect(FOLDERS.toSorted()).toEqual(Object.keys(GUARDS).toSorted());
    expect([...sections.keys()].toSorted()).toEqual(Object.keys(GUARDS).toSorted());
  });

  it.each(Object.keys(GUARDS))("%s has Supabase's own sign-in check off", (name) => {
    expect(sections.get(name)).toMatch(/^verify_jwt = false$/m);
  });

  it("is tried below for every function that needs a signed-in player", () => {
    const signIn = Object.keys(GUARDS).filter((name) => GUARDS[name] === "signIn");
    expect(Object.keys(PLAYER_FUNCTIONS).toSorted()).toEqual(signIn.toSorted());
  });
});

describe.each(Object.keys(PLAYER_FUNCTIONS))("%s without a sign-in", (name) => {
  it.each([
    ["no Authorization header", null],
    ["a token the auth server does not know", "Bearer made-up"],
    ["the public key", "Bearer sb_publishable_made-up"],
  ])("answers 401 to %s and touches nothing in the database", async (_, authorization) => {
    const { db, touched } = strangerDb();
    const made = await PLAYER_FUNCTIONS[name]!(db)(post(authorization));
    expect(made.status).toBe(401);
    expect(touched).toEqual([]);
  });
});
