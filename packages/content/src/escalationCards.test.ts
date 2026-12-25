// R18b (#345) and #1106: the twenty-one cards that move Escalation by 1 (map-and-points.md, "Cards that move it"), on top of
// what each already does. Owner's answer to the placement question: P2 with B1. The move is the effect's last
// step (P2), outside every choice and draw (B1); the only exception then was Test Ban Treaty, whose move is the last
// step of the branch already decided, when both ratify. The new Era 2 cards (#1106) keep their approved order: ABM
// Treaty Withdrawal raises it first when LIO leaves and LIO played the card, and lowers it last when LIO stays;
// Article 5 Invoked lowers it first when SAE offers help, and Cedar Revolution and India-US Nuclear Deal lower it last,
// only on SAE's "no" (Libya Disarms no longer moves it); Mumbai Attacks lowers it only when both sides send an envoy,
// before either side's own step. The new Era 1 cards (#1106) say where their move sits:
// Budapest Memorandum lowers it only when SAE honours the assurances; Taiwan Strait Crisis raises it first; Korean Nuclear Crisis lowers it on a deal and
// raises it without one; Embassy Bombings records its tag after raising it; Desert Storm Coalition raises it before
// its slowing of SAE; Second Chechen War raises it before its tag; Oslo Accords lowers it only when SAE does not back the spoilers.
// North Korean Nuclear Test raises it before its draw, in its approved order, as Invasion of Iraq raises it before its
// spend; PEPFAR lowers it last, only when SAE joins the effort. The new Era 3 cards (#1106): Paris Agreement lowers it
// first when LIO stays in, and October 7 and Gaza lowers it last when both sides press for a ceasefire. Full-Scale
// Invasion raises it first; Annexation of Crimea no longer moves it. Iran Nuclear Deal lowers it first when LIO keeps
// the deal. Hypersonics on Parade has left the deck (#1106).
import type { Step } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { FIRST_DECK_CARDS } from "./firstDeckRules.ts";

const RAISE = [
  "e1-lio-006", // Desert Storm Coalition (before its slowing of SAE)
  "e1-sae-004", // Second Chechen War (before its tag)
  "e1-sae-007", // Taiwan Strait Crisis (its first step)
  "e1-neu-011", // Embassy Bombings (before its tag)
  "e2-sae-001", // Invasion of Iraq
  "e2-sae-007", // North Korean Nuclear Test
  "e3-sae-004", // Full-Scale Invasion (its first step)
];
const LOWER = [
  "e1-lio-002", // Budapest Memorandum
  "e1-lio-013", // Oslo Accords (only if SAE does not back the spoilers)
  "e1-neu-004", // Test Ban Treaty (only if both sides ratify)
  "e2-lio-010", // PEPFAR (only if SAE joins the effort)
  "e2-lio-002", // Article 5 Invoked (only if SAE offers help, as that branch's first step)
  "e2-lio-011", // Cedar Revolution (only if SAE does not back the old order)
  "e2-lio-013", // India-US Nuclear Deal (only if SAE does not build reactors for Pakistan)
  "e1-neu-009", // Srebrenica and Dayton
  "e2-neu-009", // Mumbai Attacks (only if both sides send an envoy)
  "e3-neu-003", // Paris Agreement (only if LIO stays in, as that branch's first step)
  "e3-neu-009", // October 7 and Gaza (only if both sides press)
  "e3-lio-018", // Iran Nuclear Deal (only if LIO keeps the deal, as that branch's first step)
];
/** Korean Nuclear Crisis moves it either way, one move in each answer; its own test below says where. */
const EITHER_WAY = "e1-sae-014";
/** ABM Treaty Withdrawal moves it either way too: up when LIO leaves its own card's treaty, down when LIO stays. */
const ABM = "e2-lio-004";
/** The cards whose move is a step of the whole effect but not the last one, by where that step stands. */
const ELSEWHERE: Readonly<Record<string, number>> = {
  "e1-sae-004": -2,
  "e1-sae-007": 0,
  "e1-neu-011": -2,
  "e1-lio-006": -2,
  "e2-sae-001": 1,
  "e2-sae-007": 1,
  "e3-sae-004": 0,
};
/** The cards whose move is a step of one branch, not of the whole effect; each has its own test below. */
const IN_A_BRANCH = [
  "e1-lio-002",
  "e1-lio-013",
  "e1-neu-004",
  "e2-lio-002",
  "e2-lio-010",
  "e2-lio-011",
  "e2-lio-013",
  "e2-neu-009",
  "e3-neu-003",
  "e3-neu-009",
  "e3-lio-018",
];

