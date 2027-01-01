// What agy may read and what may be posted: the copy holds committed files only, the settings refuse the rest.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { makeTempDir, sh, tempRepo, writeFiles } from "../hooks/test-helpers.mjs";
import { agySettings, askInCopy, checkouts, publicError, publicText, trackedCopy } from "./tracked-copy.mjs";

const TOOLS = path.resolve(import.meta.dirname, "..");

test("the copy holds the committed files, and no ignored, untracked, staged or edited text", () => {
  const root = tempRepo({
    ".gitignore": "/private/\n.env\n",
    "src/a.ts": "committed\n",
    "docs/b.md": "b\n",
  });
  writeFiles(root, {
    "private/cards.json": "secret",
    ".env": "KEY=secret",
    "docs/SPEC.md": "unpublished",
    "staged.md": "staged",
    "src/a.ts": "edited\n",
  });
  sh("git", ["add", "staged.md"], root);
  const before = sh("git", ["status", "--porcelain"], root);
  const copy = trackedCopy(root, makeTempDir("td-copy-"));
  assert.equal(readFileSync(path.join(copy, "src/a.ts"), "utf8").trim(), "committed");
  assert.ok(existsSync(path.join(copy, "docs/b.md")));
  for (const file of ["private", ".env", "docs/SPEC.md", "staged.md", ".git"])
    assert.equal(existsSync(path.join(copy, file)), false, file);
  assert.equal(sh("git", ["status", "--porcelain"], root), before, "the checkout's own index");
});

test("a folder that is no repository fails the audit instead of copying nothing", () => {
  assert.throws(() => trackedCopy(makeTempDir("no-repo-"), makeTempDir("copy-")), /git read-tree failed/);
});

test("agy's settings refuse the checkout, outside folders, writes, commands, tools and the web", () => {
  const s = JSON.parse(agySettings([String.raw`C:\work\terminal-dusk`, "D:/wt"]));
  assert.equal(s.agentMode, "", "Auto mode reads anywhere");
  assert.equal(s.allowNonWorkspaceAccess, false);
  assert.deepEqual(s.permissions, {
    deny: [
      "read_file(C:/work/terminal-dusk)",
      "read_file(D:/wt)",
      "write_file(*)",
      "command(*)",
      "mcp(*)",
      "read_url(*)",
      "execute_url(*)",
    ],
  });
});

test("a review runs in the copy, under those settings, and gives back only public text", () => {
  const root = tempRepo({ "docs/b.md": "b\n" });
  const dir = makeTempDir("td-ask-");
  const calls = [];
  const agy = (args, cwd) => calls.push({ args, cwd });
  const answer = askInCopy(root, dir, agy, (run, extra) => {
    run(["-p", "x", ...extra]);
    assert.ok(existsSync(path.join(calls[0].cwd, "docs/b.md")));
    return { model: "m", response: `${path.join(dir, "repo")}/docs/b.md:1 and ${root}/docs/b.md:2` };
  });
  assert.deepEqual(answer, { model: "m", response: "docs/b.md:1 and docs/b.md:2" });
  assert.deepEqual(calls, [
    {
      args: ["-p", "x", "--add-dir", dir, "--settings", agySettings(checkouts(root))],
      cwd: path.join(dir, "repo"),
    },
  ]);
});

test("a failed review's error, or a failed copy's, names no path on this PC", () => {
  const root = tempRepo();
  const dir = makeTempDir("td-ask-");
  const fail = () => {
    throw Object.assign(new Error(`cannot open ${path.join(dir, "repo", "a.md")}`), { seconds: 3 });
  };
  assert.throws(() => askInCopy(root, dir, () => {}, fail), { message: "cannot open a.md", seconds: 3 });
  const noRepo = makeTempDir("no-repo-");
  assert.throws(
    () => askInCopy(noRepo, dir, () => {}, fail),
    (err) => /^git rev-parse failed/.test(err.message) && !err.message.includes(noRepo),
  );
});

