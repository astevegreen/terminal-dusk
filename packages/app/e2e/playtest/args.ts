// run.ts's command line: which testers play which game, and how the round is run.
import { randomInt } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_IMG_WIDTH, MIN_IMG_WIDTH, VIEWPORT } from "./coords.ts";
import { PERSONAS } from "./personas.ts";
import { getPlant } from "./plants.ts";
import { GAME_DEFAULTS, GAMES, ONLINE_ROLES, SIGN_INS } from "./games.ts";
import type { GameKind, OnlineRole, SignInWay } from "./games.ts";
import type { AiTier } from "./session.ts";

export const RUNNERS = ["claude-cli", "anthropic-api", "openai-api", "gemini-api", "human"] as const;
export type Runner = (typeof RUNNERS)[number];
export const AI_TIERS: readonly AiTier[] = ["easy", "medium", "hard"];

const PREFIXES: Record<string, Runner> = {
  claude: "claude-cli",
  anthropic: "anthropic-api",
  openai: "openai-api",
  gemini: "gemini-api",
};
for (const r of RUNNERS) PREFIXES[r] = r;

export type Job = { runner: Runner; model: string };

/** Which runner plays a model: a known prefix before the first ":" picks it; anything else is the whole name. */
export function parseModel(spec: string, defaultRunner: Runner = "claude-cli"): Job {
  const colon = spec.indexOf(":");
  const runner = colon > 0 ? PREFIXES[spec.slice(0, colon)] : undefined;
  if (runner) {
    const model = spec.slice(colon + 1);
    if (!model) throw new Error(`No model after the prefix in "${spec}"`);
    return { runner, model };
  }
  return { runner: defaultRunner, model: spec };
}

export type Options = {
  models: string[];
  personas: string[];
  runner: Runner;
  game: GameKind;
  ai: AiTier;
  /** The online game only: how the tester meets the rival. */
  onlineRole: OnlineRole | null;
  /** The online game only: how the tester signs in. */
  signIn: SignInWay | null;
  /** The page's random numbers start here, so every tester of the round is dealt the same game. */
  seed: number;
  turns: number;
  concurrency: number;
  timeoutMin: number;
  probeOnly: boolean;
  imgWidth: number;
  keepScreenshots: number;
  stallLimit: number;
  repeat: number;
  probeModel: string | null;
  triage: boolean;
  triageModel: string;
  plant: string | null;
  compare: string | null;
  jobs: Job[];
  disabledPlugins?: string[];
};

type NumberKey = "turns" | "concurrency" | "timeoutMin" | "imgWidth" | "keepScreenshots" | "stallLimit" | "repeat";
const NUMBER_FLAGS: Record<string, [NumberKey | "seed", number]> = {
  "--turns": ["turns", 1],
  "--concurrency": ["concurrency", 1],
  "--timeout-min": ["timeoutMin", 1],
  "--img-width": ["imgWidth", 1],
  "--keep-screenshots": ["keepScreenshots", 0],
  "--stall-limit": ["stallLimit", 0],
  "--repeat": ["repeat", 1],
  "--seed": ["seed", 1],
};

function parseCount(flag: string, raw: string): number {
  const min = NUMBER_FLAGS[flag]![1];
  const n = Number(raw);
  if (!/^\d+$/.test(raw.trim()) || !Number.isSafeInteger(n) || n < min)
    throw new Error(`${flag} must be a whole number${min ? " above 0" : ", 0 or more"} (got "${raw}")`);
  return n;
}

const toList = (v: string): string[] =>
  v
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
function oneOf<T extends string>(flag: string, list: readonly T[], v: string): T {
  const found = list.find((x) => x === v);
  if (!found) throw new Error(`${flag} must be one of ${list.join(", ")} (got "${v}")`);
  return found;
}
const VALUE_FLAGS: Record<string, (o: Options, v: string) => void> = {
  "--models": (o, v) => (o.models = toList(v)),
  "--personas": (o, v) => (o.personas = toList(v)),
  "--runner": (o, v) => (o.runner = oneOf("--runner", RUNNERS, v)),
  "--game": (o, v) => (o.game = oneOf("--game", GAMES, v)),
  "--ai": (o, v) => (o.ai = oneOf("--ai", AI_TIERS, v)),
  "--online-role": (o, v) => (o.onlineRole = oneOf("--online-role", ONLINE_ROLES, v)),
  "--sign-in": (o, v) => (o.signIn = oneOf("--sign-in", SIGN_INS, v)),
  "--probe-model": (o, v) => (o.probeModel = v),
  "--triage-model": (o, v) => (o.triageModel = v),
  "--plant": (o, v) => (o.plant = v),
  "--compare": (o, v) => (o.compare = v),
};

