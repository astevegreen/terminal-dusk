# First deck: progress

| Stage | What                                                        | Status |
| ----- | ----------------------------------------------------------- | ------ |
| 1     | Design: deck plan in deck-plan.md, Notion rows as Draft     | done   |
| 2     | Build Era 1 cards and wire the deck into the AI game        | done   |
| 3     | Build Era 2 cards                                           | done   |
| 4     | Build Era 3 cards (and optional 2025-2027 cards if planned) | done   |
| 5     | Review, checks, draft pull request                          | done   |

## Notes

- Stage 1: 102 cards (34 per era: 13 LIO, 13 SAE, 8 neutral) plus 6 optional future cards planned in deck-plan.md, era-1.md, era-2.md, era-3.md and name-swap.md; Notion "Card concepts": 51 rows updated in place and 57 created, all Status Draft (18 of the creates replace original rows that sit in the Notion trash, see Owner question 8); 25 owner questions in deck-plan.md.
- Stage 2: 34 Era 1 cards built with tests (13 LIO, 13 SAE, 8 neutral), TEST scenario `base-game`, the AI game now plays the real deck (test mode keeps its fixture); neutral events cannot run until the engine lifts its points-only rule; owner questions 26-33 added.
- Stage 3: 34 Era 2 cards built with tests (13 LIO, 13 SAE, 8 neutral), all as planned; they enter the TEST scenario at turn 3 through `eras` but sit in the draw pile because hands never refill; owner questions 34-37 added.
- Stage 4: 34 Era 3 cards (13 LIO, 13 SAE, 8 neutral) and the 6 optional future cards built with tests, all as planned; Era 3 enters the TEST scenario at turn 5 and the future cards at turn 6 through `eras`, still dormant in the AI game; ruleset now 108 cards; owner questions 38-43 added.
- Stage 5: all 108 cards checked by hand against their JSON and plan lines (rules text, name, side, Ops all match); one card fix, the wording of the "both sides" Ops change made the same on seven cards ("either side"); seven choices with one clearly better answer, two names close to another game's subjects and the Belt and Road wording logged as owner questions 44-50, not changed, because they follow the approved designs.
- Final checks: `pnpm content:check` passed; content tests 296 passed; `pnpm fuzz:quick` passed (1,000 games); `pnpm gate` passed; `pnpm dev` ran and a few turns against the AI were played in Chromium with the real Era 1 deck.
- CI fix: the e2e test of the AI game now expects the real first-deck note, not the old practice-fixture note; the 108 card tests and the era tests now share two helpers (`describeCard`, `eraChecks`) so SonarCloud no longer flags them as copies; every test name and expected story is unchanged (296 tests).
- SonarCloud fix 2: the tests' sorts now say how to compare (numbers as numbers, ids as text), as SonarCloud asks (a bare sort() compares numbers as text, so 10 would come before 9); each card test's expected story is now a text block with one line per event, and the six cards that ask both sides share `bothSidesAsked`, which removes the copied-looking lists; every test name and expected story line is unchanged (296 content tests, 80 host tests).
- Owner removal: the 18 cards recreated from trashed Notion rows (Owner question 8) are removed; the owner trashed those rows on purpose because the events are not well known or significant enough. The deck is now 90 cards (Era 1: 8 LIO, 13 SAE, 7 neutral; Era 2: 10, 11, 8; Era 3: 8, 12, 7; plus the 6 future cards); their numbers stay unused and the 18 Draft copies in Notion were trashed. With only 8 Era 1 LIO cards, the practice game is now 4 turns with a 6 own + 2 rival + 3 neutral deal per side, the other 6 Era 1 cards go to the draw pile, and the later eras enter on turns 2, 3 and 4. Owner questions 1, 8 and 26 answered; the numbers in the others updated.
- Owner addition: neutral Era 3 card e3-neu-009 "October 7 and Gaza" (Owner question 14), designed with the owner. The deck is now 91 cards (Era 3: 8 LIO, 12 SAE, 8 neutral).
- Hand refill (19 Oct, Owner question 27): hands now refill to 8 at every turn start from the one draw pile, which
  is rebuilt from the discards when it runs out. The 6 own + 2 rival + 3 neutral deal and the stopgap are gone: all 28
  Era 1 cards start in the draw pile and the turn 1 refill deals the first hands, so the later eras' cards are now
  drawn and played. Owner questions 5 and 27 done; 34 and 41 resolved.
