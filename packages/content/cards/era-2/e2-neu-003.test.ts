// e2-neu-003 SARS 2003: both sides secretly choose whether to hide the outbreak (yes is hide), then one draw from the
// deck of the side that played the card. On 4 or more, the rival of a side that hid it gets 2, LIO's outbreak first.
// Then, LIO first, a side that hid it has +1 Ops for the turn and a side that didn't gets 1.
import { bothSidesAsked, describeCard, resilientBothAsked } from "../../src/test/describeCard.ts";
import type { CardCase } from "../../src/test/describeCard.ts";

// What follows the card in LIO's play: the rest of the turn, where a side that hid it spends 1 more.
const BOTH_HID = `
  mod:lio:+1
  mod:sae:+1
  points:sae:3
  points:lio:3
  points:sae:3
`;
const LIO_HID = `
  mod:lio:+1
  points:sae:1
  points:sae:2
  points:lio:3
  points:sae:2
`;
const SAE_HID = `
  points:lio:1
  mod:sae:+1
  points:sae:3
  points:lio:2
  points:sae:3
`;
const NEITHER_HID = `
  points:lio:1
  points:sae:1
  points:sae:2
  points:lio:2
  points:sae:2
`;

/** LIO's play with a draw of `draw`, keyed by the answers, LIO's first: a 4 or more pays each hider's rival 2. */
function stories(draw: number) {
  const paid = (lines: string): string => (draw >= 4 ? lines : "");
  return {
    yesYes: `draw:lio:${draw}\n ${paid("points:sae:2\n points:lio:2")} ${BOTH_HID}`,
    yesNo: `draw:lio:${draw}\n ${paid("points:sae:2")} ${LIO_HID}`,
    noYes: `draw:lio:${draw}\n ${paid("points:lio:2")} ${SAE_HID}`,
    noNo: `draw:lio:${draw} ${NEITHER_HID}`,
  };
}

const bySae = (it: string, yes: { lio: boolean; sae: boolean }, draw: number, story: string): CardCase => ({
  it: `when SAE plays it, ${it}, and the draw from SAE's deck is ${draw}`,
  playedBy: "sae",
  yes,
  draw,
  story,
});

describeCard("e2-neu-003", "SARS 2003", [
  ...bothSidesAsked(stories(4), 4),
  ...bothSidesAsked(stories(3), 3),
  bySae(
    "both hide it",
    { lio: true, sae: true },
    4,
    `
      points:lio:2
      draw:sae:4
      points:sae:2
      points:lio:2
      mod:lio:+1
      mod:sae:+1
      points:lio:3
      points:sae:3
    `,
  ),
  bySae(
    "both hide it",
    { lio: true, sae: true },
    3,
    `
      points:lio:2
      draw:sae:3
      mod:lio:+1
      mod:sae:+1
      points:lio:3
      points:sae:3
    `,
  ),
  bySae(
    "only LIO hides it",
    { lio: true, sae: false },
    4,
    `
      points:lio:2
      draw:sae:4
      points:sae:2
      mod:lio:+1
      points:sae:1
      points:lio:3
      points:sae:2
    `,
  ),
  bySae(
    "only SAE hides it",
    { lio: false, sae: true },
    4,
    `
      points:lio:2
      draw:sae:4
      points:lio:2
      points:lio:1
      mod:sae:+1
      points:lio:2
      points:sae:3
    `,
  ),
  // The one draw is LIO's own, so Resilient institutions covers it (#1201; docs/design/sides.md): a 1 stands when no
  // higher number brings LIO anything, and is redrawn when 4 or more would pay LIO, even if it pays SAE too.
  ...resilientBothAsked(stories(1), stories(4), 4, ["yesNo", "noNo"]),
  {
    it: "when SAE plays it with Resilient institutions and only SAE hides it: the 1 from SAE's deck stands",
    playedBy: "sae",
    resilient: true,
    yes: { lio: false, sae: true },
    draws: [1, 4],
    story: `
      points:lio:2
      draw:sae:1
      points:lio:1
      mod:sae:+1
      points:lio:2
      points:sae:3
    `,
  },
]);
