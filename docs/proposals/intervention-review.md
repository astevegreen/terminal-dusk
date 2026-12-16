Proposal, not a rule

# Intervention review: Credibility, Contingency draws and stand-ins (#1105)

**Owner's ask (11 Dec 2026, in chat):** "Let's plan to do a thorough review of the intervention mechanic now that we
have more information on how it plays out." #1105 lists seven questions; this file gives each one its numbers, two to
four options and a recommendation. **No rule changes until the owner answers.** Question 7 is already decided and is
only recorded here.

## The answers wanted, in one place

| #   | Question                                                   | Recommendation                                                                |
| --- | ---------------------------------------------------------- | ----------------------------------------------------------------------------- |
| 1   | A side with no legal intervention target all turn          | Option B: excuse it (owe nothing that turn)                                   |
| 2   | A crisis drops Escalation 6 to 3 and the requirement rises | Option B: count at the highest Escalation the turn reached                    |
| 3   | A stand-in covers the late side through all of turn 1      | Option B: the cover ends when the opening ends                                |
| 4   | A stand-in never intervenes, so a covered turn is a gap    | Option B: excuse a turn the game played for a side                            |
| 5   | Interventions made only to meet Credibility, known to fail | Option A: no rule change; re-measure after Medium weighs Credibility (W6)     |
| 6   | The free game's requirement of 2 against 2 plays a turn    | Option A: keep 2 (the counter is on screen since #1085)                       |
| 7   | The Contingency draw shown twice (#1027)                   | Decided: keep the Contingency card; the country's chip shows the number alone |

## How the numbers were made

- **Code:** `main` at `da4a4844` (12 Dec 2026), before this week's Medium AI changes. **Medium is being changed this
  week** (W3: how it picks rival leads; then W6: it weighs Credibility), so every Medium and Hard number below will
  move, the gap counts most: today **no AI tier plans for Credibility**, so its gaps are those of a player who ignores
  the rule. Easy does not change this week.
- **Base game:** the six-region map as the app's "Play against the AI" plays it (10 turns, 2 plays, the track at SAE
  +7, the era cap of 10, Credibility 2 at Escalation 0-4 and none at 5-6).
  `node tools/balance/run.mjs --scenario six-region --games 1000 --seed w16-mm --lio-tier medium --sae-tier medium`
  prints the side results and the new "Credibility gaps" section (this pull request, audit B34). Easy v Easy is seed
  `w16-ee`, 1,000 games; Hard v Hard is seed `w16-hh`, 100 games (Hard is slow, so that row is noisy).
- **Free game:** the same map, 3 turns, Era 1 only (`--turns 3 --era era-2@off --era era-3@off`), seeds `w16-free-mm`
  and `w16-free-ee`, 1,000 games each, with the requirement at 2 and, through a `--numbers` file, at 1.
- **"What if" columns** (questions 1, 2 and 6) are first-order: the same games re-scored without the gaps an option
  would excuse. Because no AI weighs Credibility, its play would not change; only the track would. A game a gap ended
  at the track's end is counted as "unsure". Interventions with no chance (points + 6 + tech bonus - 2 x stability
  is 0 or less) and the turn ends that owed points come from a scratch probe over the same seeds that reads the same
  public events; it is not kept in the repository.
- **Margin:** at 1,000 games a win share is good to about 3 points either way; at 100 games about 10.

## Side balance at current main (audit B113)

