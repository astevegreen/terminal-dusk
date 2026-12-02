// The online game screen, the second half: the deadline line and its Details entry, Back, secrets, the signed-out
// alert and the rating change line. The turn line, loading and the board are in OnlineGameView.test.tsx; the shared
// helpers are test/onlineGameViewKit.tsx.
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { settle } from "../transport/test/remoteGame.ts";
import type { OnlineGameSnapshot } from "./onlineGame.ts";
import type { RatingChange } from "./ratingText.ts";
import { LOADING_SNAPSHOT } from "./OnlineGameScreen.tsx";
import { OnlineGameView } from "./OnlineGameView.tsx";
import type { OnlineGameActions } from "./OnlineGameView.tsx";
import { NOW, clockWith, play, poll } from "./test/onlineRig.ts";
import { DAY, HOUR, page, shown, started, turnLine, view, withStatus } from "./test/onlineGameViewKit.tsx";
import { button, treeOf } from "./test/screenTree.ts";

describe("the deadline line", () => {
  const lineOf = (out: string): string | null => {
    const m = />Back<\/button><p>[^<]*<\/p><p>([^<]*)<\/p>/.exec(out);
    return m ? m[1]! : null;
  };
  it("says how long the waiting side has, with the extra deadline still to come", async () => {
    const r = await started("alice", clockWith({ lio: NOW + 2 * DAY + 4 * HOUR, sae: null }));
    expect(lineOf(page(r.game.getSnapshot()))).toBe("2 days 4 hours left, then one extra deadline");
  });
  it("leaves the extra deadline out under loss on time", async () => {
    const r = await started("alice", clockWith({ lio: NOW + DAY + HOUR, sae: null }, "lossOnTime"));
    expect(lineOf(page(r.game.getSnapshot()))).toBe("1 day 1 hour left");
  });
  it("says time is up, with no extra deadline, once the deadline has passed", async () => {
    const r = await started("alice", clockWith({ lio: NOW - 1, sae: null }));
    expect(lineOf(page(r.game.getSnapshot()))).toBe("time is up");
  });
  it("is left out when the deadline is null or the game is over", async () => {
    const r = await started();
    expect(r.game.getSnapshot().deadline).toBeNull();
    expect(lineOf(page(r.game.getSnapshot()))).toBeNull();
    const timed = await started("alice", clockWith({ lio: NOW + DAY, sae: null }));
    const over = withStatus(timed.game.getSnapshot(), { kind: "over", winner: "lio", reason: "x" });
    expect(over.deadline).not.toBeNull();
    expect(lineOf(page(over))).toBeNull();
  });
});

describe("the deadline in Details (#504)", () => {
  const detailOf = (snapshot: OnlineGameSnapshot): string | null => {
    const extra = shown(snapshot, null)?.props.extraDetails;
    if (extra === undefined || extra === null) return null;
    return (
      /<p data-testid="deadline-detail">([^<]*)<\/p>/
        .exec(renderToString(<>{extra}</>))?.[1]
        ?.replaceAll("&#x27;", "'") ?? null
    );
  };
  it("shows the whole deadline, whose it is and the extra deadline still to come", async () => {
    const r = await started("alice", clockWith({ lio: NOW + 2 * DAY + 4 * HOUR, sae: null }));
    expect(detailOf(r.game.getSnapshot())).toBe("Your deadline: 2 days 4 hours left, then one extra deadline");
  });
  it("names the other side when the deadline is theirs, from the frame's viewer", async () => {
    const snapshot = (await started("alice", clockWith({ lio: NOW + DAY, sae: null }))).game.getSnapshot();
    const theirs = { ...snapshot, deadline: { ...snapshot.deadline!, side: "sae" as const } };
    expect(detailOf(theirs)).toBe("SAE's deadline: 1 day left, then one extra deadline");
  });
  it("is left out when the deadline is null or the game is over", async () => {
    const r = await started();
    expect(detailOf(r.game.getSnapshot())).toBeNull();
    const timed = await started("alice", clockWith({ lio: NOW + DAY, sae: null }));
    expect(detailOf(withStatus(timed.game.getSnapshot(), { kind: "over", winner: "lio", reason: "x" }))).toBeNull();
  });
});

