// Which model answered and who was passed over: a model's name, when a used-up quota comes back, the quota memory
// shared by every repo on this PC, and the rotation through the models (split from agy.mjs, which exports all of it).
import { readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

// A model's name for the report, from its id: "gemini-4-hydrogen-high" is "Gemini 4 Hydrogen (high)",
// and "gemini-helium-high", which has no version, "Gemini Helium (high)".
export function modelName(model) {
  const m = /^(.+)-(low|medium|high|xhigh|max)$/.exec(model);
  if (!m) return model;
  const name = m[1]
    .replace(/(\d)-(?=\d)/g, "$1.")
    .split("-")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
  return `${name} (${m[2]})`;
}

// agy says when a used-up quota comes back ("Resets in 151h45m8s"); without that, the model is tried again in an hour.
export function resetsAt(message, now) {
  const m = /resets in (?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/i.exec(message);
  const [h, min, s] = [m?.[1], m?.[2], m?.[3]].map((n) => Number(n ?? 0));
  return new Date(now + (((h * 60 + min) * 60 + s) * 1000 || 3_600_000));
}

// The weekly gauge (owner, 22 Dec 2026): agy reads a high-risk change only while more than this share of the week's
// Gemini usage is left; at or below it a second, fresh reviewer on Opus reads the change instead. Rails never ask it.
export const GAUGE_MIN = 0.4;
// The share of the week's Gemini usage left, 0 to 1, from agy's own `/usage` (it costs no tokens), or null when it
// can't be read: agy missing, failing or too old, or its JSON changed. run(args) must start agy without a shell: Git Bash
// rewrites `/usage` into a path.
export function geminiLeft(run) {
  try {
    const r = run(["-p", "/usage", "--output-format", "json"]);
    if (r.error || r.status !== 0) return null;
    const { groups } = JSON.parse(r.stdout).command.data;
    const left = groups.flatMap((g) => g.buckets ?? []).find((b) => b.id === "gemini-weekly")?.remaining_fraction;
    return Number.isFinite(left) ? left : null;
  } catch {
    return null;
  }
}
// Whether agy is asked at this gauge. An unreadable one asks: a failure then has its own verdict (rails.mjs, decide).
export const gaugeAllows = (left) => left === null || left > GAUGE_MIN;

// Remembers which models are out of usage and until when, so a review skips them instead of spending about
// 40 seconds finding out again. One file serves every repo on this PC, because the quota is the account's.
export const QUOTA_FILE = path.join(os.tmpdir(), "agy-quota.json");

// fs stands in for the file calls in the tests.
const FS = { readFileSync, writeFileSync, rename: renameSync, rmSync };
export function quotaFile(file = QUOTA_FILE, fs = FS) {
  const read = () => {
    try {
      return JSON.parse(fs.readFileSync(file, "utf8"));
    } catch {
      return {};
    }
  };
  return {
    outUntil(model, now) {
      const t = Date.parse(read()[model]);
      return t > now ? new Date(t) : null;
    },
    markOut(model, until) {
      // The whole file, then a rename: several repos' reviews share it, so a reader never sees half of one.
      const tmp = `${file}.${process.pid}.tmp`;
      try {
        fs.writeFileSync(tmp, JSON.stringify({ ...read(), [model]: until.toISOString() }, null, 2));
        fs.rename(tmp, file);
      } catch {
        // A review never fails because it could not write down a quota. The clean-up has its own catch: on Windows
        // the temp file can still be held (EPERM), and that error would otherwise fail the review instead of moving
        // on to the next model.
        try {
          fs.rmSync(tmp, { force: true });
        } catch {
          // Left behind; the next write replaces it.
        }
      }
    },
  };
}

// A used-up quota says so, or says when it resets. A per-minute rate limit can mention a quota too
// ("Quota exceeded for quota metric ... per minute"), so the word alone only means busy.
const USED_UP = /individual quota|resets in/i;
// Not used up, so tried again next time, but this model won't answer now: it is too busy, too slow for the time
// limit, it tried a command (models differ in keeping to "run no command"), or Google has retired it.
const PASS_ON = [
  [/quota|rate.?limit|resource.?exhausted|\b429\b|overloaded|capacity/i, "was too busy"],
  [/ran out of time/, "ran out of time"],
  [/handshake did not finish/, "could not be reached through the proxy tunnel in time"],
  [/ran out of room/, "ran out of room for its answer"],
  [/not allowed to do/, "tried a command it may not run"],
  [/not on the Gemini API/, "is not on the Gemini API"],
  // agy's words for an id it does not have (19 Nov 2026): reached only when `agy models` could not be read.
  [/not recognized as a known model/, "is no longer offered by agy"],
];

const when = (d) =>
  d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const passedOver = (p) => {
  const state = p.until ? `is out of usage until ${when(p.until)}` : p.why;
  return `${modelName(p.model)} ${state}`;
};

// Asks each model in turn until one answers, skipping any the store knows is out of usage. Running out of
// usage, or any reason in PASS_ON, moves on to the next model; anything else (agy missing, not signed in)
// would fail the same way on every model, so it is thrown with the model's name in front.
// Returns { model, response, passed, seconds, tokens }: passed lists the models it went past, for the report;
// seconds and tokens cover the whole call, for the ledger (tokens null when agy reported none). `ask(model, meter)`
// may add to meter.tokens (askModel's meter). An error it throws carries seconds and tokens too.
export function askFirstAvailable(models, ask, store = quotaFile(), now = Date.now) {
  const passed = [];
  const meter = { tokens: 0 };
  const start = now();
  const spent = () => ({ seconds: Math.round((now() - start) / 100) / 10, tokens: meter.tokens || null });
  const fail = (message, cause) => Object.assign(new Error(message, cause ? { cause } : undefined), spent());
  for (const model of models) {
    const until = store.outUntil(model, now());
    if (until) {
      passed.push({ model, until });
      continue;
    }
    try {
      const response = ask(model, meter);
      return { model, response, passed, ...spent() };
    } catch (err) {
      if (err.stop) throw fail(`${modelName(model)}: ${err.message}`, err);
      const why = PASS_ON.find(([pattern]) => pattern.test(err.message))?.[1];
      if (USED_UP.test(err.message)) {
        const reset = resetsAt(err.message, now());
        store.markOut(model, reset);
        passed.push({ model, until: reset });
      } else if (why) passed.push({ model, why });
      else throw fail(`${modelName(model)}: ${err.message}`, err);
    }
  }
  throw fail(`no model answered: ${passed.map(passedOver).join("; ")}`);
}

// One line for the report: which model answered, how deep a review it was and why, and whom it stood in for.
export function byLine({ model, depth, why, passed = [] }) {
  return [`${modelName(model)}, a ${depth} review because ${why}.`, ...passed.map((p) => `${passedOver(p)}.`)].join(
    " ",
  );
}
