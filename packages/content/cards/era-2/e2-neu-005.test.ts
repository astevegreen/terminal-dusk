// e2-neu-005 Oil at $147 2008: one test for each way its effect can play out.
// SAE chooses. No: LIO 1, then SAE 1. Yes: one draw from the deck of the side that played the card: on 4 or more
// SAE 3, otherwise LIO 3.
import { describeCard } from "../../src/test/describeCard.ts";

describeCard("e2-neu-005", "Oil at $147 2008", [
  {
    it: "when SAE says no: LIO gets 1, then SAE 1, with no draw",
    yes: { sae: false },
    story: `
      points:lio:1
      points:sae:1
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when SAE says yes and the draw is 4: SAE gets 3",
    yes: { sae: true },
    draw: 4,
    story: `
      draw:lio:4
      points:sae:3
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when SAE says yes and the draw is 3: the price collapses and LIO gets 3",
    yes: { sae: true },
    draw: 3,
    story: `
      draw:lio:3
      points:lio:3
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when SAE plays it and says no",
    playedBy: "sae",
    yes: { sae: false },
    story: `
      points:lio:2
      points:lio:1
      points:sae:1
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when SAE plays it, says yes and the draw from SAE's deck is 4",
    playedBy: "sae",
    yes: { sae: true },
    draw: 4,
    story: `
      points:lio:2
      draw:sae:4
      points:sae:3
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when SAE plays it, says yes and the draw from SAE's deck is 3",
    playedBy: "sae",
    yes: { sae: true },
    draw: 3,
    story: `
      points:lio:2
      draw:sae:3
      points:lio:3
      points:lio:2
      points:sae:2
    `,
  },
  {
    // SAE's gamble, drawn from LIO's deck, is made for SAE: LIO's Resilient institutions, still unused, never redraws
    // its 1 (owner, 26 Nov 2026: "No redraw"; contingency-deck.md, "Whose bonuses apply"). A redraw would give 4.
    it: "when LIO plays it with Resilient institutions and SAE says yes: the 1 from LIO's deck stands",
    resilient: true,
    yes: { sae: true },
    draws: [1, 4],
    story: `
      draw:lio:1
      points:lio:3
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
]);
