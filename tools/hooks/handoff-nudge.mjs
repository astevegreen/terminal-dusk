// Stop and SessionStart hook for the /handoff skill (the notes themselves: tools/handoff-notes.mjs).
// Stop: once the conversation passes the handoff line (240k, its own setting; see handoffLine), send Claude back
// to write a handoff before the turn ends (exit 2). Ported from the root's .claude/hooks/handoff-nudge.mjs
// (handoffLine, compactWindow). Fires once per session, and again only after the context drops below the
// line (a compaction) and climbs past it again. Held while background work runs, so a note never says
// "still running"; skipped for the night shift, which has no owner to resume it.
// SessionStart (startup, clear): file open notes that leave nothing to do, tell the owner about open notes, and
// tell Claude which are over STALE_DAYS old so it can close the finished ones when asked.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { readInput } from "./shared.mjs";
import { openNotes, STALE_DAYS, storeDir, sweep } from "../handoff-notes.mjs";

const HANDOFF_AT = 240_000; // the handoff line, set apart from the compact window; CLAUDE_HANDOFF_LINE overrides it
const NOTE_ROOM = 60_000; // never later than this before the window: compaction starts ~33k early, the note needs the rest
const GROWTH = 50_000; // this far past the session's first call where the window allows, so a resume turn isn't nudged at once
const DEFAULT_WINDOW = 300_000; // this repo's auto-compact window when neither the env var nor user settings name one
const STALE_MS = 2 * 60 * 60 * 1000;
const input = await readInput();
if (input.hook_event_name === "SessionStart") sessionStart();
else stop();

function sessionStart() {
  let notes = [];
  let swept = { filed: [], stale: [] };
  try {
    const cwd = input.cwd ?? process.cwd();
    swept = sweep({ cwd });
    notes = openNotes(storeDir(cwd));
  } catch {
    process.exit(0);
  }
  const lines = [];
  if (swept.filed.length) lines.push(`Filed ${swept.filed.length} handoff note(s) that said Complete with nothing outstanding.`);
  if (notes.length > 0)
    lines.push(
      notes.length === 1
        ? `Open handoff note: ${notes[0].name}. Type /handoff resume to continue it.`
        : `${notes.length} open handoff notes, newest ${notes[0].name}. Type /handoff resume to pick one.`,
    );
  if (lines.length === 0) process.exit(0);
  const out = {};
  if (swept.stale.length) {
    lines.push(`${swept.stale.length} of them are over ${STALE_DAYS} days old; ask Claude to close the finished ones.`);
    out.hookSpecificOutput = {
      hookEventName: "SessionStart",
      additionalContext:
        `Open handoff notes over ${STALE_DAYS} days old: ${swept.stale.join(", ")}. When the owner asks, check each ` +
        "against the repo and close the finished or overtaken ones: `node tools/handoff-notes.mjs close <name> <reason>`.",
    };
  }
  out.systemMessage = lines.join(" ");
  process.stdout.write(JSON.stringify(out));
  process.exit(0);
}

function stop() {
  if (!input.transcript_path || !input.session_id) process.exit(0);
  let entries;
  try {
    entries = readFileSync(input.transcript_path, "utf8").split("\n").filter(Boolean).map((line) => {
      try { return JSON.parse(line); } catch { return null; }
    }).filter((e) => e && !e.isSidechain);
  } catch {
    process.exit(0);
  }
  if (nightShift(entries)) process.exit(0);

  const window = compactWindow(entries);
  const start = startSize(entries);
  const line = handoffLine(window, start);
  const context = contextSize(entries);
  const dir = path.join(os.tmpdir(), "terminal-dusk-handoff");
  const marker = path.join(dir, String(input.session_id).replace(/[^\w-]/g, ""));
  if (context < line) {
    rmSync(marker, { force: true });
    process.exit(0);
  }
  // No marker while background work runs: the nudge comes on the turn after its notification.
  if (existsSync(marker) || running(entries)) process.exit(0);
  mkdirSync(dir, { recursive: true });
  writeFileSync(marker, String(context));
  if (savedThisTurn(entries)) process.exit(0);

  process.stderr.write(
    `The conversation is ${Math.round(context / 1000)}k tokens, past the handoff line ` +
      `(${Math.round(line / 1000)}k: the handoff line, held ${NOTE_ROOM / 1000}k under the ${Math.round(window / 1000)}k ` +
      `auto-compact window and, where that allows, ${GROWTH / 1000}k past the ${Math.round(start / 1000)}k this session started at). ` +
      `Before this turn ends, write a handoff ` +
      `with the handoff skill (/handoff). If the gate is red, get it green first; a question you were about ` +
      `to ask the owner goes under Decide first. If the task is finished and nothing waits on the owner or a ` +
      `run, write no note: put future work on docs/follow-ups.md, close this session's own open notes, and ` +
      `tell the owner in one line that nothing is left to hand off.\n`,
  );
  process.exit(2);
}

