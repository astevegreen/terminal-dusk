// The lasting tags of the first deck (#202, owner 21 Oct): the tags a later card reads are recorded for the rest of
// the game; every other marker stays a one-turn marker. The new Era 1 cards (#1106) also record tags that Era 2 cards
// will read once Era 2 is rebuilt.
import { describe, expect, it } from "vitest";
import { ERA_EVENTS } from "./eraEvents.ts";
import { FIRST_DECK_CARDS } from "./firstDeckRules.ts";

/** Every object inside `value` (a card's effect as plain JSON), at any depth, triggers and branches included. */
const objectsIn = (value: unknown): Record<string, unknown>[] => {
  if (Array.isArray(value)) return value.flatMap(objectsIn);
  if (value === null || typeof value !== "object") return [];
  const object = value as Record<string, unknown>;
  return [object, ...Object.values(object).flatMap(objectsIn)];
};

const lastingTags = (): string[] =>
  FIRST_DECK_CARDS.flatMap((card) =>
    objectsIn(card.effect)
      .filter((step) => step.op === "marker" && step.lasting === true)
      .map((step) => `${card.id} ${String(step.label)}`),
  );

/** Tags nothing reads yet, each with the Era 2 card that will: the list empties as Era 2 is built (#1106). */
const WAITING_FOR_ERA_2: Readonly<Record<string, string>> = {
  "e1-lio-015 Kosovo War": "e2-sae-011", // Munich Speech
  "e1-sae-004 Second Chechen War": "e2-sae-005", // Litvinenko Poisoning; Russia-Georgia War, new in Era 2, will read it too
  "e1-sae-014 Korean Crisis": "e2-sae-007", // North Korean Nuclear Test
  "e1-neu-011 Embassy Bombings": "e2-lio-014", // Fall of the Taliban; the era's event, September 11, reads it already
};

describe("the first deck's lasting tags", () => {
  it("are still waiting for Era 2 only while the card that will read them does not", () => {
    for (const [line, reader] of Object.entries(WAITING_FOR_ERA_2)) {
      const label = line.slice(line.indexOf(" ") + 1);
      const card = FIRST_DECK_CARDS.find((c) => c.id === reader);
      expect(card, reader).toBeDefined();
      const reads = objectsIn(card!.effect).some((step) => step.op === "has" && step.marker === label);
      expect(reads, `${reader} reads ${label}: take it off the waiting list`).toBe(false);
    }
  });

  it("are exactly the eight tags a later card reads and those waiting for Era 2, each set by its own card", () => {
    expect(lastingTags()).toEqual([
      "e1-lio-001 union founded",
      "e1-lio-002 hollow assurance",
      "e1-lio-015 Kosovo War",
      "e1-sae-001 intervention fatigue",
      "e1-sae-002 one country, two systems",
      "e1-sae-004 Second Chechen War",
      "e1-sae-014 Korean Crisis",
      "e1-neu-011 Embassy Bombings",
      "e2-sae-001 coalition fractures",
      "e2-neu-006 programme revealed",
      "e2-neu-007 precedent set",
      "e3-sae-008 proxy war",
    ]);
  });

  // Owner, 4 Dec 2026 (#919, "Take all five"): the rules text names only these tags, as "Lasting: <Name>".
  it("read 'Lasting: <Name>' in their setting card's rules text", () => {
    for (const line of lastingTags()) {
      const [id] = line.split(" ");
      const label = line.slice(id!.length + 1);
      const card = FIRST_DECK_CARDS.find((c) => c.id === id)!;
      expect(card.text.rules, id).toContain(`Lasting: ${named(label)}`);
    }
  });

  it("read '<Name> is lasting' in every card and era's event that checks one", () => {
    let checks = 0;
    for (const card of [...FIRST_DECK_CARDS, ...ERA_EVENTS]) {
      const tested = objectsIn(card.effect)
        .filter((step) => step.op === "has")
        .map((step) => named(String(step.marker)));
      // "If A is lasting" or "If A or B (or both) is lasting": the names the text says it checks.
      // The names follow the nearest "if": an event's "(SAE if level)" comes before its "(4 if ... is lasting)".
      const said = [...card.text.rules.matchAll(/\b[Ii]f ((?:(?!\bif\b)[^;])+?) is lasting/g)].flatMap((m) =>
        m[1]!.replace(" (or both)", "").split(" or "),
      );
      expect([...new Set(said)].sort(), card.id).toEqual([...new Set(tested)].sort());
      checks += tested.length;
    }
    expect(checks).toBe(14); // e3-sae-003 checks two; September 11 reads Embassy Bombings
  });

  // Decision (architect), #919: a plain marker would log a label the card no longer names, so no card has one.
  it("are the only markers in any card's effect: no card has a plain (one-turn) marker", () => {
    for (const card of FIRST_DECK_CARDS) {
      const plain = objectsIn(card.effect).filter((step) => step.op === "marker" && step.lasting !== true);
      expect(plain, card.id).toEqual([]);
    }
  });

  it("are the only labels any card's rules text names: no card records anything else", () => {
    const names = lastingTags().map((line) => named(line.split(" ").slice(1).join(" ")));
    for (const card of FIRST_DECK_CARDS) {
      expect(card.text.rules, card.id).not.toMatch(/\brecord(ed)?\b/i);
      expect(card.text.rules, card.id).not.toMatch(/for the rest of the game/);
      const sets = card.text.rules.match(/Lasting: /g)?.length ?? 0;
      const own = lastingTags()
        .filter((line) => line.startsWith(`${card.id} `))
        .map((line) => named(line.slice(card.id.length + 1)));
      expect(sets, card.id).toBe(own.length);
      expect(
        names.filter((name) => card.text.rules.includes(`Lasting: ${name}`)),
        card.id,
      ).toEqual(own);
    }
  });
});

/** How the rules text names a label: its first letter capitalised ("one country, two systems" -> "One country, ..."). */
const named = (label: string): string => label.charAt(0).toUpperCase() + label.slice(1);
