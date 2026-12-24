// The ruleset id (docs/architecture.md, Decision 4): the engine's version and a hash of everything in the content that
// decides how a game goes. It is worked out, never written by hand, so a card or a setup cannot change while the id
// stays: a game saved on a device or played online names the rules it started with, and never runs on under others.
// Words are left out (card names, rules text, history, art, and the names in a setup), so changing them keeps the id.
import { ENGINE_VERSION, seedHash } from "@terminal-dusk/engine";
import type { Ruleset, RulesetId } from "@terminal-dusk/engine";

/** `value` as JSON with every object's keys in order, so the order a file lists them in never matters. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  const entries = Object.entries(value)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : Number(a > b)))
    .map(([key, v]) => `${JSON.stringify(key)}:${canonicalJson(v)}`);
  return `{${entries.join(",")}}`;
}

/** A copy of `value` without any `name` key, at any depth: a setup's region, country and tech step names are words. */
function withoutNames(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutNames);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, v]) => (key === "name" ? [] : [[key, withoutNames(v)] as const])),
  );
}

/**
 * `ruleset`'s id: its own id as the first part, then the engine's version, then the hash of everything else in it and of
 * the setups its games start from. The cards count in their order, because the draw pile is shuffled from it. A marker's
 * label counts too: cards ask for it by its label.
 */
export function rulesetIdOf({ id, ...rules }: Ruleset, setups: readonly unknown[]): RulesetId {
  const content = seedHash(canonicalJson({ ...rules, setups: setups.map(withoutNames) })).slice(0, 12);
  return `${id}-${ENGINE_VERSION}-${content}`;
}
