# AI playtests

AI testers play the real game from its home page and report on the experience. They see only screenshots. They act
only by pressing keys, typing, clicking, hovering, scrolling and dragging, and they can leave notes or quit. Nobody
tells them what the game is. Beside each action the harness logs what was really true (turn, era, score, Escalation,
the decision on screen). The testers never see that log. Afterwards, a triage pass turns the round into a short list
of findings.

The code is in `packages/app/e2e/playtest/`. Rounds are written to `.prompts/playtest/<date-time>/` at the repo root.
That folder is gitignored.

## Run a round

From the repo root:

```
pnpm --filter @terminal-dusk/app playtest --models haiku --personas newcomer,veteran --triage
```

- `--game free` (the default) is the free game, The Thaw (Era 1, 3 turns). `--game full` opens an owner's home, so
  the tester can play the whole 10-turn game or the 2025-2027 game (11 turns). `--game purchase` opens the web home of
  a signed-in player who owns nothing. The tester is asked to get the Full Game, with a pretend card or a gift code,
  and can then play it. `--game online` signs each tester in to play other people (below). Each game sets its own limits (`packages/app/e2e/playtest/games.ts`): free 200 tester turns
  and 60 minutes, full 1000 and 240, purchase 80 and 30, online 1000 and 300. `--turns` and `--timeout-min` override them.
- In the purchase game the server and the card form are stand-ins (`packages/app/e2e/buyer/shop.ts`,
  `packages/app/e2e/playtest/paddleStandIn.ts`). No payment company is contacted, and only the test card shown on the
  form works. Never type a real card, in `--runner human` least of all: every key is logged. The gift code is
  `READY-SETUP-PAPER-GAMES`.
- `--ai easy|medium|hard` sets the AI opponent. The default is easy.
- `--models haiku,sonnet,opus` picks the testers. Each model plays once per persona. `--repeat 3` plays each three
  times.
- `--personas newcomer,veteran`: a newcomer to strategy games, and a veteran of them.
- `--seed N` replays the same deal. Every round logs its seed.
- `--plant <id>` hides one problem on purpose (`hide-escalation`, `hide-turn` or `swap-play-labels`). It shows
  whether the round catches it.
- `--compare <earlier round folder>` writes `compare.md`, which shows what changed since that round.
- `--runner human` opens the game in a window so you can play it yourself, logged the same way.
- `--runner anthropic-api|openai-api|gemini-api` plays through an API key instead of `claude -p`. The key goes in the
  environment (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`).

A `claude -p` round first checks that the testers cannot see this repo, its instructions or your settings. If that
check fails, the round stops before anyone plays.

### The online game

It plays on the local copy of the game's server, never a real one. Docker must be running. In Git Bash:

```
cd packages/server
export SEND_EMAIL_HOOK_SECRET="v1,whsec_$(openssl rand -base64 32)"
pnpm stack:start
pnpm exec supabase migration up
set -a; eval "$(pnpm exec supabase status -o env)"; set +a
cd ../app
pnpm playtest:online --models haiku --personas newcomer --triage
```

- `migration up` matters: a local database kept from an earlier week lacks later changes, and the lobby then says it
  cannot reach the server.
- Each tester gets an account of their own that owns the Full Game, and starts signed in, or signs in by email
  (below). The account and its games are
  removed when they stop. A round also removes accounts left by a round that was cut short.
- Every tester has a rival to play: a script with an account of its own that plays through the real screens. It answers
  within seconds and takes the first move the game allows, so it tests online play, not the tester's skill.
- `--online-role` sets how the two meet: `host` (the default; the tester starts a game and the rival gets its code),
  `join` (the rival starts one and the tester is given its code) or `ranked` (both search; one pair at a time).
- `summary.json` says how the rival got on, under `rival`: whether they met, how many moves it made, and any trouble.
- It refuses a server that is not on this computer, before touching any account.
- Always start it with `playtest:online`, which waits its turn for the server: two online rounds at once would remove
  each other's accounts.
- Only the harness holds the server's service key. A tester's browser can reach the app and that server, nothing else.
- Stop the server afterwards, from the repo root: `node tools/stack-stop.mjs`.

#### Sign in by email

`--sign-in email` has the tester sign in on the game's own screens, with the code sent to their address. They read it
with one more tool, `read_email`, which shows the newest message in their inbox. The mail never leaves this computer: it
goes to the server's mail catcher.

It needs one more file before `pnpm stack:start`: `packages/server/supabase/functions/.env` (gitignored), with these two
lines, where the secret is the one exported above:

```
LOCAL_MAIL_URL=http://host.docker.internal:44324
SEND_EMAIL_HOOK_SECRET=<the exported value>
```

The round first sends itself a code, and stops before anyone plays if none arrives.

No file of the round holds a code. Anything shaped like one is written as `[code]`, digit keys as `#`, and the code field
is covered in the saved screenshots. The transcripts of such a round leave the pictures out; they are in `shots/`.
With `--runner human`, read your own code on the mail catcher's page, http://127.0.0.1:44324.

## Read a round

- `findings.md`: what to fix, ranked, with the evidence for each finding. Start here.
- `round.json`: how far the testers got (the first decision answered, the first turn end, the first crisis, the end of the
  game; in the purchase game, the checkout and the purchase), where inputs did nothing, and what two or more testers got wrong.
- `<tester>/summary.json`: one tester's game, their notes, and their answers after play. The answers include where
  they thought they stopped, compared with what was true.
- `<tester>/shots/`: the screenshots they saw.

Triage reads the repo read-only, and it reads the game rules in `docs/design/`. Its findings are leads to check
against the game, not verdicts.

Earlier hand-run playtest notes are in this folder by date.

## Rounds

- [2026-12-19, round 1](2026-12-19-round-1.md): two Haiku testers on the free game; both took the tutorial.
