// Why a choice on the game screen cannot be sent (#916): the tutorial coach's reason first, then the rules' from the
// host (`unavailableIn`, `closedChoices`, `outOfReachChoices`), all worked out from the frame. The app only shows them; it works out no rule
// itself (hard rule 2, .claude/rules/app.md).
import type { Decision } from "@terminal-dusk/engine";
import { choiceNotesIn, closedChoices, outOfReachChoices, unavailableIn } from "@terminal-dusk/host";
import type { Frame, NoteOf, Unavailable } from "@terminal-dusk/host";
import type { CountryName } from "../countryChoices.ts";
import { countryChoices } from "../countryChoices.ts";
import type { Choice } from "../promptChoices.tsx";

/**
 * Why an answer cannot be sent now: the coach's reason (`coach`, the tutorial), else the rules' from the host; with
 * `everyChoice` (Test mode, which offers every choice so the rules refuse it), the coach's alone.
 */
export function reasonsFor(frame: Frame, coach?: Unavailable, everyChoice = false): Unavailable {
  const rules: Unavailable = everyChoice ? () => null : unavailableIn(frame);
  return (answer) => coach?.(answer) ?? rules(answer);
}

/** What each country choice costs or needs (host `choiceNotesIn`); nothing with `everyChoice` (Test mode). */
export const notesFor = (frame: Frame, everyChoice = false): NoteOf =>
  everyChoice ? () => null : choiceNotesIn(frame);

/** The choice a country the decision leaves out would be, drawn unavailable with its reason. */
function closedChoice(decision: Decision, country: string, why: string, name: CountryName): Choice {
  const off = { country, disabled: true, why } as const;
  if (decision.kind === "placeInfluence") {
    return { text: `Place in ${name(country)}`, value: { kind: "placeInfluence", country }, ...off };
  }
  if (decision.kind === "realign") {
    return { text: `Realign in ${name(country)}`, value: { kind: "realign", country }, ...off };
  }
  return {
    text: `Intervene in ${name(country)}`,
    value: { kind: "chooseAction", action: "intervene", country },
    ...off,
  };
}

/**
 * The waiting decision's country choices for the map: each one `unavailable` gives a reason for drawn unavailable with
 * it, the others with their note (the cost, or the draw it needs), then the countries Escalation closed (#916) and those
 * a placing cannot reach, unavailable with theirs. With `everyChoice` (Test mode), no notes and none of the latter two.
 * Empty for a decision that names none.
 */
export function mapChoices(
  frame: Frame,
  decision: Decision,
  name: CountryName,
  unavailable: Unavailable,
  everyChoice = false,
): Choice[] {
  const notes = notesFor(frame, everyChoice);
  const listed = countryChoices(decision, name).map((c): Choice => {
    const why = unavailable(c.value);
    if (why !== null) return { ...c, disabled: true, why };
    const note = notes(c.value);
    return note === null ? c : { ...c, note };
  });
  if (everyChoice) return listed;
  const leftOut = [...closedChoices(frame), ...outOfReachChoices(frame)];
  const closed = leftOut.map((c) => closedChoice(decision, c.country, c.why, name));
  return [...listed, ...closed];
}
