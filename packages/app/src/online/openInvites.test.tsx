// The lobby's open invites: the two calls (lobby.ts), the session's list, copy and cancel (lobbySession.ts), and what
// the screen says in each state (OpenInvites.tsx).
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { cancelInvite, openInvites } from "./lobby.ts";
import type { OpenInvite } from "./lobby.ts";
import type { LobbyRefusal } from "./lobbyHttp.ts";
import { LobbyView } from "./LobbyView.tsx";
import { INVITE_GONE, LOBBY_REFUSAL } from "./lobbyText.ts";
import { INVITES_LOADING, NO_INVITES, inviteLine } from "./OpenInvites.tsx";
import { LOBBY_URL, TOKEN, createFakeLobby, refusalBody } from "./test/fakeLobby.ts";
import type { LobbyAnswer } from "./test/fakeLobby.ts";
import { lobbyRig, matchRow, openInvite, startedRig } from "./test/lobbyRig.ts";
import type { LobbyRig } from "./test/lobbyRig.ts";

const A = openInvite();
const B = openInvite({ code: "ZYXW9876", sides: { mode: "host", hostSide: "sae" }, deadline: null });
const listed = (...invites: unknown[]): LobbyAnswer => ({ status: 200, body: { ok: true, invites } });
const refusedWith = (status: number, code: string): LobbyAnswer => ({ status, body: refusalBody(code) });

/** A lobby that has started and read `invites`. */
async function rigWith(...invites: OpenInvite[]): Promise<LobbyRig> {
  const r = lobbyRig();
  r.fake.answerNext({ status: 200, body: [] });
  r.fake.answerList(listed(...invites));
  await r.lobby.start();
  return r;
}
/** Holds the reply to the next request until `release` is called; the requests after it are answered at once. */
function holdNext(r: LobbyRig): () => void {
  let release = (): void => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  const { fetch } = r.fake.endpoint;
  let first = true;
  r.fake.endpoint.fetch = async (url, init) => {
    const wait = first;
    first = false;
    const reply = await fetch(url, init);
    if (wait) await held;
    return reply;
  };
  return () => release();
}
const state = (r: LobbyRig) => r.lobby.getSnapshot().invites;
const page = (r: LobbyRig): string =>
  renderToString(
    <LobbyView
      snapshot={r.lobby.getSnapshot()}
      actions={r.lobby}
      onSignOut={() => {}}
      onBack={() => {}}
      onOpen={() => {}}
    />,
  );
/** The Open invites part of the page. */
const part = (r: LobbyRig): string => {
  const out = page(r);
  return out.slice(out.indexOf(">Open invites</h2>"), out.indexOf(">My games</h2>"));
};

describe("the list and cancel calls", () => {
  it("ask the invite function, with the token and no player id", async () => {
    const fake = createFakeLobby();
    fake.answerList(listed(A, B));
    expect(await openInvites(fake.endpoint, TOKEN)).toEqual({ ok: true, value: [A, B] });
    expect(fake.lists[0]).toMatchObject({ url: `${LOBBY_URL}/functions/v1/invite`, body: { action: "list" } });
    expect(fake.lists[0]!.headers.Authorization).toBe(`Bearer ${TOKEN}`);
    fake.answerNext({ status: 200, body: { ok: true } });
    expect(await cancelInvite(fake.endpoint, TOKEN, A.code)).toEqual({ ok: true, value: true });
    expect(fake.requests[0]!.body).toEqual({ action: "cancel", code: A.code });
  });

  it("without a token are notSignedIn, with no request", async () => {
    const fake = createFakeLobby();
    const signedOut = { ok: false, error: { code: "notSignedIn" } };
    expect(await openInvites(fake.endpoint, null)).toEqual(signedOut);
    expect(await cancelInvite(fake.endpoint, null, A.code)).toEqual(signedOut);
    expect([...fake.lists, ...fake.requests]).toEqual([]);
  });

  it.each<[string, LobbyAnswer]>([
    ["no list", { status: 200, body: { ok: true } }],
    ["an array in place of a body", { status: 200, body: [] }],
    ["an invite with no code", listed({ ...A, code: "" })],
    ["an invite with no expiry", listed({ ...A, expiresAt: null })],
    ["an unknown side mode", listed({ ...A, sides: { mode: "north" } })],
    ["an unknown deadline", listed({ ...A, deadline: { rule: "lossOnTime", days: 2 } })],
    ["a missing deadline", listed({ ...A, deadline: undefined })],
    ["a thrown fetch", "throw"],
    ["a 500", refusedWith(500, "storageFailed")],
  ])("a list with %s is network", async (_name, answer) => {
    const fake = createFakeLobby();
    fake.answerList(answer);
    expect(await openInvites(fake.endpoint, TOKEN)).toEqual({ ok: false, error: { code: "network" } });
  });

  it("are notAvailable on a server that does not know the action", async () => {
    const fake = createFakeLobby();
    const old = { ok: false, error: { code: "notAvailable" } };
    fake.answerList(refusedWith(400, "illegalAnswer"));
    expect(await openInvites(fake.endpoint, TOKEN)).toEqual(old);
    fake.answerNext(refusedWith(400, "illegalAnswer"));
    expect(await cancelInvite(fake.endpoint, TOKEN, A.code)).toEqual(old);
  });
});

