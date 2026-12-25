// A card that asks both sides at once but not the same thing (#1106, P1): its rules text holds "chooses: LIO: ...?
// SAE: ...?", and `text.sideAnswers` holds each side's own Yes and No lines. A card may hold those lines for one shared
// question too, "Each side chooses: ...?", when a Yes or No does something else for each side. Here: how the two
// questions are read, and every half-made form the card schema refuses.
import { describe, expect, it } from "vitest";
import { cardSchema } from "./card.ts";
import { eraEventSchema } from "./eraEvent.ts";
import { sideQuestions } from "./sideQuestions.ts";

const RULES =
  "Each side chooses: LIO: Publish the models? SAE: Copy them? If LIO says yes, LIO spends 2 points on one action. " +
  "If SAE says yes, lower Escalation by 1; otherwise, SAE spends 1 point on actions.";
const ask = { op: "choose", who: "both", decision: { kind: "yesNo" }, bind: "v" };
const answers = { yes: "{side} publishes.", no: "{side} keeps them." };
const sideAnswers = { lio: answers, sae: { yes: "{side} copies {rival}.", no: "{side} builds." } };

const card = (text: Record<string, unknown> = {}, effect: unknown[] = [ask]) => ({
  id: "test-two-questions",
  era: "era-1",
  ops: 2,
  affiliation: "neutral",
  effect,
  text: { name: "Test", rules: RULES, sideAnswers, history: "Made up.", art: "art/test", ...text },
});

const messagesOf = (value: unknown): string[] => cardSchema.safeParse(value).error?.issues.map((i) => i.message) ?? [];

describe("sideQuestions", () => {
  it("reads each side's question after 'chooses: ', LIO's first", () => {
    expect(sideQuestions(RULES)).toEqual({ lio: "Publish the models?", sae: "Copy them?" });
  });

  it.each([
    "Each side chooses: Ratify? If LIO says yes, lower Escalation by 1.",
    "SAE chooses: Default? If yes, raise Escalation by 1; if no, lower it.",
    "Each side chooses: LIO: Publish the models? If LIO says yes, nothing.",
    "Each side chooses: SAE: Copy them? LIO: Publish the models?",
    "Each side chooses: LIO: Publish the models. SAE: Copy them?",
    "Add 1 LIO influence in Cuba.",
  ])("finds no pair in %j", (rules) => {
    expect(sideQuestions(rules)).toBeUndefined();
  });
});

describe("the card schema and a question for each side", () => {
  it("takes a card with both questions, both sides' lines and one question to both", () => {
    expect(messagesOf(card())).toEqual([]);
  });

  it("takes that question nested in another step", () => {
    const nested = { op: "if", cond: { op: "has", marker: "x" }, then: [ask] };
    expect(messagesOf(card({}, [nested]))).toEqual([]);
  });

  it("refuses one pair of answers beside each side's own", () => {
    expect(messagesOf(card({ answers }))).toEqual([expect.stringContaining("not both")]);
  });

  it.each([
    "SAE chooses: Publish the models? If yes, SAE spends 1 point on actions.",
    "Only LIO chooses: Publish the models? If yes, LIO spends 1 point on actions.",
    "Each side chooses. Lower Escalation by 1.",
    "Each side chooses: Publish the models. If LIO says yes, lower Escalation by 1.",
    "Each side chooses: LIO: Publish the models? If LIO says yes, lower Escalation by 1.",
    "Each side chooses: Publish the models? SAE: Copy them? If LIO says yes, lower Escalation by 1.",
    "Lower Escalation by 1.",
  ])("refuses each side's answers beside %j", (rules) => {
    expect(messagesOf(card({ rules }))).toEqual([expect.stringContaining('"chooses: LIO: ...? SAE: ...?"')]);
  });

  it("refuses the two questions without each side's answers", () => {
    const text = { name: "Test", rules: RULES, history: "Made up.", art: "art/test" };
    expect(messagesOf({ ...card(), text })).toEqual([expect.stringContaining("sideAnswers")]);
  });

  it.each([
    "Each side chooses: LIO: Publish the models? If LIO says yes, lower Escalation by 1.",
    "Each side chooses: SAE: Copy them? LIO: Publish the models?",
  ])("refuses a by-side question it can't read: %j", (rules) => {
    const text = { name: "Test", rules, history: "Made up.", art: "art/test" };
    expect(messagesOf({ ...card(), text })).toEqual([expect.stringContaining('"chooses: LIO: ...? SAE: ...?"')]);
  });

  it.each([
    ["a question to one side", [{ ...ask, who: "lio" }]],
    ["no question at all", [{ op: "escalate", by: -1 }]],
    ["two questions", [ask, { ...ask, bind: "w" }]],
  ])("refuses a question for each side on a card with %s", (_name, effect) => {
    expect(messagesOf(card({}, effect))).toEqual([expect.stringContaining("exactly one question")]);
  });

  it("refuses a side's answers that are missing or too long", () => {
    expect(messagesOf(card({ sideAnswers: { lio: answers } }))).not.toEqual([]);
    const long = { lio: answers, sae: { yes: "a".repeat(201), no: "b" } };
    expect(messagesOf(card({ sideAnswers: long }))).toEqual([expect.stringContaining("at most 200")]);
  });
});

describe("the card schema and each side's answers to one shared question", () => {
  const rules =
    "Lasting: Test. Each side chooses: Press on? If LIO says yes, (if SAE says yes, lower Escalation by 1).";
  const shared = (text: Record<string, unknown> = {}, effect?: unknown[]) => card({ rules, ...text }, effect);

  it("takes them on a card with one question to both, and still reads no question for each side", () => {
    expect(messagesOf(shared())).toEqual([]);
    expect(sideQuestions(rules)).toBeUndefined();
  });

  it("still takes one pair for both sides there", () => {
    const text = { name: "Test", rules, answers, history: "Made up.", art: "art/test" };
    expect(messagesOf({ ...card(), text })).toEqual([]);
  });

  it("refuses one pair beside each side's own", () => {
    expect(messagesOf(shared({ answers }))).toEqual([expect.stringContaining("not both")]);
  });

  it("refuses the same two lines written for each side", () => {
    const same = { lio: answers, sae: { ...answers } };
    expect(messagesOf(shared({ sideAnswers: same }))).toEqual([expect.stringContaining("in answers")]);
  });

  it.each([
    ["a question to one side", [{ ...ask, who: "lio" }]],
    ["no question at all", [{ op: "escalate", by: -1 }]],
    ["two questions", [ask, { ...ask, bind: "w" }]],
  ])("refuses them on a card with %s", (_name, effect) => {
    expect(messagesOf(shared({}, effect))).toEqual([expect.stringContaining("exactly one question")]);
  });

  it("refuses them on an era's event, whose lines no screen reads", () => {
    const { id, era, effect, text } = shared({}, [{ ...ask, who: "lio" }]);
    const refused = eraEventSchema.safeParse({ id, era, effect, text }).error?.issues.map((i) => i.message);
    expect(refused).toContainEqual(expect.stringContaining('"chooses: LIO: ...? SAE: ...?"'));
  });
});

describe("the era event schema and a question for each side", () => {
  it("refuses one on an era's event, which asks one side at a time", () => {
    const { id, era, effect, text } = card({}, [{ ...ask, who: "lio" }]);
    const refused = eraEventSchema.safeParse({ id, era, effect, text }).error?.issues.map((i) => i.message);
    expect(refused).toEqual([expect.stringContaining("exactly one question")]);
  });
});
