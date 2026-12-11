// The host's refusals give away nothing hidden (Tier 4 hidden information): every refusal a player can cause holds no
// seed, generator state or hidden card, and an answer naming a card the player does not hold is refused in the same
// words whether that card is in the rival's hand or in the draw pile, so a refusal never tells where a card is.
import { legalAnswers, SIDES } from "@terminal-dusk/engine";
import type { AnswerValue, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { hostArchive } from "./hostArchive.ts";
import { hostDeadline } from "./hostDeadline.ts";
import { hostSubmit } from "./hostSubmit.ts";
import { hostVoid } from "./hostVoid.ts";
import { NOW, ruleset } from "./test/match.ts";
import { accept, nextSide, started, submissionFor } from "./test/play.ts";
import { leaksFor } from "./test/secretLeaks.ts";
import type { HostError, HostOutcome, HostResult, Submission } from "./types.ts";

const errorOf = (outcome: HostOutcome): HostError => {
  if (outcome.ok) throw new Error("expected a refusal");
  return outcome.error;
};

const submit = (host: HostResult, submission: unknown, now = NOW + 1): HostError =>
  errorOf(hostSubmit(ruleset, host.record, host.secret, submission as Submission, now));

const archiveError = (host: HostResult): HostError => {
  const r = hostArchive(ruleset, host.record, host.secret);
  if (r.ok) throw new Error("expected a refusal");
  return r.error;
};

/** A refusal of each kind hostSubmit, hostDeadline, hostVoid and hostArchive give, on a game in play and on a finished one. */
function everyRefusal(): { host: HostResult; error: HostError }[] {
  const host = started();
  const side = nextSide(host);
  const good = submissionFor(host, side);
  const rival = SIDES.find((s) => s !== side)!;
  const over = accept(host, { player: host.record.players[side], resign: true }, NOW + 1);
  const errors: HostError[] = [
    submit(host, { ...good, player: "stranger" }),
    submit(host, good, NOW - 1),
    submit(host, { ...good, expectedSeq: host.record.seq + 1 }),
    submit(host, { ...good, decisionId: 7 }),
    submit(host, { ...good, decisionId: "no-such-decision" }),
    submit(host, { ...good, player: host.record.players[rival] }),
    submit(host, { ...good, value: { nonsense: true } }),
    errorOf(hostDeadline(ruleset, host.record, host.secret, NOW + 1)),
  ];
  return [
    ...errors.map((error) => ({ host, error })),
    { host: over, error: submit(over, { ...good, expectedSeq: over.record.seq }, NOW + 2) },
    { host, error: archiveError(host) },
    { host: over, error: archiveError({ ...over, secret: { ...over.secret, log: over.secret.log.slice(0, -1) } }) },
    { host: over, error: errorOf(hostVoid(over.record, over.secret, NOW + 2)) },
    { host: over, error: errorOf(hostDeadline(ruleset, over.record, over.secret, NOW + 2)) },
  ];
}

/** A legal answer of `side` that names one of its own hand cards, and that card; null when none does. */
function cardAnswer(host: HostResult, side: Side): { value: AnswerValue; card: string } | null {
  const hand = host.secret.state.private[side].hand;
  for (const value of legalAnswers(ruleset, host.secret.state, side)) {
    const text = JSON.stringify(value);
    const card = hand.find((c) => text.includes(JSON.stringify(c)));
    if (card !== undefined) return { value, card };
  }
  return null;
}

/** `value` with `from` swapped for `to` wherever it is named. */
const swapped = (value: AnswerValue, from: string, to: string): AnswerValue =>
  JSON.parse(JSON.stringify(value).replaceAll(JSON.stringify(from), JSON.stringify(to))) as AnswerValue;

describe("host refusals: nothing hidden in the words", () => {
  it("no refusal holds the seed, the generator state or a card hidden from anyone", () => {
    const refusals = everyRefusal();
    expect(new Set(refusals.map((r) => r.error.code))).toEqual(
      new Set([
        "notPlayer",
        "invalidTime",
        "staleSeq",
        "illegalAnswer",
        "unknownDecision",
        "wrongSide",
        "notDue",
        "gameOver",
        "gameNotOver",
        "verifyFailed",
      ]),
    );
    for (const { host, error } of refusals) {
      expect(leaksFor(JSON.stringify(error), host.secret, "spectator"), error.code).toEqual([]);
    }
  });

  it("an answer naming the rival's hand card and one naming a draw pile card get the same refusal", () => {
    let host = started();
    // The first step where the side to answer can name one of its own cards.
    let i = 1;
    while (cardAnswer(host, nextSide(host)) === null) {
      host = accept(host, submissionFor(host, nextSide(host)), NOW + i);
      i += 1;
    }
    const side = nextSide(host);
    const { value, card } = cardAnswer(host, side)!;
    const rivalCard = host.secret.state.private[SIDES.find((s) => s !== side)!].hand[0];
    const pileCard = host.secret.state.secret.deck[0];
    expect(rivalCard).toBeDefined();
    expect(pileCard).toBeDefined();
    const base = submissionFor(host, side);
    const asking = (named: string): HostError =>
      submit(host, { ...base, value: swapped(value, card, named) }, NOW + 10_000);
    const fromRival = asking(rivalCard!);
    expect(fromRival).toEqual(asking(pileCard!));
    expect(fromRival).toEqual(asking("no-such-card"));
  });
});