describe("the list on screen", () => {
  it("says it is loading, then shows each code with its line, or that there are none", async () => {
    expect(part(lobbyRig())).toContain(INVITES_LOADING);
    const out = part(await rigWith(A, B));
    for (const one of [A, B]) {
      expect(out).toContain(`<strong>${one.code}</strong>`);
      expect(out).toContain(inviteLine(one));
    }
    expect(part(await rigWith())).toContain(NO_INVITES);
  });

  it("names the sides, the time for each move and the last day in plain words", () => {
    expect(inviteLine(A)).toBe(
      "Random sides. 3 days for each move: one extra deadline, then loss on time. Open until 3 Jan.",
    );
    expect(inviteLine(B)).toBe("You play SAE. No time limit. Open until 3 Jan.");
    const one = openInvite({ sides: { mode: "invitee" }, deadline: { rule: "lossOnTime", days: 1 } });
    expect(inviteLine(one)).toBe("Your friend picks the side. 1 day for each move: loss on time. Open until 3 Jan.");
  });

  it("reads again after a create, and Copy hands over that invite's code", async () => {
    const r = await rigWith();
    r.fake.answerNext({ status: 200, body: { ok: true, code: A.code } });
    r.fake.answerList(listed(A));
    await r.lobby.create();
    expect(state(r).list).toEqual([A]);
    await r.lobby.copyInvite(A.code);
    expect(r.copied).toEqual([A.code]);
  });

  it("a refused create does not read them again", async () => {
    const r = await rigWith(A);
    r.fake.answerNext(refusedWith(409, "inviteLimit"));
    await r.lobby.create();
    expect(r.fake.lists).toHaveLength(1);
    expect(page(r)).toContain("Cancel one, or wait for a friend to join one");
  });

  it("Refresh moves an invite that was joined from the list to My games", async () => {
    const r = await rigWith(A);
    r.fake.answerNext({ status: 200, body: [matchRow()] });
    r.fake.answerList(listed());
    await r.lobby.refresh();
    expect(state(r).list).toEqual([]);
    expect(r.lobby.getSnapshot().games.list).toHaveLength(1);
  });
});

