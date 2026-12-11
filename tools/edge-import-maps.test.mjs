// Every Edge Function folder needs a deno.json import map, or Deno cannot resolve @supabase/supabase-js and zod
// when the function is served or deployed (the local @terminal-dusk packages are inside its bundle). All functions share one map.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const FUNCTIONS = fileURLToPath(new URL("../packages/server/supabase/functions/", import.meta.url));
const folders = readdirSync(FUNCTIONS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const importMap = (folder) => JSON.parse(readFileSync(join(FUNCTIONS, folder, "deno.json"), "utf8"));

test("finds the Edge Functions, redeem among them", () => {
  assert.ok(folders.includes("redeem"));
  assert.ok(folders.includes("invite"));
});

// The functions run the content package's card schemas with the zod their import map names, not the one pnpm
// installs, so the two must not drift apart: a fix that reaches the workspace by an install must reach the functions too.
test("the functions' zod is the version the content package installs", () => {
  const require = createRequire(new URL("../packages/content/package.json", import.meta.url));
  const installed = JSON.parse(readFileSync(require.resolve("zod/package.json"), "utf8")).version;
  assert.equal(importMap("invite").imports.zod, `npm:zod@${installed}`);
});

// Same for supabase-js: the functions run the version their import map names, the server package tests against the one
// pnpm installs, so a bump of one must reach the other in the same pull request.
test("the functions' supabase-js is the version the server package installs", () => {
  const require = createRequire(new URL("../packages/server/package.json", import.meta.url));
  const installed = JSON.parse(readFileSync(require.resolve("@supabase/supabase-js/package.json"), "utf8")).version;
  assert.equal(importMap("invite").imports["@supabase/supabase-js"], `npm:@supabase/supabase-js@${installed}`);
});

for (const folder of folders) {
  test(`${folder} has a deno.json import map, the same as every other function's`, () => {
    assert.deepEqual(importMap(folder), importMap("invite"));
  });
}