The 34% quoted in playtest (c) for LIO (Medium v Medium) was measured before the era cap (#1112), the bidder's choice
of order (#1123), the 2/0 Credibility table (#1099, #1121) and Easy's intervention odds (#1090, #1117).

| Games (seed)                      | LIO wins    | SAE wins    | Draws | Track ends | Ended by a gap |
| --------------------------------- | ----------- | ----------- | ----- | ---------- | -------------- |
| Medium v Medium, 1,000 (`w16-mm`) | 380 (38.0%) | 598 (59.8%) | 22    | 499        | 2              |
| Easy v Easy, 1,000 (`w16-ee`)     | 486 (48.6%) | 507 (50.7%) | 7     | 444        | 4              |
| Hard v Hard, 100 (`w16-hh`)       | 51 (51%)    | 48 (48%)    | 1     | 37         | 1              |
| Free game, Medium, 1,000          | 215 (21.5%) | 748 (74.8%) | 37    | 9          | 0              |
| Free game, Easy, 1,000            | 257 (25.7%) | 714 (71.4%) | 29    | 77         | 0              |

"Ended by a gap" counts the games a credibility gap pushed the track over its end.

LIO is at 38% Medium v Medium, up from 34% but still below 40%, the line playtest (c) set for "try the track at SAE
+5" (the owner answered "No change for now"). Easy v Easy and Hard v Hard are level (Hard's 100 games are good to about
10 points), so the lean is Medium's play more than the map's, and Medium changes this week. Credibility is not the
cause: removing **every** gap from the 1,000
Medium games changes 28 results and moves LIO from 380 to 375 wins (SAE has more gaps than LIO, so gaps help LIO a
little on balance). The free game leans much further to SAE (LIO 21-26%): it ends after three turns, before LIO can
undo the SAE +7 start. That is outside this review; it is noted for the owner's side-balance question and in
`docs/follow-ups.md`.

## Where the gaps come from

Gaps per 1,000 games of the base game (both sides together unless split):

| Measure                                                     | Medium v Medium      | Easy v Easy          | Hard v Hard (100) |
| ----------------------------------------------------------- | -------------------- | -------------------- | ----------------- |
| Gaps (LIO / SAE)                                            | 806 / 1,018          | 557 / 353            | 107 / 134         |
| Games with at least one gap                                 | 687                  | 483                  | 84                |
| No legal target all turn (LIO / SAE)                        | 64 / 2               | 54 / 5               | 5 / 0             |
| In a turn with an escalation crisis                         | 30 (1.6%)            | 219 (24%)            | 9 (4%)            |
| Turn reached Escalation 5-6, so nothing owed at its highest | 807 (44%)            | 402 (44%)            | 89 (37%)          |
| On turn 1 (which includes the opening)                      | 138                  | 60                   | 21                |
| Turn ends that owed 2 (Escalation 0-4 at the count)         | 2,480 of 8,304 (30%) | 3,842 of 8,440 (46%) | 303 of 866 (35%)  |

The audit's figures (E1: 30 of 413 gaps with no target; E3: 36% of gaps in crisis turns) came from random play, which
sets off far more crises than any AI tier. With the AI tiers, crisis turns hold 2% (Medium) to 24% (Easy) of gaps,
and no-target gaps are 2-7% of all gaps (Hard 2%, Medium 4%, Easy 6%) but 5-10% of LIO's, almost all LIO's, as the playtest found.

## 1. A side with no legal intervention target all turn

**Now:** at Escalation 3 Eastern Europe and Central Asia closes, at 4 East and South Asia too. Most of SAE's opening
countries are there, so LIO can owe 2 points with nowhere to intervene. Medium v Medium: LIO had no target all turn
in 171 turns and 64 of them ended in a gap (the rest were at Escalation 5-6); SAE 2 such gaps. Easy: LIO 54, SAE 5.

| Option                                 | What the player sees                                                                                   | Results changed (Medium, 1,000) |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------- |
| A. Keep as now                         | LIO is sometimes charged a gap it could not avoid; the log says "spent 0, short of 2"                  | -                               |
| B. Excuse it (the playtest's proposal) | A side with no target at any of its plays that turn owes nothing; the log could say why it was excused | 4 (LIO 380 to 383)              |

**Recommendation: B.** The gap is meant to charge restraint, not the map; it only ever hits LIO, the side already
behind; and it moves almost no results, so it is a fairness fix, not a balance change. For the player the counter
(#1085) would show "nothing owed: no target" instead of a requirement they cannot meet.

## 2. A crisis drops Escalation from 6 to 3, which raises the requirement

**Now:** the count reads Escalation at the turn's end. A turn that stood at 5 (nothing owed) and then had a crisis
ends at 3, where 2 are owed: the side that caused the crisis has usually met it with the intervention that caused
it, and the side that held back pays. 30 of 1,824 Medium gaps came in a crisis turn, 219 of 910 Easy gaps.

The playtest's proposal reads the highest Escalation of the turn. The numbers show that this reaches much further
than crises: in 44% of Medium and Easy gaps (37% of Hard's) Escalation had touched 5 earlier in the turn and come
back below it, for example through a card that lowers it, mostly with no crisis at all.

| Option                                                        | What the player sees                                                                                                     | Gaps excused (Medium) | Results changed (Medium)     |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------- | ---------------------------- |
| A. Keep as now                                                | Holding back at the Brink can still cost a gap if the rival tips it into a crisis                                        | 0                     | -                            |
| B. Count at the highest Escalation of the turn (the proposal) | Any turn that touched 5 owes nothing, even if a card brought it back to 3 before the end; Credibility asks for much less | 807 of 1,824          | 22 (SAE 598 to 606; Easy: 8) |

For comparison only (not an option, since nobody proposed it): the gaps in crisis turns alone, the case the
playtest described, are 30 of 1,824 Medium gaps and 219 of 910 Easy gaps, and excusing just those would change 1
Medium and 5 Easy results.

**Recommendation: B.** It fixes the case the playtest found (the side that held back pays for the rival's crisis),
it is one simple sentence for players ("the requirement is read at the highest Escalation the turn reached"), and
it moves the balance only a little, towards SAE. The cost is that Credibility bites in about half as many turns.
**One question back to the owner:** if he wants Credibility to keep biting that often, should a narrower form that
excuses only the turn of a crisis be put to him as well? Only the owner can add that option.

## 3. The stand-in covers the late side through all of turn 1

**Now:** under "the game plays for a late player", a side late on the bid is played for through the opening and all
of turn 1 (26 answers in the playtest's probe), because the engine counts the opening as part of turn 1. The rule
(`docs/design/core-loop.md`, "Missed deadlines") says the cover lasts "for the rest of the turn", and the opening is
"before turn 1". AI-v-AI runs never miss a deadline, so this has no balance run; the evidence is the playtest's host
probe (`docs/playtests/2026-12-11-edge-cases.md`, "Missed deadlines").

| Option                                 | What the player sees                                                                                         |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| A. Keep as now                         | Miss the bid and you watch the game play your opening and both turn 1 plays; you play again from turn 2      |
| B. End the cover when the opening ends | Miss the bid and the game bids and places for you; you are back for turn 1's lead card with a fresh deadline |

**Recommendation: B.** It matches the rule as written (the opening is before turn 1), and the late player loses the
opening, not a whole turn as well. It is a fix of the cover's edge, not a new rule.

## 4. The stand-in never intervenes, so each covered turn can end in a gap

**Now:** the stand-in answers "pass" where it can, otherwise the cheapest legal answer, and intervening is last in its
order, so a covered turn always falls short when anything is owed. In the AI games 30% (Medium) to 46% (Easy) of turn
ends owed 2 points, so a covered turn costs the late player a track step about a third of the time on top of the
turn's weak play. Turn 1 starts at Escalation 2, so a covered turn 1 nearly always owes (playtest probe: "spent 0,
short of 3" under the old table).

| Option                                      | What the player sees                                                                                                  |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| A. Keep as now                              | Missing a deadline costs the turn's plays and often a track step                                                      |
| B. Excuse a turn the game played for a side | Missing a deadline costs the turn's plays; Credibility is not counted for the covered side that turn                  |
| C. Let the stand-in intervene to meet it    | The stand-in spends points on an intervention when one is legal; you may lose influence-placing you would have wanted |

**Recommendation: B.** Missing a deadline already costs the turn; a second penalty for not intervening punishes the
same lateness twice. C changes the stand-in's "pass or cheapest answer" rule and makes it choose targets, which is
more rule for a rare case. With question 3's option B the cover is shorter too, so B rarely applies.

## 5. Interventions made only to meet Credibility, known to fail

**Now:** any intervention's points count, win or lose. Playtest (c) made interventions it knew would fail just to
avoid a gap (then 3 points at Escalation 0-2; now 2 at 0-4 since #1099), and Easy chose its targets at random (#1090,
fixed: Easy now skips interventions with no chance). In the AI games:

| Interventions (1,000 games)       | Medium v Medium | Easy v Easy  |
| --------------------------------- | --------------- | ------------ |
| All                               | 18,027          | 35,979       |
| No chance at all (even a 6 fails) | 380 (2.1%)      | 0            |
| Failed (result 0 or less)         | 3,345 (18.6%)   | 3,384 (9.4%) |

The AI never intervenes for Credibility's sake today, so these show how often a hopeless intervention is on the
board, not how often a player makes one to avoid a gap. Neither the owner nor the playtests proposed a rule here
beyond the lower table, which is now in.

| Option                                                        | What the player sees                                                                                       |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| A. No rule change; re-measure after Medium weighs Credibility | As now: a 2-point intervention anywhere meets the requirement, even one that cannot succeed                |
| B. Show the odds when picking a target (presentation only)    | The target list marks interventions that cannot succeed, so a player choosing one for Credibility knows it |

**Recommendation: A**, with B as a separate presentation task if the owner wants it. The lower table (#1099) already
answers the playtest's complaint, Easy no longer picks hopeless targets, and the size of the "for Credibility only"
problem can only be measured once the AI weighs Credibility (W6 this week). A rule that counts only interventions
with a chance would be a new rule nobody has proposed, so it is not offered here.

## 6. The free game's requirement of 2 against 2 plays a turn

**Now:** the free game (3 turns, Era 1, 2 plays a turn) owes 2 intervention points a turn at Escalation 0-4, as the
base game does. Playtest (a) fell short three times in two games, and the AI tiers fell short too; its
recommendation was to keep 2, add the counter (#1085, now in) and lower it to 1 only if both sides still fall short.

| Free game, 1,000 games   | Requirement 2 (now)     | Requirement 1           |
| ------------------------ | ----------------------- | ----------------------- |
| Medium: gaps (LIO / SAE) | 204 / 206 (0.41 a game) | 138 / 141 (0.28 a game) |
| Medium: games with a gap | 301                     | 229                     |
| Medium: LIO / SAE wins   | 215 / 748               | 212 / 749               |
| Easy: gaps (LIO / SAE)   | 131 / 128 (0.26 a game) | 80 / 71 (0.15 a game)   |
| Easy: LIO / SAE wins     | 257 / 714               | 258 / 713               |

| Option                                    | What the player sees                                                                        |
| ----------------------------------------- | ------------------------------------------------------------------------------------------- |
| A. Keep 2 (the playtest's recommendation) | The same Credibility as the full game, with this turn's spend on screen since #1085         |
| B. Lower it to 1 in the free game only    | One point of intervention a turn is enough in the free game; the full game still asks for 2 |

**Recommendation: A.** Even AI players that ignore the rule fall short only about once every three free games, the
lowering it to 1 moves LIO's wins by 3 in 1,000, and the counter now shows the spend before the
turn ends. One rule for both games is easier to teach in the tutorial. Re-check after W6, when Medium weighs
Credibility (both re-checks here are deferred: `docs/workflow.md`, "Long test runs wait until the rules are locked in"):
if it still falls short often in the free game, B is the fallback the playtest named.

## 7. The Contingency draw shown twice (#1027): decided

The owner has decided: **keep the Contingency draw card, and shorten the country's chip to the number alone.** No
question is asked here; #1027 carries the build.

## What is not in this review

- The Credibility table itself (2 at Escalation 0-4, none at 5-6) is approved and built (#1099).
- The free game's lean to SAE and the base game's 38% for LIO are side-balance questions, not intervention ones.
