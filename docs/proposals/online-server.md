Proposal, not a rule

# Moving online play to a real server

**Today.** Online games run only on a test copy of the server on a PC. Nothing is on the internet except the
preview of the app, and that preview has no server to talk to.

**The plan.** Fix what would stop the server working on a new hosted project, try it on a free private test server,
then set up a paid one for the public, then turn on real sales. Each stage ends at a point where you can stop.

**So far** only part of stage 1 is built: its items 1 to 5 and 7. No account, purchase or deployment has been made. Each one waits for your yes at that stage.

The services were chosen earlier (`docs/architecture.md`, Decision 5): Supabase for the server, Cloudflare for the web
app, Resend for email, Paddle for payment. Settled on 30 Dec 2026, by your yes to both recommendations:

- The first server is a **free Supabase project, used as a private test server**. The public gets a separate paid one.
- You pick and buy a **web address (domain) before the paid stage**.

## The stages

| Stage                     | Who              | Cost                  | Ends when                                  |
| ------------------------- | ---------------- | --------------------- | ------------------------------------------ |
| 1. Fix the code           | Claude           | nothing               | the fixes are merged and tested locally    |
| 2. Test accounts          | you              | nothing               | the click-list below is ticked             |
| 3. Set up the test server | you and Claude   | nothing               | the preview app can sign you in            |
| 4. Check it               | Claude, then you | nothing               | every line of the check list passes        |
| 5. Web address, friends   | you              | about $11 a year      | a friend signs in and finishes a game      |
| 6. Paid server, public    | you and Claude   | from $25 a month      | a stranger can play online at your address |
| 7. Real sales             | you and Claude   | 5% + 50¢ of each sale | one real purchase and its refund both work |

## Stage 1: code Claude can fix now

The first two would stop the server working at all.

1. **New server keys.** New Supabase projects no longer get the two old keys this code uses. 13 of the 14 server
   functions read the old private key. They will read the new one first, and the old one only for the local test copy.
2. **Permission to use the tables.** New projects no longer give the server access to its own tables by default. The
   migrations create 16 tables and never ask for that access. A new migration grants it, and a test fails if a later
   table forgets.
3. **A password of their own for the timed jobs** (deadlines, matchmaking, turn emails, replay clean-up). Today they
   send the server's main key. A separate random secret means a leak could only start a job that is safe to repeat.
4. **Sign-in check.** Supabase's built-in check in front of seven functions understands only the old keys, and people
   report it refusing real players. It is switched off for those seven. Each one already checks the sign-in itself
   before it does anything, and one new test will prove that for all seven.
5. **Watching a replay while signed out** sends the public key in a place the new keys are not allowed. It will be left
   out.
6. **The three owner tools** (end old matches, gift codes, unmatched receipts) accept the new key, print which server
   they are talking to, and refuse an address from one server with a key from another.
7. **Job history clean-up.** The timed jobs add about 4,300 log lines a day that nothing deletes. A daily job will.
8. **A deploy script** that names the server it will change, refuses unsaved work, always rebuilds the functions
   first so no old copy goes out, and goes in the right order: database, then functions, then a reminder about the app. It never ends anyone's match.
9. **The preview app** learns the test server's address from two public settings, and refuses to build with a private
   key or with only one of the two.

## Stage 2: your click-list for the test server

Keep each secret in your password manager. Never paste one into chat, GitHub or a file in the repository, which is
public. Menu names may differ a little.

- [ ] **Supabase:** sign up, choose the Free plan, make a project called `terminal-dusk-test`. Let it generate the
      database password and save it. Pick the region closest to you.
- [ ] Write down the **project ref**, the short id in the project's address. It is not a secret.
- [ ] Copy the **publishable key** (public) and the **secret key** (secret).
- [ ] **Resend:** sign up with the email address you will test with, and make an API key (secret).
- [ ] **Cloudflare:** nothing new if the preview already deploys. Have its address to hand.

Until you own a web address, Resend sends only to the address you signed up with. So **you** can sign in to the test
server, but a friend cannot until stage 5.