/** Every escalate step in a block, at any depth: in if branches, forEach bodies and trigger reactions too. */
function escalates(steps: readonly Step[]): Step[] {
  return steps.flatMap((step): Step[] => {
    switch (step.op) {
      case "escalate":
        return [step];
      case "if":
        return [...escalates(step.then), ...escalates(step.else ?? [])];
      case "trigger":
        return escalates(step.do);
      default:
        return "do" in step && Array.isArray(step.do) ? escalates(step.do as Step[]) : [];
    }
  });
}

const card = (id: string) => FIRST_DECK_CARDS.find((c) => c.id === id)!;
const effect = (id: string) => card(id).effect as readonly Step[];

/** The cards whose move is the effect's last step. */
const LAST = [...RAISE, ...LOWER].filter((id) => !IN_A_BRANCH.includes(id) && !(id in ELSEWHERE));

describe("the twenty-one cards that move Escalation", () => {
  it("are found in the deck: seven raise, twelve lower and two do either", () => {
    for (const id of [...RAISE, ...LOWER, EITHER_WAY, ABM]) expect(card(id)).toBeDefined();
    expect(RAISE).toHaveLength(7);
    expect(LOWER).toHaveLength(12);
  });

  it("each has exactly one escalate step: by 1 for a raise, by -1 for a lower", () => {
    for (const id of RAISE) expect(escalates(effect(id))).toEqual([{ op: "escalate", by: 1 }]);
    for (const id of LOWER) expect(escalates(effect(id))).toEqual([{ op: "escalate", by: -1 }]);
  });

  it("no other card moves Escalation", () => {
    const moving = FIRST_DECK_CARDS.filter((c) => escalates(c.effect as readonly Step[]).length > 0).map((c) => c.id);
    expect([...moving].sort()).toEqual([...RAISE, ...LOWER, EITHER_WAY, ABM].sort());
  });

  it("P2 with B1: the move is the effect's last step, outside every choice and draw", () => {
    for (const id of LAST) expect(effect(id).at(-1)).toEqual(escalates(effect(id))[0]);
  });

  it("Taiwan Strait Crisis and Full-Scale Invasion raise it first; the Chechen War, the Bombings, Desert Storm, Iraq and the Test before later steps", () => {
    for (const [id, at] of Object.entries(ELSEWHERE)) {
      expect(effect(id).at(at), id).toEqual({ op: "escalate", by: 1 });
    }
    for (const id of ["e1-sae-004", "e1-neu-011"]) {
      expect(effect(id).at(-1), id).toMatchObject({ op: "marker", lasting: true });
    }
    expect(effect("e1-lio-006").at(-1)).toMatchObject({ op: "if", cond: { op: "playedBy", side: "lio" } });
    expect(effect("e2-sae-001").at(2)).toMatchObject({ op: "if", cond: { op: "playedBy", side: "lio" } });
    expect(effect("e2-sae-007").at(2)).toMatchObject({ op: "drawContingency" });
  });

  it("Korean Nuclear Crisis lowers it at the end of its deal and raises it, before its tag, without one", () => {
    const deal = effect(EITHER_WAY).at(-1);
    if (deal?.op !== "if") throw new Error("Korean Nuclear Crisis's last step should be an if.");
    expect(escalates(effect(EITHER_WAY))).toEqual([
      { op: "escalate", by: -1 },
      { op: "escalate", by: 1 },
    ]);
    expect(deal.then.at(-1)).toEqual({ op: "escalate", by: -1 });
    expect(deal.else?.at(-2)).toEqual({ op: "escalate", by: 1 });
  });

  it("Test Ban Treaty lowers it as the last step of its both-ratify branch only", () => {
    const [, lioRatifies] = effect("e1-neu-004");
    if (lioRatifies?.op !== "if") throw new Error("Test Ban Treaty's second step should be an if.");
    const [saeRatifies] = lioRatifies.then;
    if (saeRatifies?.op !== "if") throw new Error("Test Ban Treaty's yes branch should start with an if.");
    expect(saeRatifies.then.at(-1)).toEqual({ op: "escalate", by: -1 });
  });

  it("Mumbai Attacks lowers it in its both-send-an-envoy branch only", () => {
    const [, lioSends] = effect("e2-neu-009");
    if (lioSends?.op !== "if") throw new Error("Mumbai Attacks' second step should be an if.");
    expect(lioSends.else).toBeUndefined();
    const [saeSends] = lioSends.then;
    if (saeSends?.op !== "if") throw new Error("Mumbai Attacks' yes branch should start with an if.");
    expect(saeSends.then).toEqual([{ op: "escalate", by: -1 }]);
    expect(card("e2-neu-009").text.rules).toContain("If LIO says yes, (if SAE says yes, lower Escalation by 1). ");
  });

  it("Paris Agreement lowers it as the first step of its stay-in branch only", () => {
    const stays = effect("e3-neu-003").at(-1);
    if (stays?.op !== "if") throw new Error("Paris Agreement's last step should be an if.");
    expect(stays.then[0]).toEqual({ op: "escalate", by: -1 });
    expect(card("e3-neu-003").text.rules).toContain("If yes, lower Escalation by 1, then ");
  });

  it("October 7 and Gaza lowers it in its both-press branch only", () => {
    const saePresses = effect("e3-neu-009").at(-1);
    if (saePresses?.op !== "if") throw new Error("October 7 and Gaza's last step should be an if.");
    const lioPressesToo = saePresses.then.at(-1);
    if (lioPressesToo?.op !== "if") throw new Error("October 7 and Gaza's press branch should end with an if.");
    expect(lioPressesToo.cond).toMatchObject({ op: "yes", side: "lio" });
    expect(lioPressesToo.then).toEqual([{ op: "escalate", by: -1 }]);
    expect(lioPressesToo.else).toBeUndefined();
    expect(card("e3-neu-009").text.rules).toContain("(if LIO says yes, lower Escalation by 1)");
  });

  it("Iran Nuclear Deal lowers it as the first step of its keep-the-deal branch only", () => {
    const keeps = effect("e3-lio-018").at(-1);
    if (keeps?.op !== "if") throw new Error("Iran Nuclear Deal's last step should be an if.");
    expect(keeps.then[0]).toEqual({ op: "escalate", by: -1 });
    expect(escalates(keeps.else ?? [])).toEqual([]);
    expect(card("e3-lio-018").text.rules).toContain("If yes, lower Escalation by 1, then ");
  });

  it("Budapest Memorandum lowers it as the last step of its honour-the-assurances branch only", () => {
    const honours = effect("e1-lio-002").at(-1);
    if (honours?.op !== "if") throw new Error("Budapest Memorandum's last step should be an if.");
    expect(honours.then.at(-1)).toEqual({ op: "escalate", by: -1 });
  });

  it("Oslo Accords lowers it as the only step of its no-spoilers branch", () => {
    const spoilers = effect("e1-lio-013").at(-1);
    if (spoilers?.op !== "if") throw new Error("Oslo Accords' last step should be an if.");
    expect(spoilers.else).toEqual([{ op: "escalate", by: -1 }]);
    expect(card("e1-lio-013").text.rules).toMatch(/if no, lower Escalation by 1\.$/);
  });

  it("ABM Treaty Withdrawal raises it first for LIO's own card when LIO leaves, and lowers it last when LIO stays", () => {
    const answered = effect(ABM).at(-1);
    if (answered?.op !== "if") throw new Error("ABM Treaty Withdrawal's last step should be an if.");
    expect(escalates(effect(ABM))).toEqual([
      { op: "escalate", by: 1 },
      { op: "escalate", by: -1 },
    ]);
    expect(answered.then[0]).toEqual({
      op: "if",
      cond: { op: "playedBy", side: "lio" },
      then: [{ op: "escalate", by: 1 }],
    });
    expect(answered.else?.at(-1)).toEqual({ op: "escalate", by: -1 });
  });

  it("ABM Treaty Withdrawal says each move under its own answer in its rules text", () => {
    const rules = card(ABM).text.rules;
    expect(rules).toMatch(
      /If yes, raise Escalation by 1 if LIO played this card, [^;]*; if no, [^.]*, then lower Escalation by 1\.$/,
    );
    expect(rules.match(/Escalation/g)).toHaveLength(2);
  });

  it("Article 5 Invoked lowers it as the first step of its offer-help branch only", () => {
    const offers = effect("e2-lio-002").at(-1);
    if (offers?.op !== "if") throw new Error("Article 5 Invoked's last step should be an if.");
    expect(offers.then[0]).toEqual({ op: "escalate", by: -1 });
    expect(card("e2-lio-002").text.rules).toContain("If yes, lower Escalation by 1, then ");
  });

  it("Cedar Revolution lowers it as the only step of its no-backing branch", () => {
    const backs = effect("e2-lio-011").at(-1);
    if (backs?.op !== "if") throw new Error("Cedar Revolution's last step should be an if.");
    expect(backs.else).toEqual([{ op: "escalate", by: -1 }]);
    expect(card("e2-lio-011").text.rules).toMatch(/if no, lower Escalation by 1\.$/);
  });

  it("PEPFAR lowers it as the last step of its join-the-effort branch only", () => {
    const joins = effect("e2-lio-010").at(-1);
    if (joins?.op !== "if") throw new Error("PEPFAR's last step should be an if.");
    expect(joins.then.at(-1)).toEqual({ op: "escalate", by: -1 });
    expect(card("e2-lio-010").text.rules).toMatch(/If yes, [^;]*, then lower Escalation by 1;/);
  });

  it("India-US Nuclear Deal lowers it as the last step of its no-reactors branch", () => {
    const reactors = effect("e2-lio-013").at(-1);
    if (reactors?.op !== "if") throw new Error("India-US Nuclear Deal's last step should be an if.");
    expect(reactors.else?.at(-1)).toEqual({ op: "escalate", by: -1 });
    expect(card("e2-lio-013").text.rules).toMatch(/if no, [^.]*, then lower Escalation by 1\.$/);
  });

  it("each says its move in its rules text, once: Raise or Lower Escalation by 1", () => {
    for (const id of RAISE) {
      expect(card(id).text.rules.match(/raise Escalation by 1/gi)).toHaveLength(1);
      expect(card(id).text.rules).not.toMatch(/lower Escalation/i);
    }
    for (const id of LOWER) {
      expect(card(id).text.rules.match(/lower Escalation by 1/gi)).toHaveLength(1);
      expect(card(id).text.rules).not.toMatch(/raise Escalation/i);
    }
  });

  it("Korean Nuclear Crisis says each move under its own answer in its rules text", () => {
    const rules = card(EITHER_WAY).text.rules;
    expect(rules).toMatch(/If yes, [^;]*, then lower Escalation by 1; if no, [^.]*, raise Escalation by 1,/);
    expect(rules.match(/Escalation/g)).toHaveLength(2);
  });

  it("the cards that raise it before their last step say it in that place", () => {
    expect(card("e1-sae-007").text.rules.startsWith("Raise Escalation by 1. ")).toBe(true);
    expect(card("e3-sae-004").text.rules.startsWith("Raise Escalation by 1. ")).toBe(true);
    expect(card("e1-sae-004").text.rules).toContain(". Raise Escalation by 1. Lasting: Second Chechen War.");
    expect(card("e1-neu-011").text.rules).toContain(". Raise Escalation by 1. Lasting: Embassy Bombings.");
    expect(card("e1-lio-006").text.rules).toContain(". Raise Escalation by 1. If LIO played this card, ");
    expect(card("e2-sae-001").text.rules).toContain(". Raise Escalation by 1. If LIO played this card, ");
    expect(card("e2-sae-007").text.rules).toContain(". Raise Escalation by 1. Draw from SAE's Contingency deck. ");
  });

  it("the cards outside a branch say it as its own sentence, after the effect's other sentences", () => {
    for (const id of LAST) {
      const sentence = RAISE.includes(id) ? "Raise Escalation by 1." : "Lower Escalation by 1.";
      const rules = card(id).text.rules.replace(
        " If this card's event happens, remove it from the game afterwards.",
        "",
      );
      expect(rules.endsWith(` ${sentence}`)).toBe(true);
    }
  });
});
