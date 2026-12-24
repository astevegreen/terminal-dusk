// Test helper: checks that a card's text says the phrases its effect needs, and no more of their kind (#1106).

/**
 * What is wrong with `text`: "missing" for each phrase of `needed` it doesn't say, and "false" when it still makes a
 * claim of this kind (`claims`) once one phrase per need is taken out. One phrase may meet several needs ("each side").
 */
export function wrongPhrases(text: string, needed: readonly RegExp[], claims: RegExp): ("missing" | "false")[] {
  const wrong: ("missing" | "false")[] = [];
  let rest = text;
  for (const phrase of needed) {
    if (text.search(phrase) < 0) wrong.push("missing");
    rest = rest.replace(phrase, "");
  }
  if (claims.test(rest)) wrong.push("false");
  return wrong;
}
