// The online game screen drawn from real online game snapshots (A9a's session on the fake Supabase, fake
// timers): the turn line, the deadline line, the board through GameScreen, answering only on your move, a
// refusal, Back, and the screen changing when the rival moves.
import { isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Frame } from "@terminal-dusk/host";
import { GameScreen } from "../game/GameScreen.tsx";
import type { GameScreenProps } from "../game/GameScreen.tsx";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { nextMove, settle } from "../transport/test/remoteGame.ts";
import type { OnlineGameSnapshot } from "./onlineGame.ts";
import type { RatingChange } from "./ratingText.ts";
import { LOADING_SNAPSHOT } from "./OnlineGameScreen.tsx";
import { OnlineGameView } from "./OnlineGameView.tsx";
import type { OnlineGameActions } from "./OnlineGameView.tsx";
import { NOW, clockWith, onlineRig, play, poll } from "./test/onlineRig.ts";
import { button, treeOf } from "./test/screenTree.ts";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

type Calls = { closed: number; back: number };

const view = (snapshot: OnlineGameSnapshot, game: OnlineGameActions | null, calls?: Calls) => (
  <OnlineGameView
    snapshot={snapshot}
    game={game}
    label={cardName}
    question={cardQuestion}
    affiliation={cardAffiliation}
    onBack={() => {
      if (calls) calls.back++;
    }}
  />
);
const page = (snapshot: OnlineGameSnapshot, game: OnlineGameActions | null = null): string =>
  renderToString(view(snapshot, game));
/** The turn line: a role=status line while loading, and in a game the first line after Back in the menu (#770). */
const turnLine = (out: string): string | undefined =>
  (/<p role="status">([^<]*)<\/p>/.exec(out) ?? />Back<\/button><p>([^<]*)<\/p>/.exec(out))?.[1];

/** The GameScreen element the view returns, found without calling any component, or null. */
function gameScreenIn(node: ReactNode): ReactElement<GameScreenProps> | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = gameScreenIn(child);
      if (found) return found;
    }
    return null;
  }
  if (!isValidElement(node)) return null;
  if (node.type === GameScreen) return node as ReactElement<GameScreenProps>;
  return gameScreenIn((node.props as { children?: ReactNode }).children);
}
const shown = (snapshot: OnlineGameSnapshot, game: OnlineGameActions | null) =>
  gameScreenIn(
    OnlineGameView({
      snapshot,
      game,
      label: cardName,
      question: cardQuestion,
      affiliation: cardAffiliation,
      onBack: () => {},
    }),
  );

const started = async (player = "alice", clock = clockWith({ lio: null, sae: null })) => {
  const r = onlineRig(player, { clock });
  await settle();
  return r;
};
const withStatus = (s: OnlineGameSnapshot, status: unknown): OnlineGameSnapshot => {
  const frame = s.frame!;
  const pub = { ...frame.view.public, status, pending: [] };
  return { ...s, turn: "over", frame: { ...frame, decision: null, view: { ...frame.view, public: pub } } as Frame };
};

describe("the turn line", () => {
  it("says Your move on your move", async () => {
    const r = await started();
    expect(r.game.getSnapshot().turn).toBe("mine");
    expect(turnLine(page(r.game.getSnapshot()))).toBe("Your move");
  });
  it("says Waiting for SAE while LIO waits on the rival, and Waiting for LIO for SAE", async () => {
    const r = await started();
    await play(r);
    expect(r.game.getSnapshot().turn).toBe("rival");
    expect(turnLine(page(r.game.getSnapshot()))).toBe("Waiting for SAE");
    const bob = await started("bob");
    await play(bob); // alice's card choice
    await play(bob); // bob's; now alice is waited on
    expect(bob.game.getSnapshot().turn).toBe("rival");
    expect(turnLine(page(bob.game.getSnapshot()))).toBe("Waiting for LIO");
  });
  it("says You won, You lost or Draw once the game is over", async () => {
    const r = await started();
    r.fake.commit({ player: "bob", resign: true });
    await poll(r);
    expect(r.game.getSnapshot().turn).toBe("over");
    expect(turnLine(page(r.game.getSnapshot()))).toBe("You won");
    const bob = await started("bob");
    bob.fake.commit({ player: "bob", resign: true });
    await poll(bob);
    expect(turnLine(page(bob.game.getSnapshot()))).toBe("You lost");
    const draw = withStatus(r.game.getSnapshot(), { kind: "over", winner: null, reason: "turnLimitReached" });
    expect(turnLine(page(draw))).toBe("Draw");
  });
  it("says Loading the game before the first frame, in a role=status element", () => {
    expect(page(LOADING_SNAPSHOT)).toContain('<p role="status">Loading the game</p>');
  });
  it("is in the strip's menu in a game, where the strip's own line is the one that announces changes", async () => {
    const out = page((await started()).game.getSnapshot());
    expect(out).toMatch(/class="game-menu-body"[^>]*>.*?>Back<\/button><p>Your move<\/p>/);
    expect(out.match(/role="status"|<output[ >]/g)).toHaveLength(1);
  });
});

