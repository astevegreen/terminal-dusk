// The online game screen drawn from real online game snapshots (A9a's session on the fake Supabase, fake
// timers): the turn line, the deadline line, the board through GameScreen, answering only on your move, a
// refusal, Back, and the screen changing when the rival moves.
// (The deadline line, Back, secrets, the signed-out alert and the rating line are in OnlineGameView.deadline.test.tsx;
// the shared helpers are test/onlineGameViewKit.tsx.)
import { describe, expect, it } from "vitest";
import { SENDING_TEXT } from "../game/turnCues.ts";
import { refusalLine } from "../refusalText.ts";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { nextMove } from "../transport/test/remoteGame.ts";
import { LOADING_SNAPSHOT } from "./OnlineGameScreen.tsx";
import { OnlineGameView } from "./OnlineGameView.tsx";
import type { OnlineGameActions } from "./OnlineGameView.tsx";
import { play, poll } from "./test/onlineRig.ts";
import { gameScreenIn, page, shown, started, turnLine, view, withStatus } from "./test/onlineGameViewKit.tsx";
import { treeOf } from "./test/screenTree.ts";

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
  it("says the move is being sent while the server has not taken it, and not once it has", async () => {
    const r = await started();
    const s = r.game.getSnapshot();
    expect(page(s, r.game)).not.toContain(SENDING_TEXT);
    const sending = page({ ...s, answering: true }, r.game);
    expect(sending).toContain(SENDING_TEXT);
    // The rival's turn is not a move of ours on its way.
    await play(r);
    expect(r.game.getSnapshot().turn).toBe("rival");
    expect(page({ ...r.game.getSnapshot(), answering: true }, r.game)).not.toContain(SENDING_TEXT);
  });
  it("shows a refused answer", async () => {
    const r = await started();
    const { args } = nextMove(r.fake.current());
    r.fake.commit(nextMove(r.fake.current()).submission); // the server moves on before this client's answer lands
    await r.game.answer(args.value);
    const s = r.game.getSnapshot();
    expect(s.refusal).not.toBeNull();
    expect(shown(s, r.game)!.props.refusal).toBe(s.refusal!.code);
    expect(page(s)).toContain(`<output role="alert">${refusalLine(s.refusal!.code)}</output>`);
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
