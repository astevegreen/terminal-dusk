// PreToolUse (Bash): catch disguised versions of denied commands anywhere in a command line.
// Permission rules only match prefixes; this checks every part of a chained command.
// With --read-only (the reviewer), only a short list of inspection commands may run.
// With --unattended (night runs and sprint lanes), owner-only gh commands, skipping git's hooks and shell writes to CI
// workflows (which run with the repository's secrets once pushed) are blocked too.
// By day, gh auth and gh secret are `ask` rules. This hook lets gh api reads and gh repo view through, asks the
// owner about other gh repo commands and about gh api calls that delete, change settings or reach another host, and
// leaves every other gh api call to the permission rules and auto mode (the owner's change, 28 Nov 2026). It also
// asks before git's hooks are skipped in any spelling the `ask` rules' prefixes miss (git commit -anm, --no-verif);
// reading core.hooksPath changes nothing, so it runs.
import { existsSync } from "node:fs";
import path from "node:path";
import { readInput, lockedEntry, deny, decide, git, repoRootFor, canonical } from "./shared.mjs";
import { segments } from "./shell-words.mjs";
import { apiReads, apiNeedsOwner, unquote } from "./gh-api.mjs";

const READ_ONLY = process.argv.includes("--read-only");
const UNATTENDED = process.argv.includes("--unattended");
// Unattended, CI workflows are Locked too (shared.mjs, UNATTENDED_LOCKED); a task that needs one waits for a day session.
const DAY_SESSION = UNATTENDED
  ? " If the task needs it, comment `Blocked: needs a day session: <why>` on the issue and hand back STATUS: BLOCKED."
  : "";
const OWNER_ONLY_GH = new Set(["api", "repo", "auth", "secret"]);
const input = await readInput();
const command = String(input.tool_input?.command ?? "");
const cwd = input.cwd ?? process.cwd();

const NETWORK = new Set([
  "curl", "wget", "invoke-webrequest", "iwr", "invoke-restmethod", "irm", "start-bitstransfer",
]);
const READERS = new Set(["cat", "type", "get-content", "gc", "head", "tail", "less", "more", "bat"]);
const REMOVERS = new Set(["rm", "rmdir", "del", "erase", "rd", "remove-item", "ri"]);
const WRITERS = new Set(["out-file", "set-content", "add-content", "sc", "ac"]);
const COPIERS = new Set(["cp", "mv", "copy-item", "move-item", "copy", "move", "cpi", "mi"]);
const READ_ONLY_ALLOWED = [
  ["git", "diff"], ["git", "log"], ["git", "show"], ["git", "status"], ["git", "fetch"], ["git", "grep"],
  ["gh", "issue", "view"], ["gh", "pr", "view"], ["gh", "pr", "diff"], ["gh", "pr", "list"], ["gh", "pr", "checks"],
  ["head"], ["tail"], ["grep"], ["wc"], ["cat"], ["cut"],
];
const READ_ONLY_LIST = "git diff/log/show/status/fetch/grep (also as git -C <folder of this repo>), gh issue view, gh pr view/diff/list/checks, "
  + "head, tail, grep, wc, cat, cut, sed -n '<from>,<to>p' or cd <folder of this repo>";