- Owner addition (21 Oct, Owner questions 51 and 52): five LIO cards drafted in docs/proposals/new-lio-cards.md and
  approved: End of the Soviet Union (e1-lio-014, Ops 3), Fall of the Taliban (e2-lio-014, Ops 3), Defence of Kyiv
  (e3-lio-014, Era 3's LIO Ops 4 card, once-only), Revolution of Dignity (e3-lio-015, Ops 2) and Fall of the
  Caliphate (e3-lio-016, Ops 2), each built with a test and listed in the TEST scenario. The deck is now 96 cards
  (Era 1: 9 LIO, 13 SAE, 7 neutral; Era 2: 11, 11, 8; Era 3: 11, 12, 8; plus the 6 future cards).
- Card overhaul (24 Dec 2026): the owner's answers and the new roster are in [overhaul.md](overhaul.md). The owner
  approved Era 1's 29 cards the same day: [overhaul-era-1.md](overhaul-era-1.md). Batch 1 (seven cards with no new
  engine step) is built. So is batch 2
  (Budapest Memorandum, NATO Enlargement 1999, Kosovo War and Cuba's Special Period in, Pristina Airport Dash out; Era 1
  has 30 cards and the deck 97), and batch 3 (Taiwan Strait Crisis, Korean Nuclear Crisis, Asian Financial Crisis,
  Srebrenica and Dayton and Embassy Bombings in, Al Jazeera Launches out; Era 1 has 32 cards and the deck 99). So are batch 4
  (Desert Storm Coalition, Oslo Accords, End of the Soviet Union, Handover of Hong Kong, Hainan Island Incident and
  Test Ban Treaty) and batch 5 (Shanghai Five, Ruble Default, Second Chechen War and South Africa Votes, which is new;
  Era 1 has 33 cards and the deck 100), and batch 6 (Battle of Mogadishu rebuilt; Partnership for Peace, Primakov's
  U-turn, Belgrade Embassy Bombing and Cox Report out; the tutorial's new first 16 cards; Era 1 has 29 cards and the
  deck 96), and batch 7 (Golden Shield and Rwandan Genocide). **Era 1 is built:** 29 cards, 10 LIO, 10 SAE and 9
  neutral.
  Era 2 has begun: September 11 is the event that starts the era, no card any more (Era 2 has 29 cards, 11 LIO, 11 SAE
  and 7 neutral, and the deck 95). Of Era 2's new and reworked cards, batch 2 is built (Article 5 Invoked, ABM Treaty
  Withdrawal, Smartphones and Social Networks, Euro Cash, Litvinenko Poisoning and Chinese Anti-Satellite Test), and
  batch 3 (China Joins the WTO, SARS and Oil at $147), batch 4 (Libya Disarms, Big Bang Enlargement, Cedar
  Revolution, the India-US Nuclear Deal and Fall of the Taliban), batch 5 (Estonian Cyberattacks, the North Korean
  Nuclear Test, Pink Tide, Russia-Georgia War and China Goes to Africa in; Peace Mission 2005 out; Era 2 has 30 cards,
  11 LIO, 12 SAE and 7 neutral, and the deck 96), and batch 6 (the score cards: PEPFAR, Colour Revolutions, Invasion
  of Iraq, Olympic Summer, Munich Speech and Abu Ghraib in; Curveball and Ana Montes Unmasked out; Era 2 has 29 cards,
  11 LIO, 11 SAE and 7 neutral, and the deck 95), and batch 7 (Natanz Revealed, Kosovo
  Declares Independence, Mumbai Attacks and the Mexican Drug War; IPCC Report and Nobel and Sovereign Wealth Funds
  out). **Era 2 is built:** 29 cards, 11 LIO, 11 SAE and 7 neutral, and September 11.
  Era 3 has begun: of its 31 cards, batch 1 is built (Chip Chokepoint, COVID-19, Paris Agreement, AI Compute Race
  and October 7 and Gaza) and batch 2 (Annexation of Crimea, Revolution of Dignity, Full-Scale Invasion and Defence
  of Kyiv; Private Constellation out), batch 3 (Stuxnet, Neptune Spear, Libya 2011 and the Iran Nuclear Deal;
  Ghost Stories out) and batch 4 (Syrian Intervention, Fall of the Assad Regime, Rise and Fall of the Caliphate,
  Migration Crises and Arab Spring) and batch 5 (Global Financial Crisis, Belt and Road, The Leaks, BRICS, Eurozone
  Crisis and Tariff Shock; Rare Earth Squeeze out) and batch 6 (Nordic Accession, AUKUS, Fall of Kabul, Hong Kong
  Security Law, South China Sea Islands, Coups in the Sahel and Populist Wave; Hypersonics on Parade out). **Era 3 is
  built:** 31 cards, 11 LIO, 12 SAE and 8 neutral, and the deck 95.
  **The six future cards are built too,** four of them entering on turn 10 and the two of 2026 on turn 11; Undersea Cable
  Patrols and Heat Dome Summer are out: [era-3.md](era-3.md), [overhaul-future.md](overhaul-future.md).