test("every tool that hands agy a prompt goes through askInCopy, and none gives askModel a run of its own", () => {
  const callers = readdirSync(TOOLS, { recursive: true })
    .map((f) => f.replaceAll("\\", "/"))
    .filter((f) => f.endsWith(".mjs") && !f.endsWith(".test.mjs") && f !== "gemini/agy.mjs")
    .map((f) => [f, readFileSync(path.join(TOOLS, f), "utf8")])
    .filter(([, text]) => /\baskModel\(|(["'])agy\1/.test(text));
  assert.deepEqual(
    callers.map(([f]) => f),
    ["gemini-audit.mjs"],
  );
  const [[, text]] = callers;
  assert.equal(text.match(/\baskInCopy\(/g)?.length, 1);
  assert.deepEqual(
    [...text.matchAll(/\baskModel\(([^,]+),/g)].map((m) => m[1]),
    ["inCopy"],
  );
  // The only starts of agy: the review, in the copy, and the two questions that read no file (models and usage).
  assert.deepEqual(text.match(/run\("agy".*?\)/g), [
    'run("agy", args)',
    'run("agy", args, undefined, cwd)',
    'run("agy", args, 60_000)',
  ]);
  assert.match(text, /listing \?\?= run\("agy", args\)/);
  assert.match(text, /geminiLeft\(\(args\) => run\("agy", args, 60_000\)\)/);
  assert.match(
    text,
    /if \(what\.kind === "repo"\) writeMapOfCopy\(path\.join\(dir, "repo"\)\);/,
    "the weekly audit's map",
  );
  // Errors from outside the review are posted or printed too.
  assert.doesNotMatch(text, /(?:console\.error\(|skipped: \$\{)err\.message/);
  assert.equal(text.match(/\bpublicError\(err, ROOT\)/g)?.length, 2);
  assert.doesNotMatch(text, /"--add-dir"/, "the flags are askInCopy's");
});

test("every prompt says that the folder is a copy, and to write repository paths only", () => {
  const prompts = path.join(TOOLS, "gemini", "prompts");
  // The rail question is appended to the pull request prompt, which says it.
  for (const file of readdirSync(prompts).filter((f) => f !== "rail-audit.md")) {
    const text = readFileSync(path.join(prompts, file), "utf8").replace(/\s+/g, " ");
    assert.match(text, /Your working folder is a copy of the committed files/, file);
    assert.match(text, /write every path relative to the repository/, file);
  }
});

test("a worktree names the main checkout too, since that one holds the private files", () => {
  // .native, since a Windows temp folder may come as a short name (RUNNER~1), which git answers in full.
  const main = realpathSync.native(tempRepo());
  const worktree = path.join(realpathSync.native(makeTempDir("td-wt-")), "wt");
  sh("git", ["worktree", "add", "-q", "-b", "x", worktree], main);
  assert.deepEqual(checkouts(main), [main]);
  assert.deepEqual(checkouts(worktree), [worktree, main]);
  const err = new Error(`bad ${main}/.git/worktrees/wt/HEAD and ${worktree}/a.ts`);
  assert.equal(publicError(err, worktree), "bad .git/worktrees/wt/HEAD and a.ts");
  const noRepo = makeTempDir("no-repo-");
  assert.equal(publicError(new Error(`bad ${noRepo}/a.ts`), noRepo), "bad a.ts");
});

test("paths on this PC never reach a comment", () => {
  const home = String.raw`C:\Users\sam`;
  const copy = String.raw`C:\Users\sam\AppData\Local\Temp\gemini-audit-x1\repo`;
  const clean = (text) =>
    publicText(text, [copy, String.raw`C:\work\terminal-dusk`, String.raw`C:\work\terminal-dusk\wt\a`], home);
  const url = "file:///C:/Users/sam/AppData/Local/Temp/gemini-audit-x1/repo/src/a.ts";
  for (const [dirty, public_] of [
    [`[note] [a.ts:3](${url}#L3) is wrong`, "[note] a.ts:3 is wrong"],
    [`[blocker] ${url}:3 wrong`, "[blocker] src/a.ts:3 wrong"],
    [`[note] ${url.replace("C:", "c%3A")}:3`, "[note] src/a.ts:3"],
    [String.raw`[note] ${copy}\src\a.ts:3`, String.raw`[note] src\a.ts:3`],
    // The verdict reads only the literal tags (rails.mjs, findings).
    ["[blocker](file:///C:/x/a.ts) wrong", "[blocker] wrong"],
    ["[Note](file:///C:/x/a.ts) odd", "[Note] odd"],
    // A label with brackets, and a link that is never closed, on any drive.
    ["see [rows[0]](file:///D:/other/a.ts) here", "see [rows[0] here"],
    ["see [a.ts](file:///D:/other/a.ts", "see a.ts"],
    ["[a](file:///D:/x/a.ts) and [b](file:///D:/x/b.ts)", "a and b"],
    ["see c:/users/SAM/notes.txt", "see ~/notes.txt"],
    ["see /c/Users/sam/notes.txt", "see ~/notes.txt"],
    ["file:///c%3A/Users/sam/notes.txt", "~/notes.txt"],
    [String.raw`C:\work\terminal-dusk\docs\b.md`, String.raw`docs\b.md`],
    [String.raw`C:\work\terminal-dusk\wt\a\docs\b.md`, String.raw`docs\b.md`],
    [
      String.raw`fatal: Unable to create 'C:\Users\sam\AppData\Local\Temp\g\repo.index.lock'`,
      String.raw`fatal: Unable to create '~\AppData\Local\Temp\g\repo.index.lock'`,
    ],
    ["C:/Users/samantha and src/c/Users/sam", "C:/Users/samantha and src/c/Users/sam"],
    ["/home/sam/x and [docs](https://example.com)", "/home/sam/x and [docs](https://example.com)"],
  ])
    assert.equal(clean(dirty), public_);
  const root = "the root package.json, /root/x and file:///root/y";
  assert.equal(publicText(root, [], "/root"), "the root package.json, ~/x and ~/y");
  // eslint-disable-next-line sonarjs/publicly-writable-directories -- text only, no such folder is used
  assert.equal(publicText("at /tmp/a/repo/src/a.ts:1", ["/tmp/a/repo"], "/home/sam"), "at src/a.ts:1");
});
