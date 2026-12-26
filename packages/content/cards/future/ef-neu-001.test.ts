// ef-neu-001 Open-Weight Model Leak: the playing side chooses whether to ship its AI model now. Yes: the rival gets 1
// point, then the playing side 3. No: draw from the playing side's deck. 4 or more: it gets 2 points. Otherwise the model
// leaks: the rival gets 1 point, then the playing side 2.
import { describeCard } from "../../src/test/describeCard.ts";

describeCard("ef-neu-001", "Open-Weight Model Leak", [
  {
    it: "when LIO ships it: SAE gets 1 point, then LIO 3",
    yes: { lio: true },
    story: `
      points:sae:1
      points:lio:3
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when LIO locks it down and draws 4: LIO gets 2 points",
    yes: { lio: false },
    draw: 4,
    story: `
      draw:lio:4
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when LIO locks it down and draws 3: it leaks, SAE gets 1 point, then LIO 2",
    yes: { lio: false },
    draw: 3,
    story: `
      draw:lio:3
      points:sae:1
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when LIO locks it down, LIO's Resilient institutions redraws LIO's 1",
    resilient: true,
    yes: { lio: false },
    draws: [1, 4],
    story: `
      draw:lio:1
      redraw:lio
      draw:lio:4
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when SAE ships it: LIO gets 1 point, then SAE 3",
    playedBy: "sae",
    yes: { sae: true },
    story: `
      points:lio:2
      points:lio:1
      points:sae:3
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when SAE locks it down and draws 4: SAE gets 2 points",
    playedBy: "sae",
    yes: { sae: false },
    draw: 4,
    story: `
      points:lio:2
      draw:sae:4
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when SAE locks it down and draws 3: it leaks, LIO gets 1 point, then SAE 2",
    playedBy: "sae",
    yes: { sae: false },
    draw: 3,
    story: `
      points:lio:2
      draw:sae:3
      points:lio:1
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
]);