Paddle's practice account can wait: the test purchase is the last check of stage 4, and has its own click-list,
`docs/owner-prep/paddle-sandbox.md`.

## Stage 3: set up the test server

Claude writes the exact commands and screens for this once stage 1 is merged. In outline:

1. You sign in to Supabase in a terminal on this PC. Claude shows you the target, and deploys the database and then
   the functions after your yes.
2. You enter the settings by hand from a written checklist: 6-digit sign-in codes, the sign-in email hook, the app's
   address, the Resend key and sender, the timed jobs' secret in its two places, and the sign-in limits.
   Supabase's command that copies all settings at once is not used: it would send the PC's own test settings.
3. New sign-ups are switched off, and testers are added by hand, because anyone could find the preview's address.
4. You add the two public settings on GitHub, and the preview is rebuilt.

From then on the preview updates itself after every merge, but the server does not. So when an app
change needs a new database column or a changed function, those go to the test server first, from the change's own
branch, and the app change is merged after. For a rules change the two can differ for a few minutes; on a private test
server that is acceptable.

## Stage 4: what only a real server can prove

Local tests cannot answer these. None is confirmed yet.

- [ ] The new private key reaches the functions, and works for tables, stored replays and accounts.
- [ ] Every migration applies to an empty project, and players can read only what the local tests say they can.
- [ ] The functions deploy from the single built file each one uses.
- [ ] A sign-in code arrives by email and works. The limits on asking for codes are known.
- [ ] Two accounts play a game by invitation: invite, moves, a time-out, the end and the replay. You play one. A
      script plays the other, a made-up account created with the secret key, which needs no email. You run the script
      in your own terminal, so the key never reaches chat.
- [ ] The same two accounts play a ranked game: both search, the timed job pairs them, and the rating changes at the
      end. A game by invitation never changes a rating. Ranked games need the Full Game, so each account first gets a
      gift code.
- [ ] A signed-in player gets through on all seven functions, and a signed-out watcher can open a replay.
- [ ] Each timed job gets an "OK" back. "Sent" is not enough: a wrong secret still says "sent".
- [ ] A new game carries the current rules version.
- [ ] Deleting an account works, tried on a made-up one.
- [ ] Last, once you have made the Paddle practice account: a test purchase works.

**The free server's limits:** no backups, and it can pause after about 7 quiet days. While paused, nothing runs,
and overdue games may end as soon as it wakes. That is fine for testing and not for the public.

## Stage 5: a web address, then friends

- [ ] Pick a name and buy it. A `.com` is about $11 a year. Claude can check which names are free; you buy it.
- [ ] Add it to Resend and copy the records it shows into the address's settings, so it can send from your address.
- [ ] Change the sender setting (`MAIL_FROM`) on the test server to an address at your new domain. Until then friends
      still get no code. Check it with a second email address of your own.
- [ ] Add a few friends as testers and play for a week or two.

You could buy the address as early as stage 2. The only thing that waits for it before the paid stage is friends.

## Stage 6: the paid server and the public

- [ ] A **second** Supabase project on the Pro plan, with its own keys. The test server stays, so changes are always
      tried there first. Keep it in a separate free organisation, so it adds no cost.
- [ ] A **second** Cloudflare app for the public, on your web address. It is updated by hand, never by a merge.
- [ ] The same checklist and checks as stages 3 and 4, with new sign-ups still **off**.
- [ ] A **privacy page and terms**. None exist yet. Claude can draft them; you approve them, and a lawyer's look is
      worth considering.
- [ ] A practice run of getting data back. Daily backups are kept for 7 days but leave out stored replays.
- [ ] A decision on Resend's plan. The free one stops at 100 emails a day, which would lock players out on a busy day.
- [ ] Last, when all of the above is ticked and you say yes: new sign-ups on.

**Rules changes after this.** A rules change ends unfinished online games. The steps, and your yes before any live
match is ended, are in `docs/workflow.md`, "Releasing a rules change".

## Stage 7: real sales

- [ ] A live Paddle account: a separate sign-up from the practice one, with your legal details.
- [ ] On the public site: the price, your legal name, the terms, the privacy page and a refund page. Paddle asks for all
      of them before it approves a seller.
