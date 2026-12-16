Proposal, not a rule

**Decided 11 Dec 2026 (owner, in chat), every question:** List B; 7 influence each ("1: 7 influence"); opening
influence may take control ("2: 2", the second option, no limit); a bid card comes back at its deck's next reshuffle
("3: 1", the first option); ties reshuffle as usual and bid again ("4: reshuffle and keep going until no tie"). The
rules are in `docs/design/core-loop.md`, "Before turn 1: the opening". The numbers below were the evidence for the
choice; the track start is retuned by a balance pass once the AI bids and places for itself (its long runs are deferred:
`docs/workflow.md`, "Long test runs wait until the rules are locked in").

# Opening placement: a Contingency bid, then influence before turn 1

**Owner's ask (11 Dec 2026, in chat):** "the opening of the game should allow for variety ... by players choosing
where to put influence before the first turn begins", without copying another game's opening exactly.

## Decided (owner, 11 Dec 2026, in chat)

- **The bid.** Before turn 1, each side secretly picks one card from its own Contingency deck. The two are compared,
  the higher number wins, and both cards are spent. Owner, first as a hand card: "let each player "bid" to have the
  advantage on the first turn by secretly nominating a card ... Each player compares the cards they nominated and
  the higher value wins. Both cards are discarded"; then "What if instead of nominating a game card, players
  nominate one of their contingency deck cards? So a player could nominate a six and push hard to win, but then they
  are out their strongest contingency card on the first round."; then "Write in the contingency-card bid (the
  winner places second)."
- **The winner places second.** The loser places its opening influence first. Then the winner, having seen it,
  places its own. Owner: "They go second because it gives them the advantage of seeing where their adversary placed
  their starting influence before choosing where to place their own."
- **Ties bid again.** "Ties mean both players nominate another set of cards. This repeats until there is no tie."
- **Each side places only in countries that suit it** ("thematically appropriate ... SAE should not be able to
  place influence in a western European country"). The lists and the amount are the questions below.

Why a Contingency card and not a hand card (from the chat): the Contingency deck holds only a side's own cards, so
nobody can bury a rival's event by bidding it; its cost does not depend on hand size or plays per turn; and both
players already see which numbers are left in each deck. Bidding low has a pull of its own: giving up a 1 improves
the next draws (average 4 instead of 3.5), so a low bid is a choice, not a forfeit.

## Questions for the owner

Each has a recommendation first. Numbers come from the runs in "What the runs show".

1. **Which countries may each side place in?** Decided: List B.
2. **How much influence does each side place?** Decided: 7 each.
3. **May opening influence take control of a country?** Decided: yes, no limit.
4. **When do the bid cards come back?** Decided: at the deck's next reshuffle, like a draw.
5. **What if the tied bids use up a deck?** Decided: the deck reshuffles as usual and the bidding goes on.

### 1. The lists

**Decided: List B** (owner, 11 Dec 2026, in chat: "List B").

Both lists leave Taiwan (LIO 2) and Crimea (SAE 1) as they start today. Every country not on a list starts empty
and is open to both sides from turn 1, as now. Battlegrounds are Era 1's.

**List B (decided): eight countries each, four of them battlegrounds.** The core allies and partners of 1991,
with the same number of battlegrounds per side so the amount is easier to tune.

| Side | Countries                                                                     | Era 1 battlegrounds                   |
| ---- | ----------------------------------------------------------------------------- | ------------------------------------- |
| LIO  | Canada, Mexico, United Kingdom, France, Germany, Italy, Japan, Israel         | Mexico, Germany, Japan, Israel        |
| SAE  | Belarus, Kazakhstan, Kyrgyzstan, Tajikistan, Serbia, North Korea, Cuba, Syria | Kazakhstan, Serbia, North Korea, Cuba |

**List A: the wider spheres of 1991, 13 and 14 countries.** B plus Greece, Turkey, South Korea, Australia and Saudi
Arabia for LIO, and Ukraine, Azerbaijan, Pakistan, Libya, Iraq and Iran for SAE. More choice and more history, but
SAE has 7 battlegrounds to LIO's 4, and it includes Ukraine, part of SAE's strongest opening in the first runs
(taking Ukraine, Georgia and Iraq).

**Left to both in either list:** Estonia, Poland and Finland (leaving Moscow's orbit or neutral in 1991), Georgia
(independent and at odds with Moscow), India, Afghanistan, Lebanon, all of Sub-Saharan Africa, Venezuela and Brazil.

### 2. The amount

**Decided: 7 each** (owner, 11 Dec 2026, in chat: "1: 7 influence"). The recommendation was 6 each, placed one point at a time into the side's list (1 point per influence; nothing on the
list is rival-controlled at the start).

With List B and no control from the opening, every amount brings LIO closer to even than today's fixed start (LIO
won 35% of Medium games without an opening):

| Opening influence per side | LIO wins (Medium v Medium) | Lowest and highest of the 20 placements |
| -------------------------- | -------------------------- | --------------------------------------- |
| none (today)               | 35%                        | -                                       |
| 4                          | 42%                        | 28% to 60%                              |
| **6**                      | **43%**                    | 31% to 54%                              |
| 8                          | 45%                        | 32% to 57%                              |

The three amounts are within about 3 points of each other, close to these samples' noise (about 2 points either
way), so balance alone does not pick one. 6 is the recommendation because it is enough to reach three or four
countries (a real plan, and something for the side placing second to answer) while setup stays short. 8 nears the
point where LIO's list (high-stability allies that take up to 3 each) holds far more than SAE's: under the no-control
limit SAE's list takes at most 11 influence, LIO's 21. The track start (7 steps towards SAE) is retuned once the AI
places for itself.

