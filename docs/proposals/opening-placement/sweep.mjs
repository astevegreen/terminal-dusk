// A one-off measurement for docs/proposals/opening-placement.md, kept so its numbers can be repeated; not a tool.
// node sweep.mjs <repo> <A|B> <amount> <nocontrol|free> <placements> <games> <outFile>
// Random legal opening placements from a side's list, each played by tools/balance/run.mjs (Medium v Medium).
// It writes each placement's numbers file to a "numbers" folder next to <outFile>; put <outFile> outside the repo.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const [repo, option, amountText, limit, placementsText, gamesText, outFile] = process.argv.slice(2);
if (!["A", "B"].includes(option) || !["nocontrol", "free"].includes(limit)) {
  throw new Error('The list is A or B, and the limit is "nocontrol" or "free".');
}
const amount = Number(amountText);
const placements = Number(placementsText);
const games = Number(gamesText);

const LISTS = {
  A: {
    lio: [
      "canada",
      "mexico",
      "united-kingdom",
      "france",
      "germany",
      "italy",
      "greece",
      "turkey",
      "japan",
      "south-korea",
      "australia",
      "israel",
      "saudi-arabia",
    ],
    sae: [
      "belarus",
      "ukraine",
      "kazakhstan",
      "kyrgyzstan",
      "tajikistan",
      "azerbaijan",
      "serbia",
      "north-korea",
      "pakistan",
      "cuba",
      "syria",
      "libya",
      "iraq",
      "iran",
    ],
  },
  B: {
    lio: ["canada", "mexico", "united-kingdom", "france", "germany", "italy", "japan", "israel"],
    sae: ["belarus", "kazakhstan", "kyrgyzstan", "tajikistan", "serbia", "north-korea", "cuba", "syria"],
  },
};

const scenario = JSON.parse(fs.readFileSync(path.join(repo, "packages/content/scenarios/six-region-map.json"), "utf8"));
const stability = Object.fromEntries(scenario.map.countries.map((c) => [c.id, c.stability]));
const fixed = scenario.map.startingInfluence;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function place(list, random) {
  const inf = {};
  for (let point = 0; point < amount; point++) {
    const legal = list.filter((id) => limit === "free" || (inf[id] ?? 0) + 1 < stability[id]);
    if (legal.length === 0) break;
    const id = legal[Math.floor(random() * legal.length)];
    inf[id] = (inf[id] ?? 0) + 1;
  }
  return inf;
}

const tag = `${option}${amount}${limit}`;
const results = [];
const dir = path.join(path.dirname(outFile), "numbers");
fs.mkdirSync(dir, { recursive: true });
for (let i = 0; i < placements; i++) {
  const random = rng(1000 * amount + i + (option === "B" ? 500 : 0) + (limit === "free" ? 250 : 0));
  const lio = place(LISTS[option].lio, random);
  const sae = place(LISTS[option].sae, random);
  const entries = fixed.map((e) => ({ ...e }));
  for (const [country, n] of Object.entries(lio)) entries.push({ country, lio: n, sae: 0 });
  for (const [country, n] of Object.entries(sae)) entries.push({ country, lio: 0, sae: n });
  const file = path.join(dir, `${tag}-${i}.json`);
  fs.writeFileSync(file, JSON.stringify({ name: `${tag} placement ${i}`, startingInfluence: entries }));
  const run = spawnSync(
    process.execPath,
    [
      "tools/balance/run.mjs",
      "--scenario",
      "six-region",
      "--games",
      String(games),
      "--seed",
      `op-${tag}-${i}`,
      "--lio-tier",
      "medium",
      "--sae-tier",
      "medium",
      "--numbers",
      file,
      "--json",
    ],
    { cwd: repo, encoding: "utf8", maxBuffer: 1 << 28 },
  );
  if (run.status !== 0) throw new Error(run.stderr);
  const report = JSON.parse(run.stdout);
  results.push({
    i,
    lio,
    sae,
    lioWins: report.sides.lio.wins,
    saeWins: report.sides.sae.wins,
    draws: report.sides.lio.draws,
  });
}
const shares = results.map((r) => r.lioWins / games);
const summary = {
  tag,
  games: placements * games,
  lioShare: shares.reduce((a, b) => a + b, 0) / shares.length,
  min: Math.min(...shares),
  max: Math.max(...shares),
};
fs.writeFileSync(outFile, JSON.stringify({ summary, results }, null, 1));
console.log(JSON.stringify(summary));