describe("Back", () => {
  it("is 44 px, closes the session and goes back", async () => {
    const r = await started();
    const calls = { closed: 0, back: 0 };
    const game: OnlineGameActions = { answer: () => Promise.resolve(), close: () => void calls.closed++ };
    expect(page(r.game.getSnapshot())).toMatch(/<button[^>]*min-width:44px[^>]*>Back<\/button>/);
    button(treeOf(view(r.game.getSnapshot(), game, calls)), "Back").press();
    expect(calls).toEqual({ closed: 1, back: 1 });
  });
  it("closes the real session, so it polls no more", async () => {
    const r = await started();
    button(treeOf(view(r.game.getSnapshot(), r.game)), "Back").press();
    const sent = r.sent.length;
    r.timers.fire();
    await settle();
    expect(r.sent).toHaveLength(sent);
  });
  it("still goes back while loading, with no session yet", () => {
    const calls = { closed: 0, back: 0 };
    button(treeOf(view(LOADING_SNAPSHOT, null, calls)), "Back").press();
    expect(calls.back).toBe(1);
  });
});

describe("secrets", () => {
  it("no rendered page contains a token", async () => {
    const r = await started("alice", clockWith({ lio: NOW + DAY, sae: NOW + DAY }));
    const pages = [page(r.game.getSnapshot())];
    r.game.subscribe(() => pages.push(page(r.game.getSnapshot())));
    await play(r);
    await play(r);
    expect(pages.length).toBeGreaterThan(2);
    for (const out of pages) for (const token of ["token-alice", "token-bob"]) expect(out).not.toContain(token);
  });
});

describe("signed out (#536)", () => {
  const alert = (out: string): string | undefined => /<p role="alert">([^<]*)<\/p>/.exec(out)?.[1];
  const SIGNED_OUT = "You are signed out. Sign in again, then try again.";

  it("shows the signed-out alert in the thin banner while polls are refused, and not once a read succeeds", async () => {
    const r = await started();
    expect(alert(page(r.game.getSnapshot()))).toBeUndefined();
    r.fake.failNext(401);
    await poll(r);
    r.fake.failNext(401);
    await poll(r);
    const out = page(r.game.getSnapshot());
    expect(alert(out)).toBe(SIGNED_OUT);
    expect(/<section[^>]*data-testid="prompt"[^]*?<\/section>/.exec(out)?.[0]).toContain(SIGNED_OUT);
    expect(turnLine(out)).toBe("Your move");
    await play(r);
    expect(alert(page(r.game.getSnapshot()))).toBeUndefined();
  });

  it("shows the alert while the game is still loading", () => {
    const out = page({ ...LOADING_SNAPSHOT, signedOut: true });
    expect(alert(out)).toBe(SIGNED_OUT);
    expect(turnLine(out)).toBe("Loading the game");
  });
});

describe("the rating change line on the result screen", () => {
  const over = async () =>
    withStatus((await started()).game.getSnapshot(), { kind: "over", winner: "lio", reason: "x" });
  const render = (snapshot: OnlineGameSnapshot, ratingChange?: RatingChange): string =>
    renderToString(
      <OnlineGameView
        snapshot={snapshot}
        game={null}
        label={cardName}
        question={cardQuestion}
        affiliation={cardAffiliation}
        ratingChange={ratingChange}
        onBack={() => {}}
      />,
    ).replaceAll("<!-- -->", "");
  it("shows 1512, up 12 after a ranked game is over", async () => {
    expect(render(await over(), { kind: "changed", after: 1512, change: 12 })).toContain("Rating: 1512, up 12");
  });
  it("says the rating has not updated yet, with no number, while the row is old", async () => {
    const out = render(await over(), { kind: "waiting" });
    expect(out).toContain("Your rating has not updated yet");
    expect(out).not.toContain("up ");
  });
  it("shows nothing for an unranked game, or while the game is on", async () => {
    expect(render(await over(), { kind: "none" })).not.toContain("rating-change");
    expect(render(await over())).not.toContain("rating-change");
    const live = (await started()).game.getSnapshot();
    expect(render(live, { kind: "changed", after: 1512, change: 12 })).not.toContain("rating-change");
  });
});