Alternatives: 4 (quicker, fewer choices) or 8 (more choice, leans further LIO's way).

### 3. No control from the opening

**Decided: no limit** (owner, 11 Dec 2026, in chat: "2: 2", the alternative below): opening influence may take
control. The recommendation was: opening influence may not take control of a country** (it must stay below the country's stability).
The first runs (below) found one opening that beat everything: SAE taking control of the cheap battlegrounds
(Ukraine, Georgia, Iraq). With that, LIO won about 30% whatever it did. Without control, the opening is a fight for
footholds, and placing second matters more. Stability-1 countries (Kyrgyzstan, Tajikistan, and Iraq and Libya in
List A) then take no opening influence at all.

Alternative: no limit. More dramatic openings, but the runs say a dominant opening comes back.

### 4. When the bid cards come back

**Decided: like a draw** (owner, 11 Dec 2026, in chat: "3: 1"). A bid card is set aside, as a drawn card is, and comes back when its deck next
reshuffles (when a draw leaves two cards). This needs no new rule, and the cost lasts about the first turn, as the
owner described ("out their strongest contingency card on the first round").

Alternatives: out for the whole of Era 1; or out for turn 1 only and then back in the deck without a reshuffle.

### 5. Ties that use up a deck

Each tie spends a card from both decks. If both sides keep bidding their top card, they tie every time, and the
ordinary reshuffle (two cards left) would refill both decks and let it go on for ever.
**Decided: reshuffle and keep going** (owner, 11 Dec 2026, in chat: "4: reshuffle and keep going until no tie"). The
ordinary reshuffle applies during the bid, and the sides bid again until one bids higher. The bids are secret, so
two players will not tie for long. The AI must not bid the same way every time, or two AIs could tie for ever (a
point for the build).
The recommendation was no reshuffle during the bid: Each deck has six cards, so there are at most six rounds; if every
round ties (both decks empty), both sides place at the same time, in secret, and both decks then reshuffle. After a
bid that ends normally, a deck left with two cards or fewer reshuffles at once, as after a draw.

## What the runs show

All runs: `tools/balance/run.mjs --scenario six-region` (the three eras on the six-region map, 10 turns, 2 plays per
turn), Medium AI on both sides, at `main` `518a6252`. The AI does not bid or place: each run starts from a fixed
opening, laid over today's start with a numbers file, so these show how much an opening moves the game, not how
players would choose.

**First runs, four hand-picked openings of 4 each (1,000 games each, seed `op1`).** Files in
`docs/proposals/opening-placement/`.

| Opening                                                              | LIO wins | SAE wins |
| -------------------------------------------------------------------- | -------- | -------- |
| none (today)                                                         | 35%      | 64%      |
| both spread for presence (`spread-4.json`)                           | 46%      | 53%      |
| both take cheap battlegrounds (`control-4.json`)                     | 29%      | 70%      |
| LIO takes battlegrounds, SAE spreads (`lio-control-sae-spread.json`) | 49%      | 50%      |
| LIO spreads, SAE takes battlegrounds (`lio-spread-sae-control.json`) | 31%      | 69%      |

SAE taking Ukraine, Georgia and Iraq outright held LIO near 30% whatever LIO did: one opening beat the rest, which is
why question 3 recommends no control from the opening.

**Sweeps: 20 random legal openings for each line, 100 games each (2,000 games a line).** `sweep.mjs` in the same
folder draws each side's points one at a time from its list.

| List | Limit      | 4 each      | 6 each      | 8 each      |
| ---- | ---------- | ----------- | ----------- | ----------- |
| B    | no control | 42% (28-60) | 43% (31-54) | 45% (32-57) |
| B    | none       | -           | 38% (26-55) | -           |
| A    | no control | 40% (16-53) | 34% (23-46) | 34% (16-48) |
| A    | none       | -           | 38% (13-58) | -           |

LIO's win share, with the lowest and highest single opening in brackets. A single opening's 100 games carry about 10
points of noise either way, so the brackets overstate how much one choice matters; random openings also play worse
than real players, who would pick well. List A drifts SAE's way as the amount grows (SAE's seven battlegrounds); List
B drifts LIO's way. Without the no-control limit, List B gives SAE about 5 points more.

**The decided setting, List B at 7 each with no limit** (one more sweep, 2,000 games): LIO wins 44% (32-54), close
to List B's no-control line and 9 points better for LIO than today's 35%.

**Repeat** (about 10 minutes a sweep line on this PC; the eight run side by side in about 15):

```
node tools/balance/run.mjs --scenario six-region --games 1000 --seed op1 --lio-tier medium --sae-tier medium
node tools/balance/run.mjs --scenario six-region --games 1000 --seed op1 --lio-tier medium --sae-tier medium --numbers docs/proposals/opening-placement/spread-4.json
node docs/proposals/opening-placement/sweep.mjs . B 6 nocontrol 20 100 <a folder outside the repo>/sweep-B6.json
node docs/proposals/opening-placement/sweep.mjs . B 6 free 20 100 <a folder outside the repo>/sweep-B6-free.json   # the "none" rows
node docs/proposals/opening-placement/sweep.mjs . B 7 free 20 100 <a folder outside the repo>/sweep-B7-free.json   # the decided setting
```

## Still to build (after the owner's answers)

A task each, built with tests: the engine's bid and placement Decisions (hard rule 4) and the lists as scenario
data; the AI's bid and placement in `packages/ai`; the UI prompts for both (hard rule 9); the tutorial's line;
a balance pass on the track start with the AI placing for itself.
