// A discard from the rival's shown hand, on the decision card (#776): the cards the viewer was shown are chips; the
// player taps as many as the decision asks for (tapping a marked one unmarks it), then Discard sends the one answer
// with those cards. One card on the screen however many sets there are. It keeps the marks in local state, so it is
// memo-wrapped like the other stateful parts of the game screen: the hook-free test walkers step over it. Marks start
// again with each decision, as the prompt is keyed by the decision's id on the game screen.
import type { AnswerValue, CardId, Decision } from "@terminal-dusk/engine";
import type { Unavailable } from "@terminal-dusk/host";
import { memo, useState } from "react";
import type { ReactNode } from "react";
import { BUTTON_STYLE, DecisionCard, questionIdOf } from "./promptChoices.tsx";

type Props = Readonly<{
  decision: Decision;
  question: string;
  count: number;
  /** The rival's cards the viewer has been shown. */
  cards: readonly CardId[];
  label: (card: CardId) => string;
  onAnswer: (value: AnswerValue) => void;
  unavailable?: Unavailable | undefined;
  asking?: ReactNode;
}>;

function RivalDiscardInner({ decision, question, count, cards, label, onAnswer, unavailable, asking }: Props) {
  const [marked, setMarked] = useState<readonly number[]>([]);
  const toggle = (i: number): void =>
    setMarked((now) => {
      if (now.includes(i)) return now.filter((m) => m !== i);
      return now.length < count ? [...now, i] : now;
    });
  const chosen = cards.filter((_, i) => marked.includes(i));
  const answer: AnswerValue = { kind: "discardCards", cards: chosen };
  const ready = chosen.length === count && (unavailable?.(answer) ?? null) === null;
  return (
    <DecisionCard questionId={questionIdOf(decision)} question={question} asking={asking} big>
      <div className="decision-chips">
        {cards.map((card, i) => (
          <button
            key={`${card}-${i}`}
            type="button"
            className="decision-chip"
            style={BUTTON_STYLE}
            aria-pressed={marked.includes(i)}
            onClick={() => toggle(i)}
          >
            {label(card)}
          </button>
        ))}
      </div>
      <p className="decision-chips-count" aria-live="polite">{`${chosen.length} of ${count} marked`}</p>
      <div className="decision-halves decision-send">
        <button type="button" style={BUTTON_STYLE} data-half="yes" disabled={!ready} onClick={() => onAnswer(answer)}>
          Discard
        </button>
      </div>
    </DecisionCard>
  );
}

/** Memo-wrapped: the test walkers step over it, and the DOM tests tap its chips and Discard. */
export const RivalDiscard = memo(RivalDiscardInner);