describe("loading", () => {
  it("shows only the turn line and Back, never GameScreen", () => {
    expect(shown(LOADING_SNAPSHOT, null)).toBeNull();
    const out = page(LOADING_SNAPSHOT);
    expect(out).not.toMatch(/class="game[ "]/);
    expect(treeOf(view(LOADING_SNAPSHOT, null)).buttons.map((b) => b.text)).toEqual(["Back"]);
  });
  it("shows no GameScreen while turn is loading even with a frame", async () => {
    const r = await started();
    const s = { ...r.game.getSnapshot(), turn: "loading" as const };
    expect(shown(s, r.game)).toBeNull();
    expect(turnLine(page(s))).toBe("Loading the game");
  });
});

describe("card rules text (#417)", () => {
  const rules = (card: string): string | undefined => `RULES-OF-${card}`;
  it("is handed to GameScreen, so the hand shows each card's rules", async () => {
    const r = await started();
    await play(r);
    const s = r.game.getSnapshot();
    const el = gameScreenIn(
      OnlineGameView({
        snapshot: s,
        game: r.game,
        label: cardName,
        question: cardQuestion,
        affiliation: cardAffiliation,
        rules,
        onBack: () => {},
      }),
    );
    expect(el!.props.rules).toBe(rules);
    expect(shown(s, r.game)!.props.rules).toBeUndefined();
  });
});

describe("the board", () => {
  it("is drawn through GameScreen with the session's log, era and frame, and the game's label and question", async () => {
    const r = await started();
    await play(r);
    const s = r.game.getSnapshot();
    const props = shown(s, r.game)!.props;
    expect(props.frame).toBe(s.frame);
    expect(props.log).toBe(s.log);
    expect(props.era).toBe(s.era);
    expect(props.label).toBe(cardName);
    expect(props.question).toBe(cardQuestion);
    // The online rig's game has no map, so the board carries the no-map class (#412).
    expect(page(s)).toContain('<div class="game game-no-map" data-theme="terminal">');
  });
  it("passes onAnswer only on your move, and it answers through the session", async () => {
    const r = await started();
    expect(shown(r.game.getSnapshot(), r.game)!.props.onAnswer).toBeTypeOf("function");
    const answered: unknown[] = [];
    const spy: OnlineGameActions = { answer: (v) => (answered.push(v), Promise.resolve()), close: () => {} };
    shown(r.game.getSnapshot(), spy)!.props.onAnswer!("x" as never);
    expect(answered).toEqual(["x"]);
    await play(r);
    expect(r.game.getSnapshot().turn).toBe("rival");
    expect(shown(r.game.getSnapshot(), r.game)!.props.onAnswer).toBeUndefined();
    r.fake.commit({ player: "bob", resign: true });
    await poll(r);
    expect(shown(r.game.getSnapshot(), r.game)!.props.onAnswer).toBeUndefined();
  });
  it("shows a refused answer", async () => {
    const r = await started();
    const { args } = nextMove(r.fake.current());
    r.fake.commit(nextMove(r.fake.current()).submission); // the server moves on before this client's answer lands
    await r.game.answer(args.value);
    const s = r.game.getSnapshot();
    expect(s.refusal).not.toBeNull();
    expect(shown(s, r.game)!.props.refusal).toBe(s.refusal!.code);
    expect(page(s)).toContain(`<output role="alert">Refused: ${s.refusal!.code}</output>`);
  });
  it("changes when the session delivers the rival's move", async () => {
    const r = await started();
    await play(r);
    const before = page(r.game.getSnapshot());
    expect(turnLine(before)).toBe("Waiting for SAE");
    await play(r); // bob's move, seen on the next poll
    const after = page(r.game.getSnapshot());
    expect(turnLine(after)).toBe("Your move");
    expect(after).not.toBe(before);
    expect(shown(r.game.getSnapshot(), r.game)!.props.frame.seq).toBe(2);
  });
});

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