describe("a failed read", () => {
  it("shows its message in this part only, with Try again, and the rest of the lobby works", async () => {
    const r = lobbyRig();
    r.fake.answerNext({ status: 200, body: [matchRow()] });
    r.fake.answerList("throw");
    await r.lobby.start();
    expect(part(r)).toContain(LOBBY_REFUSAL.network);
    expect(part(r)).toContain("Try again");
    expect(page(r).replace(part(r), "")).not.toContain(LOBBY_REFUSAL.network);
    expect(page(r)).toContain("Your game is on");
    r.fake.answerList(listed(A));
    await r.lobby.refreshInvites();
    expect(part(r)).toContain(A.code);
    expect(part(r)).not.toContain(LOBBY_REFUSAL.network);
  });

  it("keeps the invites already read, whose codes still work", async () => {
    const r = await rigWith(A);
    r.fake.answerList({ status: 503, body: {} });
    await r.lobby.refreshInvites();
    expect(state(r)).toMatchObject({ list: [A], refusal: "network" });
    expect(part(r)).toContain(A.code);
  });

  it("on a server from before the list says so plainly; creating, joining and My games still work", async () => {
    const r = await startedRig([matchRow()]);
    expect(part(r)).toContain(LOBBY_REFUSAL.notAvailable);
    r.fake.answerNext({ status: 200, body: { ok: true, code: "ABC123" } });
    await r.lobby.create();
    expect(page(r)).toContain("ABC123");
    r.fake.answerNext({ status: 200, body: { ok: true, sides: { mode: "random" } } });
    r.fake.answerNext({ status: 200, body: { ok: true, matchId: "m-9", side: "sae" } });
    r.fake.answerNext({ status: 200, body: [matchRow({ match_id: "m-9" })] });
    await r.lobby.join("abc123");
    expect(r.lobby.getSnapshot().join.joined).toEqual({ matchId: "m-9", side: "sae" });
    expect(r.lobby.getSnapshot().games.list).toHaveLength(1);
  });

  it("only the newest read changes the list", async () => {
    const r = await rigWith();
    const release = holdNext(r);
    r.fake.answerList(listed(A));
    const older = r.lobby.refreshInvites();
    r.fake.answerList(listed(B));
    await r.lobby.refreshInvites();
    release();
    await older;
    expect(state(r).list).toEqual([B]);
  });
});

