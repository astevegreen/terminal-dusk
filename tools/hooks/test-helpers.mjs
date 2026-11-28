// Shared helpers for the tool tests (tools/**/*.test.mjs).
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after } from "node:test";

export const HOOKS = import.meta.dirname;

// Every temp folder made here goes once the test file's tests have run (each file is its own process): left behind,
// tens of thousands piled up in %TEMP%.
const made = [];
after(() => {
  for (const dir of made) discard(dir);
});

export function discard(dir, rm = rmSync) {
  try {
    rm(dir, { recursive: true, force: true, maxRetries: 2 });
  } catch {
    // Windows may still hold a file open: a folder left behind never fails a test.
  }
}

// A new folder in the system's temp folder, named `prefix` plus six random characters.
export function makeTempDir(prefix) {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
  made.push(dir);
  return dir;
}

// A path next to `dir`, for what a test creates there (a second worktree): removed along with the rest.
export function beside(dir, suffix) {
  const sibling = `${dir}${suffix}`;
  made.push(sibling);
  return sibling;
}

// Run a hook script with `input` as its stdin JSON, the way Claude Code does.
export function runHook(script, input, { args = [], env = {} } = {}) {
  const r = spawnSync(process.execPath, [path.join(HOOKS, script), ...args], {
    input: JSON.stringify(input),
    encoding: "utf8",
    env: { ...process.env, ...env },
    windowsHide: true,
  });
  let json = null;
  try { json = r.stdout.trim() ? JSON.parse(r.stdout) : null; } catch {}
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, json };
}

export const denied = (r) => r.json?.hookSpecificOutput?.permissionDecision === "deny";
// The hook's permission decision ("allow", "ask" or "deny"), or "none" when it stayed silent.
export const decision = (r) => r.json?.hookSpecificOutput?.permissionDecision ?? (r.stdout.trim() ? r.stdout : "none");

export function sh(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8", windowsHide: true });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
}

// A throwaway git repository on branch main with one commit.
export function tempRepo(files = {}) {
  const dir = realpathSync(makeTempDir("td-hook-test-"));
  sh("git", ["init", "-q", "-b", "main"], dir);
  sh("git", ["config", "user.email", "test@example.com"], dir);
  sh("git", ["config", "user.name", "Test"], dir);
  sh("git", ["config", "commit.gpgsign", "false"], dir);
  writeFiles(dir, { "README.md": "test\n", ...files });
  sh("git", ["add", "-A"], dir);
  sh("git", ["commit", "-q", "-m", "init"], dir);
  return dir;
}

export function writeFiles(dir, files) {
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(dir, rel);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, content);
  }
}
