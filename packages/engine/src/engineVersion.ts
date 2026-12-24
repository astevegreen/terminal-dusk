// The engine's part of the ruleset id (docs/architecture.md, Decision 4). It is not a number someone counts up: it is
// the fingerprint of a few fixed games played on a frozen copy of the cards (tests/golden/engineVersion.test.ts), so it
// names how the rules behave. That test fails when a change makes existing play go differently, and prints the new
// value to put here. Then every ruleset id changes, and games saved or started under the old rules are not played on
// (docs/workflow.md, "Releasing a rules change"). New steps no card uses yet leave it as it is.

/** How the rules behave, as 12 hex characters. Change it only to the value the golden test prints. */
export const ENGINE_VERSION = "e52ecf0d2da0";