describe("cancel", () => {
  it("takes the invite off the screen, its code under New game too, and reads the list again", async () => {
    const r = await rigWith(B);
    r.fake.answerNext({ status: 200, body: { ok: true, code: A.code } });
    r.fake.answerList(listed(A, B));
    await r.lobby.create();
    r.fake.answerNext({ status: 200, body: { ok: true } });
    r.fake.answerList(listed(B));
    const cancelling = r.lobby.cancelInvite(A.code);
    expect(state(r).cancelling).toBe(A.code);
    // A second cancel meanwhile does nothing.
    await r.lobby.cancelInvite(B.code);
    await cancelling;
    expect(r.fake.requests.filter((q) => (q.body as { action?: string })?.action === "cancel")).toHaveLength(1);
    expect(state(r)).toEqual({ busy: false, list: [B], refusal: null, cancelling: null, cancelRefusal: null });
    expect(page(r)).not.toContain(A.code);
  });

  it("still takes it off when the list can't be read afterwards", async () => {
    const r = await rigWith(A, B);
    r.fake.answerNext({ status: 200, body: { ok: true } });
    r.fake.answerList("throw");
    await r.lobby.cancelInvite(A.code);
    expect(state(r)).toMatchObject({ list: [B], refusal: "network" });
  });

  it("is not undone by an older read that answers late, even when the read after it fails", async () => {
    const r = await rigWith(A, B);
    const release = holdNext(r);
    r.fake.answerList(listed(A, B));
    const older = r.lobby.refreshInvites();
    r.fake.answerNext({ status: 200, body: { ok: true } });
    r.fake.answerList("throw");
    await r.lobby.cancelInvite(A.code);
    release();
    await older;
    expect(state(r).list).toEqual([B]);
  });

  it("clears New game's word that all 5 places are taken", async () => {
    const r = await rigWith(A, B);
    r.fake.answerNext(refusedWith(409, "inviteLimit"));
    await r.lobby.create();
    expect(page(r)).toContain(LOBBY_REFUSAL.inviteLimit);
    r.fake.answerNext({ status: 200, body: { ok: true } });
    r.fake.answerList(listed(B));
    await r.lobby.cancelInvite(A.code);
    expect(page(r)).not.toContain(LOBBY_REFUSAL.inviteLimit);
  });

  it("a refused create at the limit reads the invites and games, and cancelling an invite clears its word", async () => {
    const r = await rigWith();
    r.fake.answerNext(refusedWith(409, "freeGameLimit"));
    r.fake.answerNext({ status: 200, body: [] });
    r.fake.answerList(listed(A));
    await r.lobby.create();
    expect(state(r).list).toEqual([A]);
    expect(page(r)).toContain(LOBBY_REFUSAL.freeGameLimit);
    r.fake.answerNext({ status: 200, body: { ok: true } });
    r.fake.answerList(listed());
    await r.lobby.cancelInvite(A.code);
    expect(page(r)).not.toContain(LOBBY_REFUSAL.freeGameLimit);
  });

  it("a refused join at the limit does the same", async () => {
    const r = await rigWith();
    r.fake.answerNext({ status: 200, body: { ok: true, sides: { mode: "random" } } });
    r.fake.answerNext(refusedWith(409, "freeGameLimit"));
    r.fake.answerNext({ status: 200, body: [] });
    r.fake.answerList(listed(A));
    await r.lobby.join("abc123");
    expect(state(r).list).toEqual([A]);
    expect(r.lobby.getSnapshot().join.refusal).toBe("freeGameLimit");
    r.fake.answerNext({ status: 200, body: { ok: true } });
    r.fake.answerList(listed());
    await r.lobby.cancelInvite(A.code);
    expect(r.lobby.getSnapshot().join.refusal).toBeNull();
  });

  it("the limit's word stays when the invite turns out to be a started game", async () => {
    const r = await rigWith(A);
    r.fake.answerNext(refusedWith(409, "freeGameLimit"));
    r.fake.answerNext({ status: 200, body: [] });
    r.fake.answerList(listed(A));
    await r.lobby.create();
    r.fake.answerNext(refusedWith(409, "inviteStarted"));
    r.fake.answerNext({ status: 200, body: [matchRow()] });
    r.fake.answerList(listed());
    await r.lobby.cancelInvite(A.code);
    expect(r.lobby.getSnapshot().create.refusal).toBe("freeGameLimit");
  });

  it.each(["refresh", "refreshInvites"] as const)("a failed one's message goes at the next %s", async (read) => {
    const r = await rigWith(A);
    r.fake.answerNext("throw");
    await r.lobby.cancelInvite(A.code);
    expect(part(r)).toContain(LOBBY_REFUSAL.network);
    if (read === "refresh") r.fake.answerNext({ status: 200, body: [] });
    r.fake.answerList(listed());
    await r.lobby[read]();
    expect(part(r)).not.toContain(LOBBY_REFUSAL.network);
    expect(part(r)).toContain(NO_INVITES);
  });

  it("that lost to a friend's join says the game has started and shows it under My games", async () => {
    const r = await rigWith(A);
    r.fake.answerNext(refusedWith(409, "inviteStarted"));
    r.fake.answerNext({ status: 200, body: [matchRow()] });
    r.fake.answerList(listed());
    await r.lobby.cancelInvite(A.code);
    expect(part(r)).toContain(LOBBY_REFUSAL.inviteStarted);
    expect(part(r)).not.toContain(A.code);
    expect(page(r)).toContain("Your game is on");
  });

  it("of an invite that is already gone says so, not that a friend's code is wrong", async () => {
    const r = await rigWith(A);
    r.fake.answerNext(refusedWith(404, "inviteNotFound"));
    r.fake.answerList(listed());
    await r.lobby.cancelInvite(A.code);
    expect(part(r)).toContain(INVITE_GONE);
    expect(part(r)).not.toContain(LOBBY_REFUSAL.inviteNotFound);
    expect(state(r).list).toEqual([]);
  });

  it.each<[LobbyRefusal, LobbyAnswer]>([
    ["network", "throw"],
    ["notSignedIn", { status: 401, body: {} }],
    ["tooManyRequests", { status: 429, body: {} }],
  ])("that fails with %s keeps the invite, says why, and can be tried again", async (code, answer) => {
    const r = await rigWith(A);
    r.fake.answerNext(answer);
    await r.lobby.cancelInvite(A.code);
    expect(state(r)).toMatchObject({ list: [A], cancelling: null, cancelRefusal: code });
    expect(part(r)).toContain(LOBBY_REFUSAL[code]);
    r.fake.answerNext({ status: 200, body: { ok: true } });
    r.fake.answerList(listed());
    await r.lobby.cancelInvite(A.code);
    expect(state(r)).toMatchObject({ list: [], cancelRefusal: null });
  });
});