// sed prints line ranges only: `sed -n 5p`, `sed -n '10,40p;60,99p' file`. Any other script could write a file (w),
// run a command (e) or edit in place (-i), and a word that bash expands could turn into an option or a script. So no
// `$` for the last line: the quotes around a word are gone here, and `$p` without them is a variable.
const SED_RANGE = /^\d+(,\+?\d+)?p$/;
const sedPrints = (args) =>
  args[0] === "-n" && (args[1] ?? "").split(";").every((s) => SED_RANGE.test(s)) && args.slice(2).every((a) => /^[^-]/.test(a) && !/["'`$*?[{\\]/.test(a));

// The .git folder that `dir` and its worktrees share, or null outside a repository.
const sharedGitDir = (dir) => {
  const found = git(["rev-parse", "--path-format=absolute", "--git-common-dir"], dir);
  return found && canonical(found);
};
// A folder of this repository or of one of its worktrees, written out in full: any other repository's config could name
// programs that a plain `git diff` or `git status` runs. A relative path counts only before any cd.
function ownFolder(word) {
  if (!word || /(^[-~])|["'`$*?[{]/.test(word)) return false;
  const dir = process.platform === "win32" ? word.replace(/^\/([a-z])(?=\/|$)/i, "$1:/") : word;
  if (moved && !path.isAbsolute(dir)) return false;
  const abs = path.resolve(cwd, dir);
  if (!existsSync(abs) || canonical(abs).split(/[\\/]/).some((part) => part.toLowerCase() === ".git")) return false;
  const own = sharedGitDir(cwd);
  return own !== null && sharedGitDir(abs) === own;
}
let moved = false; // a cd came earlier on the line

// The words after git with one leading `-C <folder of this repo>` taken out.
const withoutOwnFolder = (args) => (args[0] === "-C" && ownFolder(args[1]) ? args.slice(2) : args);
// git options that run a program: grep's pager (-O, --open-files-in-pager) and fetch's --upload-pack.
const GIT_RUNS = /^--(op|upl)|^-[^-ef]*O/;
// A git word that bash may turn into such an option: a variable or braces before a dash or in an option's name, `$'…'`,
// or a `$(…)` whose git command prints a dash first.
const MAY_BE_OPTION = /^(?:\$(?!\()|\{).*-|^-[^=]*[$`{]|^\$['"]|^\$\(.*=["']?-/s;

// Words bash reads before the command itself: assignments, wrappers with their options (`time -p`, `env -i`), the
// reserved words that start one, and the name in `function f {` or `coproc NAME {`.
const WRAPPERS = new Set(["env", "command", "exec", "sudo", "nohup", "time", "coproc"]);
const LEAD = new Set(["&", "!", "{", "if", "then", "else", "elif", "do", "while", "until"]);

function commandName(words) {
  let i = 0;
  while (i < words.length) {
    const w = words[i];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w) || LEAD.has(w)) i++;
    else if (WRAPPERS.has(w)) {
      i++;
      while (words[i]?.startsWith("-")) i++;
      if (w === "coproc" && words[i + 1] === "{") i += 2;
    } else if (w === "function") i += words[i + 2] === "{" ? 3 : 2;
    else break;
  }
  const name = (words[i] ?? "").split(/[\\/]/).pop().toLowerCase().replace(/\.(exe|cmd|bat|ps1)$/, "");
  return { name, args: words.slice(i + 1) };
}

// git's subcommand after global options such as -C <dir>, -c k=v, --no-pager.
function gitSub(args) {
  let i = 0;
  const globals = [];
  while (i < args.length && args[i].startsWith("-")) {
    globals.push(args[i]);
    if (["-C", "-c", "--git-dir", "--work-tree", "--namespace"].includes(args[i])) globals.push(args[++i]);
    i++;
  }
  return { sub: (args[i] ?? "").toLowerCase(), rest: args.slice(i + 1), globals };
}

// gh's subcommand, skipping -R/--repo <owner/repo>.
function ghSub(args) {
  const i = args.findIndex((a, j) => !a.startsWith("-") && !["-R", "--repo"].includes(args[j - 1]));
  return { sub: i < 0 ? undefined : args[i], rest: i < 0 ? [] : args.slice(i + 1) };
}

// The files a gh command sends to GitHub, never a .env file nor a glob that bash could expand to one: a field's file
// (-F/--field key=@file, in gh api and gh workflow run), gh api's --input, and gh issue, pr and release's -F,
// --body-file and --notes-file. Text in a body or a -f field is never read as a file name.
const FILE_FLAGS = { api: ["--input"], issue: ["-F", "--body-file"], pr: ["-F", "--body-file"], release: ["-F", "--notes-file"] };
function ghSendsEnv(args) {
  const { sub } = ghSub(args);
  const ws = args.map(unquote);
  // A flag's value: the next word, after `=`, or joined to a short flag (-F.env).
  const value = (flag, i) => {
    if (ws[i] === flag) return ws[i + 1];
    if (ws[i].startsWith(`${flag}=`)) return ws[i].slice(flag.length + 1);
    return flag === "-F" && ws[i].length > 2 && ws[i].startsWith("-F") ? ws[i].slice(2) : undefined;
  };
  const files = [];
  ws.forEach((_, i) => {
    for (const flag of FILE_FLAGS[sub] ?? []) files.push(value(flag, i));
    if (sub === "api" || sub === "workflow") for (const flag of ["-F", "--field"]) files.push(value(flag, i)?.match(/^[^=]*=@(.*)$/)?.[1]);
  });
  return files.some((f) => f && (isEnvFile(f) || /[*?[]/.test(f)));
}

// By day: "read" for gh api reads and gh repo view; "owner" for any other gh repo call and the gh api calls above;
// "write" for any other gh api call, which the permission rules and auto mode judge; null for anything else.
// A call bash might read differently from this hook (quotes glued to text, backslashes, a prefix such
// as GH_HOST=, a path to some other gh, or a $ or backtick that could run a command) is never a read.
function ghKind(seg) {
  const { name, args } = commandName(seg.words);
  if (name !== "gh") return null;
  const { sub, rest } = ghSub(args);
  if (sub !== "api" && sub !== "repo") return null;
  const exact = seg.plain && /^gh(\.exe)?$/i.test(seg.words[0]) && !seg.words.some((w) => /[$`]/.test(w));
  const reads = exact && (sub === "api" ? apiReads(rest) : rest.find((a) => !a.startsWith("-")) === "view");
  if (reads) return seg.redirects.length ? null : "read";
  return sub === "repo" || apiNeedsOwner(seg.words) ? "owner" : "write";
}

const isEnvFile = (p) => /^\.env(\..*)?$/i.test(path.basename(p ?? ""));
const worktreeRoot = () => repoRootFor(cwd, cwd);
const outside = (target) => {
  if (process.platform !== "win32" && /^[A-Za-z]:[\\/]/.test(target)) return true; // a Windows absolute path
  const root = worktreeRoot();
  const abs = canonical(path.resolve(cwd, target.replace(/^~(?=$|[\\/])/, process.env.HOME ?? process.env.USERPROFILE ?? "~")));
  const rel = path.relative(root, abs);
  return rel === "" || rel.startsWith("..") || path.isAbsolute(rel);
};

// A forced push: --force and its safer kinds, --mirror, a group of short options holding f (-uf), or a +refspec.
const FORCE_LONG = /^--(force(-with-lease|-if-includes)?(=.*)?|mirror)$/;
const forces = (a) => FORCE_LONG.test(a) || (/^-[a-zA-Z]+$/.test(a) && a.includes("f")) || a.startsWith("+");

// A push that deletes a remote branch: --delete or --prune or a start of either that git takes (--del, --pru), -d alone or in a group of
// short options (-ud; a group ends at -o, which takes a value), or a refspec with nothing before its colon (:task/1).
// A bare `:` pushes the matching branches and deletes nothing.
function pushDeletes(rest) {
  return rest.map(unquote).some((a) => (a.length >= 4 && "--delete".startsWith(a)) || (a.length >= 5 && "--prune".startsWith(a))
    || /^-[a-np-z46]*d/i.test(a)
    || (a.length > 1 && a.startsWith(":")));
}

// A git call in this part that pushes a branch deletion (pushDeletes).
function deletesRemoteBranch(seg) {
  const { name, args } = commandName(seg.words);
  if (name !== "git") return false;
  const { sub, rest } = gitSub(args);
  return sub === "push" && pushDeletes(rest);
}

function checkGit(sub, rest) {
  if (sub === "push") {
    if (rest.some(forces))
      return "force pushes are not allowed. Push a new branch instead.";
    const refs = rest.filter((a) => !a.startsWith("-"));
    if (refs.slice(1).some((r) => /(^|:)(refs\/heads\/)?main$/i.test(r)))
      return "pushing to main is not allowed. Push task/<n> and open a pull request.";
    if (refs.length <= 1 && git(["rev-parse", "--abbrev-ref", "HEAD"], cwd) === "main")
      return "this push would go to main. Switch to a task/<n> branch first.";
  }
  if (sub === "reset" && rest.includes("--hard")) return "git reset --hard can destroy work and is not allowed.";
  if (["clean", "rebase", "filter-branch", "filter-repo"].includes(sub))
    return `git ${sub} rewrites history or deletes files and is not allowed.`;
  return null;
}

// git takes any unambiguous start of a long option, so --no-veri and --no-verif skip hooks too.
const isNoVerify = (a) => a.length >= "--no-veri".length && "--no-verify".startsWith(a);
const COMMIT_LONG_VALUE = /^--(message|file|reuse-message|reedit-message|template|author|date|cleanup|fixup|squash|trailer|pathspec-from-file)$/;

// True when a git commit's options include -n, alone or in a group such as -anm. A group ends at the
// first option that takes a value (-m, -F, -C, -c, -t; -S and -u take theirs attached): -mn is the message "n".
function commitSkipsHooks(rest) {
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === "--") break;
    if (isNoVerify(a)) return true;
    if (COMMIT_LONG_VALUE.test(a)) i++;
    else if (/^-[^-]/.test(a)) {
      for (let j = 1; j < a.length; j++) {
        if (a[j] === "n") return true;
        if ("mFCct".includes(a[j])) {
          if (j === a.length - 1) i++;
          break;
        }
        if ("Su".includes(a[j])) break;
      }
    }
  }
  return false;
}

// git config names core.hooksPath to read it (git config core.hooksPath, --get, get) or to change it: a value after
// the name, an option that unsets, adds, replaces, renames, removes or edits, or a set or unset subcommand. Reading it
// changes nothing, so only a change counts as skipping the hooks (the owner's change, 28 Nov 2026).
function configChangesHooksPath(rest) {
  const i = rest.findIndex((a) => /^core\.hookspath$/i.test(a));
  if (i < 0) return false;
  if (rest.some((a) => /^--(un|ad|rep|ren|rem|ed)/i.test(a) || a === "-e" || /^(set|unset|rename-section|remove-section|edit)$/i.test(a)))
    return true;
  for (let j = i + 1; j < rest.length; j++) {
    if (/^(--default|--type|--file|-f|--blob)$/.test(rest[j])) j++; // the option's own value, not the key's
    else if (!rest[j].startsWith("-")) return true;
  }
  return false;
}

// Skipping git's hooks: --no-verify on commit or push, commit's -n, or core.hooksPath set from the command line or
// from git's environment (GIT_CONFIG_KEY_<n>, GIT_CONFIG_PARAMETERS). Quotes and backslashes are taken out first, so
// `core.'hooksPath'` counts too.
function skipsHooks(seg) {
  const words = seg.words.map(unquote);
  if (words.some((w) => /^GIT_CONFIG_(KEY_\d+|PARAMETERS)=.*core\.hookspath/i.test(w))) return true;
  const { name, args } = commandName(words);
  if (name !== "git") return false;
  const { sub, rest, globals } = gitSub(args);
  // -c core.hooksPath=x, -ccore.hooksPath=x, a bare -c core.hooksPath (git reads it as "true", a folder with no
  // hooks), or --config-env core.hooksPath=VAR (which gitSub reads as the subcommand).
  const setsHooksPath = (a) => /^(-c|--config-env=)?core\.hookspath(=|$)/i.test(a);
  if (globals.some(setsHooksPath) || setsHooksPath(sub)) return true;
  if (sub === "config") return configChangesHooksPath(rest);
  if (sub === "push") return rest.some(isNoVerify);
  return sub === "commit" && commitSkipsHooks(rest);
}

function check(seg) {
  const { name, args } = commandName(seg.words);
  const all = [...args, ...seg.redirects];
  if (seg.inputs.some(isEnvFile)) return ".env files hold secrets and must not be read.";

  if (READ_ONLY) {
    if (seg.redirects.length) return "the reviewer is read-only: output redirects are not allowed.";
    const own = name === "git" ? withoutOwnFolder(args) : args;
    const ok = READ_ONLY_ALLOWED.some((p) => p[0] === name && p.slice(1).every((w, i) => own[i] === w))
      || (name === "sed" && sedPrints(args)) || (name === "cd" && args.length === 1 && ownFolder(args[0]));
    if (name === "cd") moved = true;
    if (!ok) return `the reviewer is read-only: \`${seg.words.join(" ")}\` is not one of ${READ_ONLY_LIST}.`;
    // Words before the command, such as GIT_EXTERNAL_DIFF=x, env or command, could run something else.
    const lead = seg.words.slice(0, seg.words.length - args.length - 1);
    if (lead.some((w) => w !== "MSYS_NO_PATHCONV=1"))
      return "the reviewer is read-only: nothing may come before the command except MSYS_NO_PATHCONV=1.";
    if (args.some(isEnvFile)) return "the reviewer is read-only: .env files hold secrets and must not be read.";
    if (name === "grep" && args.some((a) => /^-[a-zA-Z]*[rRd]/.test(a) || /^--(recursive|dereference-recursive|directories)/.test(a)))
      return "the reviewer is read-only: search files with the Grep tool, not a recursive grep.";
    if (name === "git" && gitSub(args).sub === "fetch" && own.some((a) => a.includes(":")))
      return "the reviewer is read-only: git fetch may update origin's branches, not write a local one.";
    if (name === "git" && (args.some((a) => /^--output(=|$)/.test(a)) || gitSub(args).globals.includes("-c")))
      return "the reviewer is read-only: git --output and -c are not allowed.";
    if (name === "git" && own.some((a) => MAY_BE_OPTION.test(a) || MAY_BE_OPTION.test(unquote(a))))
      return "the reviewer is read-only: git's options must be written out, not built by the shell.";
    if (name === "git" && own.slice(1).map(unquote).some((a) => /^--output(=|$)/.test(a) || (GIT_RUNS.test(a) && (a.startsWith("--") || own[0] === "grep"))))
      return "the reviewer is read-only: git options that write a file or run a program are not allowed.";
    return null;
  }

  if (name === "git") {
    const { sub, rest } = gitSub(args);
    const why = checkGit(sub, rest);
    if (why) return why;
  }
  if (UNATTENDED && name === "gh") {
    const { sub } = ghSub(args);
    if (OWNER_ONLY_GH.has(sub)) return `gh ${sub} is owner-only and can't run unattended. Ask the owner on the issue instead.`;
  }
  if (UNATTENDED && deletesRemoteBranch(seg))
    return "deleting a remote branch needs the owner's OK and can't run unattended. Leave it: the daily cleanup removes merged branches.";
  if (UNATTENDED && skipsHooks(seg))
    return "skipping git's hooks (--no-verify, -n or core.hooksPath) needs the owner's OK and can't run unattended. Fix what the hook reports instead.";
  if (NETWORK.has(name) || /\bnet\.webclient\b/i.test(seg.words.join(" ")))
    return `${name} reaches the network, which agents may not do from the shell.`;
  if (READERS.has(name) && args.some(isEnvFile)) return ".env files hold secrets and must not be read.";
  // gh secret set --env-file is the owner's own upload (gh secret always asks).
  if (name === "gh" && ghSub(args).sub !== "secret" && ghSendsEnv(args))
    return ".env files hold secrets and must not be sent (nor a glob, which could expand to one).";
  if (REMOVERS.has(name)) {
    const recursive = args.some((a) => /^-[a-zA-Z]*[rR]/.test(a) || /^--recursive$/i.test(a) || /^-recurse$/i.test(a) || /^\/s$/i.test(a));
    const targets = args.filter((a) => !a.startsWith("-") && !/^\/[a-z]$/i.test(a));
    if (recursive && targets.some(outside)) return "recursive delete outside the current worktree is not allowed.";
    const locked = targets.map((t) => lockedEntry(t, cwd, { unattended: UNATTENDED })).find(Boolean);
    if (locked) return `${locked} is Locked; deleting it is not allowed.${DAY_SESSION}`;
  }
  const writeTargets = [...seg.redirects];
  if (name === "tee") writeTargets.push(...args.filter((a) => !a.startsWith("-")));
  if (WRITERS.has(name)) writeTargets.push(...args.filter((a) => !a.startsWith("-")));
  if (COPIERS.has(name)) writeTargets.push(...args.filter((a) => !a.startsWith("-")).slice(-1));
  if (name === "sed" && args.some((a) => /^-[a-zA-Z]*i/.test(a) || a.startsWith("--in-place")))
    writeTargets.push(...args.filter((a) => !a.startsWith("-")).slice(1));
  const locked = writeTargets.filter((t) => t && !/^(\/dev\/null|nul|\$null)$/i.test(t)).map((t) => lockedEntry(t, cwd, { unattended: UNATTENDED })).find(Boolean);
  if (locked) return `${locked} is Locked; writing to it from the shell is not allowed.${DAY_SESSION}`;
  if (all.some((a) => isEnvFile(a)) && seg.redirects.some(isEnvFile)) return ".env files hold secrets and must not be touched.";
  return null;
}

const { list: segs, complete, unsure } = segments(command);
for (const seg of segs) {
  const why = check(seg);
  if (why) deny(`Blocked by bash-guard: ${why}`);
}
// The reader may have misread the rest of such a line, so nobody can vouch for what it runs (shell-words.mjs).
if (unsure) {
  const why = "it can't be sure what this line runs: the word case inside $(…) or <(…) may start a statement that hides a command.";
  if (READ_ONLY || UNATTENDED) deny(`Blocked by bash-guard: ${why} Write it with if, or in a script file.`);
  decide("ask", `bash-guard: ${why} Check the whole line before it runs.`);
}

if (!READ_ONLY && !UNATTENDED) {
  if (segs.some(skipsHooks))
    decide("ask", "bash-guard: skipping git's hooks (--no-verify, -n or core.hooksPath) needs the owner's OK.");
  if (segs.some(deletesRemoteBranch))
    decide("ask", "bash-guard: deleting a remote branch (git push --delete, -d or :branch) needs the owner's OK.");
  // Any other gh api write (a comment, a label, a loop over issues) goes to the permission rules and auto mode.
  const kinds = segs.map(ghKind);
  if (kinds.includes("owner"))
    decide("ask", "bash-guard: gh repo commands other than view, and gh api calls that delete, change settings or reach another host, need the owner's OK.");
  if (complete && kinds.length && kinds.every((k) => k === "read"))
    decide("allow", "bash-guard: read-only gh api or gh repo view call.");
}
