// Test helper: what is wrong with how a card says its moves of the score track (#1106, plan step 3d;
// docs/design/cards/deck-plan.md, "Rules-text templates" and "Player-text guidelines"). The player text is read in the
// words of the approved Era 1 cards, and branches.ts ties it to the effect; one that can't be read for certain fails.
import type { Side, Step } from "@terminal-dusk/engine";
import { placedIn, sideNamed, whoIs, wordsBefore, wrongClaims } from "./branches.ts";
import type { Said } from "./branches.ts";
import type { Texts } from "./fixedWords.ts";
import { wrongPhrases } from "./phrases.ts";

type MoveScore = Extract<Step, { op: "moveScore" }>;
const isMove = (step: Step): step is MoveScore => step.op === "moveScore";
const SIDE = { lio: "LIO", sae: "SAE" } as const;
const rival = (side: Side): Side => (side === "lio" ? "sae" : "lio");

/** "The score moves 1 towards LIO", with a second amount by who played the card, "(1 when SAE plays this)", or none. */
const MOVES = new RegExp(
  String.raw`\b[Tt]he score moves (?<by>\d+) towards (?<who>LIO|SAE|it|that side|its rival)` +
    String.raw`(?: \((?<other>\d+) when (?<player>LIO|SAE) plays this\))?(?=[.;,)]| and |$)`,
  "g",
);

/** The moves `text` says, in its order, and whether it says one that can't be read. */
function movesSaid(text: string): { said: Said[]; unread: boolean } {
  let unread = /\bscore\b/i.test(text.replaceAll(MOVES, ""));
  const said = [...text.matchAll(MOVES)].flatMap((move): Said[] => {
    const { by, who: named, other, player } = move.groups as Record<string, string | undefined>;
    const who = whoIs(named!, text.slice(0, move.index));
    if (who === null) {
      unread = true;
      return [];
    }
    const claim: Said = { who, what: by!, ...wordsBefore(text, move.index) };
    if (other === undefined) return [claim];
    const side = sideNamed(player!);
    return [
      { ...claim, player: rival(side) },
      { ...claim, what: other, player: side },
    ];
  });
  return { said, unread };
}

/**
 * What is wrong with `card`'s two texts: "rules: missing" or "player: missing" for each move of the effect a text lacks,
 * and "rules: false" or "player: false" once for a text that says one the effect lacks, or one that can't be read.
 */
export function wrongScore({ effect, text }: Texts): string[] {
  const placed = placedIn(effect as Step[], isMove);
  const patterns = placed.map(({ step: { towards, by } }) => {
    const steps = by === 1 ? "step" : "steps";
    return new RegExp(String.raw`\b[Mm]ove the score track ${by} ${steps} towards ${SIDE[towards]}\b`);
  });
  const made = placed.map(({ step: { towards, by }, path }) => ({ side: towards, what: String(by), path }));
  const { said, unread } = movesSaid(text.playerText ?? "");
  return [
    ...wrongPhrases(text.rules, patterns, /\bscore\b/i).map((wrong) => `rules: ${wrong}`),
    ...wrongClaims(said, made, unread).map((wrong) => `player: ${wrong}`),
  ];
}