function validate(o: Options): void {
  if (!o.models.length) throw new Error("--models needs at least one model");
  if (o.plant) getPlant(o.plant);
  if (o.onlineRole && o.game !== "online") throw new Error("--online-role is for --game online only");
  if (o.signIn && o.game !== "online") throw new Error("--sign-in is for --game online only");
  if (o.compare && !existsSync(join(o.compare, "round.json")))
    throw new Error(`--compare: no round.json in ${o.compare}`);
  if (o.runner === "human") return;
  for (const p of o.personas) if (!PERSONAS[p]) throw new Error(`Unknown persona: ${p}`);
  if (o.imgWidth < MIN_IMG_WIDTH || o.imgWidth > VIEWPORT.width)
    throw new Error(`--img-width must be a whole number from ${MIN_IMG_WIDTH} to ${VIEWPORT.width}`);
}

function readFlags(argv: string[], o: Options): void {
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === "--probe-only" || a === "--triage") {
      o[a === "--triage" ? "triage" : "probeOnly"] = true;
      continue;
    }
    if (!(a in NUMBER_FLAGS) && !(a in VALUE_FLAGS)) throw new Error(`Unknown argument: ${a}`);
    const v = argv[i + 1];
    if (v === undefined || v.startsWith("--")) throw new Error(`${a} needs a value`);
    i++;
    const numeric = NUMBER_FLAGS[a];
    if (numeric) o[numeric[0]] = parseCount(a, v);
    else VALUE_FLAGS[a]!(o, v);
  }
}

/** The round's options; `randomSeed` gives the seed when --seed is not set. */
export function parseArgs(argv: string[], randomSeed: () => number = () => randomInt(1, 2_000_000_000)): Options {
  const o: Options = {
    models: ["haiku", "sonnet", "opus"],
    personas: Object.keys(PERSONAS),
    runner: "claude-cli",
    game: "free",
    ai: "easy",
    onlineRole: null,
    signIn: null,
    seed: 0,
    turns: 0,
    concurrency: 3,
    timeoutMin: 0,
    probeOnly: false,
    imgWidth: DEFAULT_IMG_WIDTH,
    keepScreenshots: 6,
    stallLimit: 25,
    repeat: 1,
    probeModel: null,
    triage: false,
    triageModel: "opus",
    plant: null,
    compare: null,
    jobs: [],
  };
  readFlags(argv, o);
  if (!o.seed) o.seed = randomSeed();
  // 0 means not given (the flags take 1 or more): the game's own defaults (games.ts).
  if (!o.turns) o.turns = GAME_DEFAULTS[o.game].turns;
  if (!o.timeoutMin) o.timeoutMin = GAME_DEFAULTS[o.game].timeoutMin;
  validate(o);
  if (o.game === "online") {
    o.onlineRole ??= "host";
    o.signIn ??= "ready";
  }
  // Two pairs searching at once could be matched across, and leave a tester playing another tester.
  if (o.onlineRole === "ranked") o.concurrency = 1;
  if (o.runner === "human") {
    // One player, the owner; a model or persona would mean nothing here.
    return {
      ...o,
      models: ["owner"],
      personas: ["owner"],
      concurrency: 1,
      jobs: [{ runner: "human", model: "owner" }],
    };
  }
  return { ...o, jobs: o.models.map((m) => parseModel(m, o.runner)) };
}

/** The tester's folder: the bare model for claude-cli, the runner too otherwise, and which play when repeated. */
export function jobName({ runner, model }: Job, persona: string, play = 1, repeat = 1): string {
  const who = runner === "claude-cli" ? model : `${runner.replace(/-api$/, "")}-${model}`;
  const base = runner === "human" ? "owner" : `${who.replace(/[^\w.-]+/g, "-")}-${persona}`;
  return repeat > 1 ? `${base}-r${play}` : base;
}
