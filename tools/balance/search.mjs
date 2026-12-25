// For a test that needs a game of a certain kind from the shipped deck (#1106): it looks for one, so a card change
// needs no new game found by hand. `found` says what kind of game the test needs, never what the test then asserts.

/** The first of `make(0)` to `make(count - 1)` for which `found` holds, or an error naming what was looked for. */
export function firstThat(what, count, make, found) {
  for (let i = 0; i < count; i++) {
    const made = make(i);
    if (found(made)) return made;
  }
  throw new Error(`No ${what} in the first ${count} tried. The deck or the AI may no longer make one: see the test.`);
}
