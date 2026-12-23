// Keeps emailed sign-in codes out of everything a round writes down (--sign-in email; #1238, Decision (architect): the
// code is never logged). The tester reads the code, types it and may think aloud about it, so each log line, transcript
// and summary goes through here first. It hides anything shaped like a code, so no other process has to be told one.
import type { Page } from "@playwright/test";

const HIDDEN = "[code]";
/** Six digits on their own: together, in two groups of three, or one by one, as a list of keys is written. */
const CODE = /(?<![\w.])(?:\d{6}|\d{3}[ -]\d{3}|\d(?:[\s"',-]{1,4}\d){5})(?!\w)/g;
/** A digit key, or a run of one as the human runner writes it ("4×2"). */
const DIGIT_KEY = /^\d(×\d+)?$/;

/** Typed text that is nothing but digits: a code, or a part of one. */
const DIGITS_ONLY = /^[\d\s-]+$/;

/**
 * `value` with every code hidden. A code can be typed in parts, one call each, so in a list of `keys` every digit goes,
 * and so does typed text that is only digits.
 */
export function withoutCodes<T>(value: T): T {
  return hide(value) as T;
}

function hide(value: unknown): unknown {
  if (typeof value === "string") return hideText(value);
  if (Array.isArray(value)) return value.map(hide);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, v]) => {
      if (key === "keys" && Array.isArray(v)) return [key, v.map(hideKey)];
      // What type_text was given; a message's own text says its `type` beside it.
      if (key === "text" && typeof v === "string" && !("type" in value) && DIGITS_ONLY.test(v))
        return [key, hideText(v).replaceAll(/\d/g, "#")];
      return [key, hide(v)];
    }),
  );
}

/** Some providers write a tool's arguments as JSON inside a string: they are read as what they are. */
function hideText(text: string): string {
  if (text.startsWith("{")) {
    try {
      return JSON.stringify(hide(JSON.parse(text)));
    } catch {
      // Not JSON after all: text like any other.
    }
  }
  return text.replace(CODE, HIDDEN);
}

const hideKey = (key: unknown): unknown => (typeof key === "string" && DIGIT_KEY.test(key) ? "#" : hide(key));

/** The sign-in screen's code field (src/online/SignInView.tsx), and not the lobby's, which takes an invite code. */
const codeField = (page: Page) => page.locator('input[autocomplete="one-time-code"]');

/** Saves a screenshot at `path` with the code field covered, and gives the screen as the player sees it. */
export async function shoot(page: Page, path: string): Promise<Buffer> {
  const shot = { type: "jpeg", quality: 70 } as const;
  if ((await codeField(page).count()) === 0) return page.screenshot({ ...shot, path });
  await page.screenshot({ ...shot, path, mask: [codeField(page)], maskColor: "#808080" });
  return page.screenshot(shot);
}

/** For a transcript: a base64 screenshot becomes its size (the full shots are in shots/). */
export function withoutImages(key: string, value: unknown): unknown {
  if (typeof value !== "string" || value.length <= 1000) return value;
  if (key === "data") return `[base64 image, ${value.length} chars]`;
  if (key === "url" && value.startsWith("data:")) return `[data URL image, ${value.length} chars]`;
  return value;
}

/** A line of a tester's transcript with no code in it, written or in a picture. */
export function lineWithoutCodes(line: string): string {
  try {
    return JSON.stringify(withoutCodes(JSON.parse(line) as unknown), withoutImages);
  } catch {
    return withoutCodes(line);
  }
}
