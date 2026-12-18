// The type check, on TypeScript 7 (Microsoft's native compiler): `node tools/tsc7.mjs -p <tsconfig>`.
// TypeScript 7 is installed beside 6.0 as "typescript7" (pnpm-workspace.yaml catalog). Lint (typescript-eslint) and
// the boundary check (tools/gates/boundaries.mjs) still load 6.0's compiler API, which 7.0 lacks. Both packages
// ship a command named `tsc`, so a bare `tsc` is ambiguous; this script always starts 7's, by its path.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

/** The path of TypeScript 7's `tsc` launcher. Its package.json exports no bin, so find the folder through it. */
export function tsc7Path() {
  const pkg = createRequire(import.meta.url).resolve("typescript7/package.json");
  return path.join(path.dirname(pkg), "bin", "tsc");
}

if (import.meta.main) {
  const r = spawnSync(process.execPath, [tsc7Path(), ...process.argv.slice(2)], {
    stdio: "inherit",
    windowsHide: true,
  });
  if (r.error) throw r.error;
  process.exit(r.status ?? 1);
}