// The handoff line: its own setting (CLAUDE_HANDOFF_LINE, else 240k), not a share of the compact window. It moves
// later to sit GROWTH past the session's start, and earlier to leave NOTE_ROOM before the window. The window wins:
// a session starting within GROWTH + NOTE_ROOM of the window gets the line NOTE_ROOM under the window.
export function handoffLine(window, start, env = process.env) {
  const own = Number(env.CLAUDE_HANDOFF_LINE) > 0 ? Number(env.CLAUDE_HANDOFF_LINE) : HANDOFF_AT;
  return Math.min(Math.max(own, start + GROWTH), window - NOTE_ROOM);
}

// The auto-compact window this session really has: the env var, else the user settings' per-model
// `modelSettings.<model>.autoCompactWindow` for the model of the latest call, else DEFAULT_WINDOW.
export function compactWindow(entries, env = process.env, settingsPath = path.join(os.homedir(), ".claude", "settings.json")) {
  const fromEnv = Number(env.CLAUDE_CODE_AUTO_COMPACT_WINDOW);
  if (fromEnv > 0) return fromEnv;
  const model = entries.findLast((e) => e.type === "assistant" && e.message?.model)?.message.model;
  if (model) {
    try {
      const settings = JSON.parse(readFileSync(settingsPath, "utf8"));
      const base = String(model).split("[")[0]; // "claude-opus-5-5[1m]" finds the "claude-opus-5-5" entry
      const n = Number(settings.modelSettings?.[model]?.autoCompactWindow ?? settings.modelSettings?.[base]?.autoCompactWindow);
      if (n > 0) return n;
    } catch {
      // unreadable settings: fall through to the default
    }
  }
  return DEFAULT_WINDOW;
}

// What the latest model call read, cached or not.
function contextSize(entries) {
  for (let i = entries.length - 1; i >= 0; i--) {
    const usage = entries[i].type === "assistant" && entries[i].message?.usage;
    if (usage) return tokens(usage);
  }
  return 0;
}

// What the session's first model call read: the system prompt, tools, rules and first message, before any work.
function startSize(entries) {
  const first = entries.find((e) => e.type === "assistant" && e.message?.usage);
  return first ? tokens(first.message.usage) : 0;
}

function tokens(usage) {
  return (usage.input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0);
}

function textOf(content) {
  if (typeof content === "string") return content;
  return Array.isArray(content) ? content.map((p) => p?.text ?? "").join("") : "";
}

function toolUses(entries) {
  return entries.flatMap((e) => (e.type === "assistant" && Array.isArray(e.message?.content) ? e.message.content : []))
    .filter((p) => p?.type === "tool_use");
}

// A message the owner typed: not a tool result, not a meta entry, not a background-task notification.
function isOwnerMessage(e) {
  if (e.type !== "user" || e.isMeta) return false;
  const content = e.message?.content;
  const typed = typeof content === "string" || (Array.isArray(content) && content.some((p) => p?.type === "text"));
  return typed && !textOf(content).trimStart().startsWith("<task-notification>");
}

function nightShift(entries) {
  const first = entries.find(isOwnerMessage);
  if (first && textOf(first.message.content).includes("/night-shift")) return true;
  return toolUses(entries).some((p) => p.name === "Skill" && p.input?.skill === "night-shift");
}

function savedThisTurn(entries) {
  const start = entries.findLastIndex(isOwnerMessage);
  return toolUses(entries.slice(start + 1)).some((p) => /handoff-notes\.mjs"?\s+save\b/.test(String(p.input?.command ?? "")));
}

// Background calls (a shell run_in_background, an async Agent) whose <task-notification> has not arrived.
// A launch older than STALE_MS counts as finished: a task that was stopped or lost never notifies.
function running(entries) {
  const calls = new Map();
  const started = new Set();
  const finished = new Set();
  for (const e of entries) {
    const content = e.message?.content;
    if (e.type === "assistant" && Array.isArray(content)) {
      for (const p of content.filter((x) => x?.type === "tool_use")) {
        const shell = p.input?.run_in_background === true;
        calls.set(p.id, { at: Date.parse(e.timestamp ?? ""), shell, agent: p.name === "Agent" || p.name === "Task" });
      }
    }
    if (e.type === "user" && Array.isArray(content)) {
      // Judged by the launching call and the result's opening words: a foreground command's output can
      // contain the same phrases (a grep of a transcript does).
      for (const p of content.filter((x) => x?.type === "tool_result")) {
        const call = calls.get(p.tool_use_id);
        const text = textOf(p.content).trimStart();
        if ((call?.shell && text.startsWith("Command running in background")) || (call?.agent && text.startsWith("Async agent launched")))
          started.add(p.tool_use_id);
      }
    }
    const raw = JSON.stringify(e);
    if (raw.includes("task-notification")) for (const m of raw.matchAll(/<tool-use-id>(toolu_\w+)<\/tool-use-id>/g)) finished.add(m[1]);
  }
  const now = Date.now();
  return [...started].some((id) => !finished.has(id) && !(now - calls.get(id).at > STALE_MS));
}
