// Every Era 1 screen state at 1920x1080 and 2560x1440, each compared with a 1280x800 walk of the same seeded game
// (bigScreenCompare.ts, #879). 3840x2160 is in bigScreenStates4k.e2e.ts, so the two run side by side.
import { test } from "@playwright/test";
import { BIG_SIZE_GROUPS, bigScreenTitle, checkBigScreen } from "./bigScreenCompare.ts";
import type { BigRuns } from "./bigScreenCompare.ts";

test.describe.configure({ mode: "serial" });
const runs: BigRuns = new Map();

for (const size of BIG_SIZE_GROUPS[0]!) {
  test(bigScreenTitle(size), async ({ page }, testInfo) => checkBigScreen(page, testInfo, size, runs));
}