- [ ] The price itself, your choice. None is recorded yet.
- [ ] Live keys on the public server only. The test server keeps the practice ones.
- [ ] One real purchase and one real refund, by you.

## What it costs

Prices as shown by each company on 30 Dec 2026. Check them again before you pay.

| Service     | Testing | Public                                                        |
| ----------- | ------- | ------------------------------------------------------------- |
| Supabase    | $0      | $25 a month (Pro)                                             |
| Resend      | $0      | $0 up to 100 emails a day, then $20 a month                   |
| Web address | $0      | about $11 a year                                              |
| Cloudflare  | $0      | $0 expected on the free plan; check its limits before stage 6 |
| Paddle      | $0      | 5% + 50¢ of each sale, nothing monthly                        |

So about **$26 a month** at first, and about **$46** once email passes the free limit.

## Technical decisions (for Claude)

Decided by the architect on 30 Dec 2026, against `ccb63e6e`. None changes what a numbered Decision
in `docs/architecture.md` decides. Items 1 to 4, the signed-out replay in item 5 and the job history
clean-up are built. The rest of stage 1 is the owner tools (item 5), the deploy script (item 7), the preview (item 8)
and the key names in `docs/workflow.md`.

1. **Function keys:** one tested helper in `packages/server/src`. It reads `SUPABASE_SECRET_KEYS` (JSON, `default`), then
   `SUPABASE_SERVICE_ROLE_KEY`. If the first is set but malformed, it stops with an error that never shows the value.
2. **Timed jobs:** function secret `SWEEP_SECRET`, Vault secrets `sweep_secret` and `project_url`, header
   `x-sweep-secret`, `verify_jwt` staying off. No fallback to the project key. A new migration replaces `call_sweep` with the
   same function names, `unconfigured` answer, revokes and grants. CI's `db` job needs the secret in `functions/.env`.
   `call_sweep` answers `posted` even when the function says 401, so setup reads the replies pg_net stored.
3. **Table access:** a new migration with explicit `service_role` grants on every table, no wider for `anon` and
   `authenticated` than now. `commit_match` runs with its caller's rights, so it needs them too. The local stack may
   still grant access by itself: make the test read the grants in the migrations, or turn the local default off.
4. **`verify_jwt = false`** for `checkout`, `delete-account`, `invite`, `redeem`, `seek`, `seen` and `submit`. A test
   lists every function with it off, beside the check that guards it, and shows that no token, a bad token and the
   public key each get 401 with no store call.
5. **Owner tools:** `SUPABASE_URL` with `SUPABASE_SECRET_KEY`, else `SUPABASE_SERVICE_ROLE_KEY`; or the local set
   `API_URL` with `SERVICE_ROLE_KEY`, else `SECRET_KEY`. Refuse a mix. Send an `sb_` key as `apikey` only, never as
   Bearer; `tools/balance/export-games.mjs` still sends the public key as Bearer.
6. **Settings by hand**, never `supabase config push`: `config.toml` holds the local email hook's address. `APP_URL` is
   required, or `sweep-turn-alerts` does not start. Never set `LOCAL_MAIL_URL` on a hosted project: it overrides
   Resend. Leave CAPTCHA off: the app sends no CAPTCHA token.
7. **Deploys by hand** from a clean checkout, with an explicit project ref, always running
   `pnpm --filter @terminal-dusk/server bundle` first (`bundle.js` is git-ignored). A GitHub workflow would keep the database's
   keys beside a public repository, and could not wait for the yes that ending matches needs. Look again after v1.
8. **Preview:** repository variables `PREVIEW_SUPABASE_URL` and `PREVIEW_SUPABASE_PUBLISHABLE_KEY`, mapped to
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `preview.yml`. The public app gets its own Worker, its own
   variables in a protected GitHub environment, and a run started by hand.

**Sources**, read 30 Dec 2026:
[new keys](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys),
[table access](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically),
[pausing](https://supabase.com/docs/guides/platform/free-project-pausing),
[Resend's test sender](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain).
