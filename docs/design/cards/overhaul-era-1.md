# The new Era 1 cards: approved, not built yet

**Approved by the owner on 24 December 2026, in chat:** build all 29 cards as listed here, with the simpler Kosovo War (a
choice, no draw).

**Five cards changed later the same day.** A test on real boards found one answer nearly always right on Taiwan Strait
Crisis, Kosovo War, Kyoto Protocol, Asian Financial Crisis and South Africa Votes. Asked "Should I apply the five small
fixes (recommended), or keep those cards as approved?", the owner answered: "I approve all recommendations". The versions
below replace the ones approved earlier that day.

Part of the card overhaul (#1106): the owner's answers and the roster are in [overhaul.md](overhaul.md).
[era-1.md](era-1.md) describes the cards the game has today. Each building batch moves its own cards from here into that
file, so that file always matches the game.

## The era at a glance

| Side    | Cards | Ops 1 | Ops 2 | Ops 3 | Ops 4 | Ops in all |
| ------- | ----- | ----- | ----- | ----- | ----- | ---------- |
| LIO     | 10    | 1     | 5     | 3     | 1     | 24         |
| SAE     | 10    | 1     | 5     | 3     | 1     | 24         |
| Neutral | 9     | 2     | 6     | 1     | 0     | 17         |
| All     | 29    | 4     | 16    | 7     | 2     | 65         |

- **Kept 14, reworked 9, new 6.** The numbers of the six cards that go out (e1-lio-012, e1-sae-008, e1-sae-009,
  e1-sae-011, e1-sae-013, e1-neu-006) are never used again.
- **On the map:** 17 of the 29 act on named countries, 25 countries in all: 7 LIO, 5 SAE and 5 neutral cards. Every region has at least one.
- **Score:** 5 cards can move the score, four of them by 1 and End of the Soviet Union by 2.
- **Once-only:** Maastricht Treaty, Desert Storm Coalition, End of the Soviet Union, Handover of Hong Kong.
- **At most one choice on a card.** 17 cards have one.
- **Every name ends in its year,** so the deck reads as a history of the ten years.

## How the points are counted

The score is one shared track, so only the gap between the two sides counts. Each sum below is the average gain of one side
over the other. The yardstick is a rough one, set against the boards of 24 games between two Medium computer players with
today's deck; play decides:

| What a card gives                                                                        | Counted as   |
| ---------------------------------------------------------------------------------------- | ------------ |
| 1 point to use                                                                           | 1            |
| A spend that may also intervene, on top of its points                                    | 0.5          |
| 1 point that only places influence, or comes at the end of the turn                      | 0.85         |
| 1 point only for a few countries or one region / only for placing in East and South Asia | 0.8 / 0.7    |
| 1 influence in a named battleground / in another named country                           | 1 / 0.75     |
| SAE losing 2 in Serbia (or all it has) / 1 in Cuba                                       | 1 / 0.5      |
| LIO losing 1 in Taiwan / in Japan                                                        | 1 / 0.5      |
| The score moving 1                                                                       | 1            |
| 1 point fewer each time a side spends this turn (measured on #1106: 1 to 1.6)            | 1.25         |
| 1 extra point each time a side spends this turn (measured on #1106: 2 to 3)              | 2            |
| Seeing a hand                                                                            | 0.5          |
| Escalation moving 1, a Lasting tag                                                       | 0, but named |

The extra 0.5: one point intervening in a stability-1 country swings 2.5 influence on average, against 1 for placing. In
those 24 games LIO had such a target open in 24, 6 and 15 games at the start of turns 1, 2 and 3, and SAE in 0, 12 and 17: about half
the time over the era.

"Named" matters for the choices: Escalation at 3, 4 and 5 closes Eastern Europe and Central Asia, East and South Asia, then
Europe, so moving it can be the reason for an answer.

**The board test.** All 29 cards were then played on boards from 24 new games between two Medium players: 72 openings and
288 later plays, with both sides choosing for the best result. Where a choice below says "on the boards", it gives the
share of leads on which that answer was better; on the rest the two were about equal, or it hung on the rival's answer. The
range is over three ways of valuing a board. The two counts can disagree: 3 influence in one named battleground is worth 3 above,
but on many boards it changes nothing. The test stops right after the card, and doesn't count a drop in Escalation, the
Credibility duty or a Lasting tag's later use.

Five other cards were tested for the same fault, and stay as approved:

- **Cuba's Special Period:** letting Havana go was right on 99% of leads, and no clean fix was found. Each one tried moved the
  one-sided choice to another moment of the turn. When SAE plays the card itself, keeping Havana afloat is often right.
- **Korean Nuclear Crisis:** its "no" can be a crisis when SAE plays it at Escalation 5, but SAE sees that coming and does better
  with the card's points. Taking the raise out changed no good play.
- **NATO Enlargement:** letting it pass is better on 83 to 92% of leads, but by less than 1 point and less often later in the
  turn. More influence in Belarus barely helped.
- **Oslo Accords:** which answer is right turns wholly on what a step on the score is worth.
- **Rwandan Genocide:** staying out was right on every lead, and doing nothing being the easy answer is the card's point.

## Notation

Each card's heading gives its exact name, year included.

The **Playable** line uses the notation of [deck-plan.md](deck-plan.md) and the new steps:

| Notation                                   | Means                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------------ |
| `influence lio +2 in poland`               | LIO's influence in Poland goes up by 2, wherever LIO's influence is      |
| `influence sae -1 in ukraine`              | SAE's influence in Ukraine goes down by 1, never below 0                 |
| `score lio +1`                             | The score moves 1 towards LIO                                            |
| `spend sae 4 in countries(...) place only` | SAE gets 4 points that only place influence, and only in those countries |
| `spend sae 2 in regions(...)`              | SAE gets 2 points for any action, but only in that region                |
| `escalate +1`                              | Escalation rises by 1 (the `escalate` step today's cards already use)    |

**No step from the "on demand" list is needed.** One small thing for the builder: LIO's Resilient institutions sets a 1
aside unless that 1 is LIO's best result, and today the engine can only judge that for points. It should learn fixed influence too, for South Africa Votes, whose one draw settles both sides' answers and carries no `madeFor`.

## LIO (10)

### e1-lio-001 · Maastricht Treaty 1992 · LIO · Ops 2 · once-only

- **Event:** Twelve states found the European Union and promise a single currency.
- **Design:** The tempo card: 1 point now, and every later spend this turn is stronger. Play it early in the turn.
- **Playable:** `marker "union founded" lasting; spend lio 1; mod lio +1 (turn); once-only`
- **Card text:** LIO gets 1 point to use. After that, LIO gets 1 extra point each time it spends points this turn. Lasting: Union founded. The card leaves the game after its event.
- **Points:** LIO 3.5 as a lead card (1.5 + 2), less later in the turn.
- **History:** Twelve states signed the Treaty on European Union at Maastricht on 7 February 1992. It took effect on 1 November 1993, creating the European Union and the path to a single currency.
- **Theme:** alliances
- **Changed:** once-only, as the owner chose. Nothing else: it is the tutorial's first card. Euro Cash and Big Bang Enlargement read its tag.

### e1-lio-002 · Budapest Memorandum 1994 · LIO · Ops 2

- **Event:** Ukraine gives up the Soviet nuclear weapons on its soil, the world's third-largest stock, for a promise.
- **Design:** LIO gains ground in Ukraine and Kazakhstan. SAE keeps its word for a free point and a calmer world, or breaks it and hits Ukraine.
- **Playable:** `influence lio +2 in ukraine; influence lio +1 in kazakhstan; ask sae "Honour the assurances?" -> v; if yes v { spend sae 1; escalate -1 } else { marker "hollow assurance" lasting; influence lio -1 in ukraine }`
- **Card text:** LIO adds 2 influence in Ukraine and 1 in Kazakhstan. Then SAE chooses whether to honour the assurances. Yes: SAE gets 1 point to use, and Escalation drops by 1. No: LIO loses 1 influence in Ukraine, and Lasting: Hollow assurance.
- **The choice (SAE):** yes +1.5, a free point; no +1, the loss in Ukraine, and an easier Crimea in Era 3. "No" wins when it breaks LIO's hold on Ukraine, as it does when both sides started with nothing there. "Yes" wins when Ukraine is settled, or when a calmer world reopens a region SAE wants to act in.
- **Points:** LIO 1.75 (3 - 1.25).
- **History:** On 5 December 1994 the United States, the United Kingdom and Russia gave Ukraine, Belarus and Kazakhstan security assurances in return for giving up the Soviet nuclear weapons left on their territory. Russia seized Crimea from Ukraine in 2014.
- **Theme:** alliances, arms
- **Changed:** acts on Ukraine and Kazakhstan. The old "yes" was better by 2 to 2.7 points; the two are now close. Crimea still reads the tag.

### e1-lio-004 · NATO Enlargement 1999 · LIO · Ops 3

- **Event:** Poland, Hungary and the Czech Republic join the alliance.
- **Design:** LIO moves into Poland with points to follow up. SAE answers with a union of its own in Belarus, or takes the partnership on offer.
- **Playable:** `influence lio +2 in poland; spend lio 2; ask sae "Protest the enlargement?" -> v; if yes v { influence sae +2 in belarus } else { spend sae 1 }`
- **Card text:** LIO adds 2 influence in Poland and gets 2 points to use on one action. Then SAE chooses whether to protest. Yes: SAE adds 2 influence in Belarus. No: SAE gets 1 point to use.
- **The choice (SAE):** yes +1.5, fixed in Belarus; no +1.5, anywhere. "Yes" is an investment: 2 falls short of taking Belarus, which has stability 3, unless SAE has some there. "No" is worth more now, when one point takes a country or pushes LIO back.
- **Points:** LIO 3 (2 + 2.5 - 1.5).
- **History:** Poland, Hungary and the Czech Republic joined NATO on 12 March 1999, the first enlargement since the Cold War. NATO had offered its old rivals, Russia included, a Partnership for Peace in 1994. Russia opposed the enlargement. Later that year, on 8 December 1999, it signed a treaty on a Union State with Belarus, building on earlier agreements.
- **Theme:** alliances
- **Changed:** acts on Poland and Belarus. The old protest was better by 1.3 to 1.8 points. It takes in the Partnership for Peace.

### e1-lio-006 · Desert Storm Coalition 1991 · LIO · Ops 3 · once-only

- **Event:** A coalition of more than thirty nations frees Kuwait in six weeks.
- **Design:** The one moment with a single superpower: a foothold in the Gulf, and SAE is slowed for the turn if LIO plays it.
- **Playable:** `influence lio +2 in saudi-arabia; influence lio +1 in iraq; escalate +1; if played lio { mod sae -1 min 1 (turn) }; once-only`
- **Card text:** LIO adds 2 influence in Saudi Arabia and 1 in Iraq. Escalation rises by 1. When LIO plays this: SAE gets 1 point fewer each time it spends points this turn (never below 1). The card leaves the game after its event.
- **Points:** LIO 3.75 (1.5 + 1 + 1.25), or 2.5 when SAE plays it.
- **History:** The air campaign began on 17 January 1991 and a ceasefire followed on 28 February. A coalition of more than thirty nations, acting under a UN mandate, drove Iraqi forces out of Kuwait. US combat forces stayed in Saudi Arabia until 2003.
- **Theme:** alliances, proxy wars
- **Changed:** Ops 4 to 3, as the owner chose. Acts on Saudi Arabia and Iraq instead of giving 3 points anywhere.

### e1-lio-010 · Arrest of Aldrich Ames 1994 · LIO · Ops 2

- **Event:** The FBI arrests one of the CIA's own counter-intelligence officers after nine years of betrayal.
- **Design:** The spy card with no gamble: LIO reads SAE's hand now, and builds on what it learnt at the end of the turn.
- **Playable:** `show sae; on turnEnd { spend lio 2 }`
- **Card text:** LIO sees SAE's hand. At the end of the turn, LIO gets 2 points for placing influence.
- **Points:** LIO 2.2 (0.5 + 1.7).
- **History:** Aldrich Ames, a CIA counter-intelligence officer, was arrested on 21 February 1994 after nine years of spying for the Soviet Union and Russia. His betrayal exposed many Western agents, and at least ten were executed.
- **Theme:** gray zone, intelligence
- **Changed:** the draw goes out, and the points come at the end of the turn. Before, it was nearly The Hanssen Leak with the sides swapped.

### e1-lio-011 · Dot-com Boom 1995 · LIO · Ops 2

- **Event:** A browser company's share price doubles on day one and the web goes mainstream.
- **Design:** Every move SAE makes feeds the boom, so it pays early in the turn. Late in the turn it is a bust.
- **Playable:** `on cardPlayed by sae (turn) { spend lio 1 }`
- **Card text:** After each of SAE's later plays this turn (lead cards don't count), LIO gets 1 point to use.
- **Points:** LIO about 2.5: 3 as a lead card or as LIO's first play, 1.5 as its second. SAE can bury it as the turn's last play.
- **History:** Netscape's shares more than doubled on their first day of trading, 9 August 1995, often taken as the start of the dot-com boom. The Nasdaq index peaked in March 2000 and had lost more than three quarters of its value by late 2002.
- **Theme:** technology, information
- **Changed:** only SAE's plays pay, and the extra point at once goes. The card was worth far more than its Ops.

### e1-lio-013 · Oslo Accords 1993 · LIO · Ops 1

- **Event:** A handshake on the White House lawn promises peace in the Middle East.
- **Design:** A small gain in Israel. SAE can win ground by backing the groups that reject the peace, and is blamed for it.
- **Playable:** `influence lio +1 in israel; ask sae "Back the spoilers?" -> v; if yes v { influence sae +1 in lebanon; score lio +1 } else { escalate -1 }`
- **Card text:** LIO adds 1 influence in Israel. Then SAE chooses whether to back the spoilers. Yes: SAE adds 1 influence in Lebanon, and the score moves 1 towards LIO. No: Escalation drops by 1.
- **The choice (SAE):** yes -0.25 (0.75 in Lebanon, less 1 of score); no 0. "Yes" wins when 1 influence takes Lebanon and puts SAE on the board in the Middle East, which is worth more than a step when the region scores. "No" wins when Lebanon is settled, the score is tight, or a calmer world reopens a region.
- **Points:** LIO 1.1 (1 + 0.1).
- **History:** Israel and the Palestine Liberation Organization signed the Declaration of Principles at the White House on 13 September 1993, a framework for Palestinian self-government. Hezbollah in Lebanon and other groups opposed it. In November 1995 an Israeli extremist opposed to the deal murdered the prime minister who had agreed to it.
- **Theme:** proxy wars, alliances
- **Changed:** acts on Israel and Lebanon. "Yes" leaned better by about 1 point; the two are now close.

### e1-lio-014 · End of the Soviet Union 1991 · LIO · Ops 4 · once-only

- **Event:** The red flag comes down over the Kremlin on Christmas night, and fifteen states take its place.
- **Design:** The biggest event of the era: a jump on the score and a foothold in three new states. SAE rebuilds in the east, or saves its strength for elsewhere.
- **Playable:** `if played lio { score lio +2 } else { score lio +1 }; influence lio +2 in ukraine; influence lio +1 in estonia; influence lio +1 in georgia; ask sae "Rebuild next door?" -> v; if yes v { influence sae +2 in kazakhstan } else { spend sae 1 }; once-only`
- **Card text:** The score moves 2 towards LIO (1 when SAE plays this). LIO adds 2 influence in Ukraine, and 1 each in Estonia and Georgia. SAE chooses whether to rebuild. Yes: SAE adds 2 in Kazakhstan. No: SAE gets 1 point to use. The card leaves the game after its event.
- **The choice (SAE):** yes +2, all in Kazakhstan; no +1.5, wherever SAE likes, and more when it can push LIO back out of Georgia. "Yes" wins when 2 more takes Kazakhstan. "No" wins when SAE holds it already, or on turn 1, when Georgia is open to interventions.
- **Points:** LIO 4 (2 + 3.75 - 1.75), or 3 when SAE plays it.
- **History:** On 8 December 1991 the leaders of Russia, Ukraine and Belarus agreed to dissolve the Soviet Union and found the Commonwealth of Independent States. The Soviet president resigned on 25 December, and the Union ended the next day. Estonia, Latvia and Lithuania had already won recognition in September.
- **Theme:** alliances
- **Changed:** Ops 3 to 4 and once-only, as the owner chose. Acts on the new states. "Yes" was better by about 1 point.

### e1-lio-015 · Kosovo War 1999 · LIO · Ops 3 · new

- **Event:** Seventy-eight days of bombing, a deadly hit on China's embassy, and a race for an airport.
- **Design:** LIO takes Serbia by force. SAE's paratroopers can grab a foothold, or SAE lets it go.
- **Playable:** `marker "Kosovo War" lasting; influence sae -2 in serbia; influence lio +3 in serbia; spend lio 1; ask sae "Race for the airport?" -> v; if yes v { influence sae +2 in serbia } else { spend sae 1 }`
- **Card text:** SAE loses 2 influence in Serbia (or all it has), and LIO adds 3 there and gets 1 point to use. Then SAE chooses whether to race for the airport. Yes: SAE adds 2 influence in Serbia. No: SAE gets 1 point to use. Either way, Lasting: Kosovo War.
- **The choice (SAE):** yes +2; no +1.5. On the boards, "yes" was better on 56 to 58% of leads and "no" on 29 to 32%. "Yes" wins when the 2 break LIO's hold on Serbia, as they did on 52 of 72 openings. "No" wins when LIO holds it anyway, or when a free point does more elsewhere.
- **Points:** LIO 3.75 (1 + 3 + 1.5 - 1.75).
- **History:** NATO bombed Yugoslavia, by then only Serbia and Montenegro, from 24 March to 10 June 1999, without the UN Security Council's authorisation. NATO said it was acting to stop attacks on Kosovo's Albanians, hundreds of thousands of whom were driven out during the campaign. On 7 May its aircraft hit the Chinese embassy in Belgrade, killing three Chinese journalists. On 12 June about 200 Russian troops occupied Pristina airport ahead of NATO's forces.
- **Theme:** proxy wars, alliances
- **Why it is new:** the owner brought it back. It takes in Primakov's U-turn and the airport dash, and tells the embassy bombing in its history.
- **Era 2 reads the tag:** Kosovo Declares Independence and Munich Speech 2007.

### e1-lio-016 · Cuba's Special Period 1993 · LIO · Ops 2 · new

- **Event:** Moscow's cheap oil dries up. Havana goes dark, and Cubans ride bicycles to work.
- **Design:** SAE pays to keep its old ally afloat, or watches its position in Cuba shrink.
- **Playable:** `influence lio +1 in cuba; ask sae "Keep Havana afloat?" -> v; if yes v { mod sae -1 min 1 (turn) } else { influence sae -1 in cuba; influence lio +1 in cuba }`
- **Card text:** LIO adds 1 influence in Cuba. Then SAE chooses whether to keep Havana afloat. Yes: SAE gets 1 point fewer each time it spends points this turn (never below 1). No: SAE loses 1 influence in Cuba, and LIO adds 1 more.
- **The choice (SAE):** yes -1.25; no -1 when SAE has nothing in Cuba, as in half the games, and -2 when it has. "Yes" wins when Cuba is SAE's one hold in the Americas, or when only cheap plays are left. "No" wins when SAE has little there, or a big play is still to come.
- **Points:** LIO 2.4 (1 + 1.4).
- **History:** Soviet aid and cheap oil ended with the Soviet Union in 1991. Cuba called the hardship that followed the Special Period, and its economy shrank by about a third between 1990 and 1993. In the summer of 1994 more than 30,000 Cubans left on rafts for the United States.
- **Theme:** energy, sanctions
- **Why it is new:** Cuba is a battleground in Era 1 and had no card.

## SAE (10)

### e1-sae-001 · Battle of Mogadishu 1993 · SAE · Ops 2

- **Event:** Eighteen US soldiers die in one battle, and the appetite for intervention fades.
- **Design:** SAE's friends gain a foothold, and LIO is slowed for the turn, so it teaches when to let a rival's event happen.
- **Playable:** `marker "intervention fatigue" lasting; influence sae +1 in somalia; mod lio -1 min 1 (turn)`
- **Card text:** SAE adds 1 influence in Somalia. LIO gets 1 point fewer each time it spends points this turn (never below 1). Lasting: Intervention fatigue.
- **Points:** SAE 2 (0.75 + 1.25). One influence takes Somalia, and nobody starts there.
- **History:** On 3 and 4 October 1993 a US raid in Mogadishu, Somalia, turned into a day-long battle in which 18 US soldiers and several hundred Somalis were killed. US forces left Somalia by the end of March 1994.
- **Theme:** proxy wars
- **Changed:** acts on Somalia, and takes over the tutorial lesson of Primakov's U-turn. Rwandan Genocide still reads its tag.

### e1-sae-002 · Handover of Hong Kong 1997 · SAE · Ops 4 · once-only

- **Event:** The Union flag comes down over a territory promised fifty years of autonomy.
- **Design:** SAE's biggest event: prestige on the score, and points to use with it.
- **Playable:** `marker "one country, two systems" lasting; score sae +1; if played lio { spend sae 2 } else { spend sae 3 }; once-only`
- **Card text:** The score moves 1 towards SAE. SAE gets 3 points to use on one action (2 when LIO plays this). Lasting: One country, two systems. The card leaves the game after its event.
- **Points:** SAE 4.5 (1 + 3.5), or 3.5 when LIO plays it.
- **History:** Britain returned Hong Kong to China on 1 July 1997. Under the 1990 Basic Law the territory was promised a high degree of autonomy for fifty years, to 2047.
- **Theme:** alliances, gray zone
- **Changed:** the score move is new. It was a plain 3 points, the same as Second Chechen War. Hong Kong Security Law still reads its tag.

### e1-sae-003 · Golden Shield 1998 · SAE · Ops 2

- **Event:** China starts building a national system to watch its people, online and off.
- **Design:** LIO's companies can sell the parts: good money now, a stronger rival by the end of the turn.
- **Playable:** `spend sae 2; ask lio "Sell the equipment?" -> v; if yes v { spend lio 2; on turnEnd { spend sae 3 } }`
- **Card text:** SAE gets 2 points to use on one action. Then LIO chooses whether to sell the equipment. Yes: LIO gets 2 points to use on one action, and at the end of the turn, SAE gets 3 points for placing influence. No: nothing more happens.
- **The choice (LIO):** yes -0.05 (2.5 now, less 2.55 later); no 0. "Yes" wins when 2 points now flip a country or settle Credibility. "No" wins on an era's last turn, when SAE's 3 points land just before the regions score and LIO can't answer.
- **Points:** SAE 2.5.
- **History:** China's Ministry of Public Security launched the Golden Shield surveillance project in 1998, with some equipment bought from Western companies. It is closely linked with the Great Firewall, which blocks foreign websites.
- **Theme:** cyber, information
- **Changed:** was Dot-com Boom with the sides swapped. Now it is a trade between now and later.

### e1-sae-004 · Second Chechen War 1999 · SAE · Ops 3

- **Event:** A new prime minister goes to war, and the war helps win him the Kremlin.
- **Design:** A harder Kremlin leans on its southern neighbours, and has points left for the rest of the old Union.
- **Playable:** `influence sae +1 in georgia; influence sae +1 in azerbaijan; if played lio { spend sae 1 in regions(eastern-europe-central-asia) } else { spend sae 2 in regions(eastern-europe-central-asia) }; escalate +1; marker "Second Chechen War" lasting`
- **Card text:** SAE adds 1 influence each in Georgia and Azerbaijan. Then SAE gets 2 points to use on one action in Eastern Europe and Central Asia (1 when LIO plays this). Escalation rises by 1. Lasting: Second Chechen War.
- **Points:** SAE 3.35 (1 + 0.75 + 1.6), or 2.55 when LIO plays it. That region is usually closed to interventions after turn 1, so the points mostly place influence.
- **History:** Russian ground forces entered Chechnya, a breakaway region of Russia, on 1 October 1999, after fighters from there raided neighbouring Dagestan and bombings hit Russian apartment blocks. The prime minister, appointed that August, became acting president on 31 December and won the election of 26 March 2000. Russia accused Georgia of sheltering Chechen fighters in the Pankisi Gorge.
- **Theme:** proxy wars, populism
- **Changed:** acts on Georgia and Azerbaijan instead of giving 3 points anywhere, and tells the change in the Kremlin.
- **Era 2 reads the tag:** Russia-Georgia War 2008 and Litvinenko Poisoning.

### e1-sae-005 · The Hanssen Leak 2001 · SAE · Ops 2

- **Event:** An FBI agent sells secrets for two decades before he is caught.
- **Design:** A strong haul with a small chance that the mole is caught early.
- **Playable:** `spend sae 2; show lio; draw sae -> d; if d <= 2 { spend lio 1 }`
- **Card text:** SAE gets 2 points to use on one action and sees LIO's hand. Then draw from SAE's deck (the World deck when LIO plays this). 2 or less: LIO gets 1 point to use.
- **Points:** SAE 2.5 (2.5 + 0.5 - 0.5).
- **History:** FBI agent Robert Hanssen was arrested on 18 February 2001, after spying for the Soviet Union and Russia on and off since 1979. He was sentenced to life imprisonment.
- **Theme:** gray zone, intelligence
- **Changed:** nothing but the year in its name.

### e1-sae-006 · Shanghai Five 1996 · SAE · Ops 3

- **Event:** Russia and China turn border talks into a regional club.
- **Design:** SAE builds up its Asian neighbours, the club's first members and two that joined later, and chooses how to spread the points.
- **Playable:** `spend sae 4 in countries(kazakhstan, kyrgyzstan, tajikistan, pakistan, india) place only`
- **Card text:** SAE gets 4 points for placing influence in Kazakhstan, Kyrgyzstan, Tajikistan, Pakistan or India.
- **Points:** SAE 3.2 (4 x 0.8).
- **History:** China, Russia, Kazakhstan, Kyrgyzstan and Tajikistan met in Shanghai on 26 April 1996 to build military trust along their borders. With Uzbekistan they founded the Shanghai Cooperation Organisation there on 15 June 2001. India and Pakistan joined it in June 2017.
- **Theme:** alliances
- **Changed:** acts on the club's members, first and later, instead of giving points anywhere.

### e1-sae-007 · Taiwan Strait Crisis 1996 · SAE · Ops 3

- **Event:** Missiles splash down near Taiwan before its first direct presidential election.
- **Design:** LIO guards Taiwan and leaves the rest of the map open, or gives ground there.
- **Playable:** `escalate +1; ask lio "Send the carriers?" -> v; if yes v { spend sae 2 } else { influence lio -1 in taiwan; influence sae +3 in taiwan }`
- **Card text:** Escalation rises by 1. Then LIO chooses whether to send the carriers. Yes: SAE gets 2 points to use on one action. No: LIO loses 1 influence in Taiwan, and SAE adds 3 there.
- **The choice (LIO):** yes -2.5, wherever SAE likes; no -4, all in Taiwan. On the boards, "yes" was better on 14 to 51% of leads and "no" on 31 to 74%, as influence in one named country often changes nothing. "Yes" wins when "no" would give SAE Taiwan. "No" wins when LIO's hold is safe, or when 2 free points would hurt more elsewhere.
- **Points:** SAE 3.25.
- **History:** China fired missiles into the waters near Taiwan and held exercises between July 1995 and March 1996, ahead of Taiwan's first direct presidential election on 23 March 1996. The United States sent two aircraft-carrier groups to the area.
- **Theme:** gray zone, alliances
- **Changed:** acts on Taiwan. In today's deck "yes" was better by about 3 points, the worst choice in the deck. The version approved first (3 points, or 2 in Taiwan) made "no" right on 97% of leads.

### e1-sae-010 · Hainan Island Incident 2001 · SAE · Ops 1

- **Event:** A US spy plane and a Chinese fighter collide; 24 crew are held for eleven days.
- **Design:** An apology costs face at once. Refusing leaves SAE more time with the plane, and it pays later.
- **Playable:** `ask lio "Say sorry?" -> v; if yes v { score sae +1 } else { on turnEnd { spend sae 2 in regions(east-south-asia) place only } }`
- **Card text:** LIO chooses whether to say sorry. Yes: the score moves 1 towards SAE. No: at the end of the turn, SAE gets 2 points for placing influence in East and South Asia.
- **The choice (LIO):** yes -1; no -1.4 (2 x 0.7). "Yes" wins while Asia is open, above all on an era's last turn. "No" wins when Asia is settled, or when the score is tight.
- **Points:** SAE 1.2.
- **History:** On 1 April 2001 a US Navy reconnaissance plane collided with a Chinese fighter near Hainan Island. The Chinese pilot died, and the 24 US crew were held for eleven days, until China accepted a carefully worded US letter. China let the plane leave only in pieces, in July.
- **Theme:** gray zone
- **Changed:** both answers are new. The old card gave SAE about nothing once LIO answered well.

### e1-sae-012 · Shock Therapy Backlash 1993 · SAE · Ops 2

- **Event:** Prices are freed, savings vanish, and tanks shell the parliament.
- **Design:** LIO can bet on Russia's reformers, and both sides can see how good the odds are.
- **Playable:** `ask lio "Fund the reformers?" -> v; if yes v { draw lio -> d; if d >= 4 { spend sae 1 } else { spend sae 3 } } else { spend sae 2 }`
- **Card text:** LIO chooses whether to fund the reformers. No: SAE gets 2 points to use on one action. Yes: draw from LIO's deck. 4 or more: SAE gets 1 point to use. Otherwise: SAE gets 3 points to use on one action.
- **The choice (LIO):** yes -2.5 with a full deck (a little less when LIO plays the card, as it draws a first 1 again); no -2.5. "Yes" wins when LIO's low numbers are already out of its deck. "No" wins when its high ones are.
- **Points:** SAE 2.5.
- **History:** Russia freed most prices on 2 January 1992, and inflation wiped out savings. The struggle between president and parliament ended on 4 October 1993, when tanks shelled the parliament building.
- **Theme:** finance, populism
- **Changed:** both answers used to come to the same. Now it is a bet that the state of LIO's deck decides.

### e1-sae-014 · Korean Nuclear Crisis 1994 · SAE · Ops 2 · new

- **Event:** North Korea starts unloading fuel that could give it bomb material, and Washington draws up plans to strike.
- **Design:** LIO buys a deal that props up the North, or stands firm and worries its own allies.
- **Playable:** `influence sae +1 in north-korea; ask lio "Make a deal?" -> v; if yes v { influence sae +1 in north-korea; escalate -1 } else { influence lio -1 in japan; influence sae +1 in south-korea; escalate +1; marker "Korean Crisis" lasting }`
- **Card text:** SAE adds 1 influence in North Korea. Then LIO chooses whether to make a deal. Yes: SAE adds 1 more there, and Escalation drops by 1. No: LIO loses 1 influence in Japan, SAE adds 1 in South Korea, Escalation rises by 1, and Lasting: Korean Crisis.
- **The choice (LIO):** yes -1; no -0.75 when LIO has nothing in Japan, as in half the games, and -1.75 when it has, and a worse test in Era 2. "Yes" wins when LIO leans on Japan, or wants a calmer world. "No" wins when it has nothing to lose there, or when one more would give SAE North Korea. At Escalation 5, "no" is a crisis for whichever side played the card.
- **Points:** SAE 2.1 (1 + 1.1).
- **History:** In 1994 North Korea removed fuel from its Yongbyon reactor, and the United States prepared plans for a strike. Under the Agreed Framework of 21 October 1994 the North froze its reactors in return for fuel oil and two new ones. The deal collapsed in 2002, and North Korea tested a bomb in 2006.
- **Theme:** arms
- **Why it is new:** North Korea is a battleground in Era 1 and had no card.
- **Era 2 reads the tag:** North Korean Nuclear Test.

## Neutral (9)

A neutral card gives both sides the same chance, so its points come out near 0 for either side. That makes these cards the
natural lead cards, and good plays when the board suits the side that holds one.

### e1-neu-001 · Rwandan Genocide 1994 · neutral · Ops 2

- **Event:** Radio calls for murder for a hundred days, and the world looks away.
- **Design:** Only a side that sends help gains anything, and helping costs it the turn. After Mogadishu, it costs LIO more.
- **Playable:** `ask both "Send help?" -> v; if yes v[lio] { influence lio +1 in rwanda; if has "intervention fatigue" { mod lio -2 min 1 (turn) } else { mod lio -1 min 1 (turn) } }; if yes v[sae] { influence sae +1 in rwanda; mod sae -1 min 1 (turn) }`
- **Card text:** Both sides secretly choose whether to send help. Help: that side adds 1 influence in Rwanda, then gets 1 point fewer each time it spends points this turn (never below 1). If Intervention fatigue is lasting and LIO helps, LIO gets 2 points fewer each time instead.
- **The choice (both):** help from -1 early in the turn to +1 at its end (1 influence, less 0 to 2 points; more for LIO with Intervention fatigue); stay out 0. "Help" wins late in the turn, or when Rwanda, which 1 influence can take, decides Africa. "Stay out" wins early, or when the region is settled.
- **Points:** even.
- **History:** Between April and July 1994 an estimated 500,000 to 800,000 people, mostly Tutsi, were murdered in Rwanda, urged on by the radio station RTLM. In April the UN cut its force there from about 2,500 troops to 270.
- **Theme:** information, proxy wars
- **Changed:** acts on Rwanda, and is now about who sends help. Nothing in it rewards the killing.

### e1-neu-002 · Asian Financial Crisis 1997 · neutral · Ops 3

- **Event:** The Thai baht falls, and the "miracle" economies follow.
- **Design:** Buy a strong place in South Korea, or use the money elsewhere, without knowing what the rival does.
- **Playable:** `ask both "Bail out South Korea?" -> v; if yes v[lio] { influence lio +3 in south-korea } else { spend lio 1 }; if yes v[sae] { influence sae +3 in south-korea } else { spend sae 1 }`
- **Card text:** Both sides secretly choose whether to bail out South Korea. Bail out: that side adds 3 influence there. Refuse: that side gets 1 point to use.
- **The choice (both):** bail out +2.25 (3 x 0.75); refuse +1.5. Alone, 3 takes South Korea; if both pay, nobody has it. On the boards, "bail out" was better on 6 to 42% of leads for LIO and 24 to 60% for SAE, and "refuse" on 28 to 72% and 24 to 36%; for SAE it often hung on what LIO did. "Bail out" wins to take the country, or to stop the rival taking it. "Refuse" wins when South Korea is settled, or when 1 point decides something elsewhere.
- **Points:** even.
- **History:** Thailand floated the baht on 2 July 1997, and the crisis spread to Indonesia, South Korea and beyond. In December South Korea agreed a rescue led by the International Monetary Fund worth about 58 billion dollars, the largest until then.
- **Theme:** finance
- **Changed:** acts on South Korea and drops the draw. In today's deck "yes" was better for both sides; the text is a third of its old length. The version approved first gave 2 points for "refuse", which was then right on 83 to 97% of leads.

### e1-neu-003 · Ruble Default 1998 · neutral · Ops 2

- **Event:** Russia defaults on its own debt, and the shock nearly sinks a giant American hedge fund.
- **Design:** Investors run to safety, which helps LIO. SAE can wipe its debts for a bigger play, and send LIO more of the money.
- **Playable:** `spend lio 1; ask sae "Default?" -> v; if yes v { spend sae 2; spend lio 1 place only } else { spend sae 1 }`
- **Card text:** LIO gets 1 point to use. Then SAE chooses whether to default. Yes: SAE gets 2 points to use on one action, then LIO gets 1 more point for placing influence. No: SAE gets 1 point to use.
- **The choice (SAE):** yes +1.65 (2.5, less LIO's 0.85); no +1.5. "Yes" wins when 2 points together flip a country or settle Credibility. "No" wins when 1 more influence would take a country for LIO.
- **Points:** about even (LIO 1.5, SAE 1.6).
- **History:** On 17 August 1998 Russia devalued the ruble and defaulted on its domestic debt. The shock led to a 3.6 billion dollar rescue of the hedge fund Long-Term Capital Management that September.
- **Theme:** finance
- **Changed:** the draw goes out. "Default" was better by about 1 point; the two are now close.

### e1-neu-004 · Test Ban Treaty 1996 · neutral · Ops 2

- **Event:** Most of the world agrees to stop nuclear test explosions, but the treaty needs 44 named states to ratify it.
- **Design:** The credit for signing, or a free hand. If both sign, the world calms down instead.
- **Playable:** `ask both "Ratify?" -> v; if yes v[lio] { if yes v[sae] { escalate -1 } else { score lio +1; spend sae 1 place only } } else { spend lio 1 place only; if yes v[sae] { score sae +1 } else { spend sae 1 place only } }`
- **Card text:** Both sides secretly choose whether to ratify. Refuse: that side gets 1 point for placing influence. Only one ratifies: the score moves 1 towards it. Both ratify: Escalation drops by 1 instead.
- **The choice (both):** ratify +1 of score; refuse +0.85. The gap is the same whatever the rival does. "Refuse" wins when 1 influence takes a country. "Ratify" wins when it doesn't, when a side is a step from the end of the track, or to reopen a region.
- **Points:** even.
- **History:** The Comprehensive Nuclear-Test-Ban Treaty opened for signature on 24 September 1996. India and Pakistan tested in 1998, the US Senate rejected ratification on 13 October 1999, and the treaty has never entered into force.
- **Theme:** arms
- **Changed:** refusing used to be better whatever the rival did. Now it is score against points.

### e1-neu-007 · First Crew on the ISS 2000 · neutral · Ops 1

- **Event:** An American and two Russians move into a new space station their countries are building with others.
- **Design:** Cooperation lifts everyone, and whoever has the bigger plays left gains most.
- **Playable:** `mod both +1 (turn)`
- **Card text:** Each side gets 1 extra point each time it spends points this turn.
- **Points:** even as a lead card. Later in the turn it helps whoever has more plays left.
- **History:** The station's first crew, one American and two Russians, arrived in November 2000. People have lived there without a break ever since.
- **Theme:** space
- **Changed:** nothing but the year in its name.

### e1-neu-008 · Kyoto Protocol 1997 · neutral · Ops 2

- **Event:** Rich countries promise to cut emissions; the biggest one never ratifies.
- **Design:** Wait, and shape the map last, or take the same points at once and use them for anything.
- **Playable:** `ask both "Commit to the targets?" -> v; if yes v[lio] { on turnEnd { spend lio 3 } } else { spend lio 3 }; if yes v[sae] { on turnEnd { spend sae 3 } } else { spend sae 3 }`
- **Card text:** Both sides secretly choose whether to commit to the targets. Commit: at the end of the turn, that side gets 3 points for placing influence. Refuse: that side gets 3 points to use on one action now.
- **The choice (both):** commit +2.55 at the end of the turn; refuse +3.5 now, for anything. On the boards, "commit" was still better on 39 to 65% of leads and "refuse" on 10 to 24%, as the last influence of a turn can't be answered. "Commit" wins on an era's last turn, just before the regions score. "Refuse" wins when a country must be taken back now, or when the points are needed for Credibility, which the board test didn't count.
- **Points:** even.
- **History:** The Kyoto Protocol was adopted on 11 December 1997 and entered into force on 16 February 2005. The United States signed it in 1998 but never ratified it.
- **Theme:** climate
- **Changed:** the old answers hardly mattered (0.3 to 0.8 points). Now it is points late, for placing only, or points now, for anything. The version approved first gave 2 for "refuse", and "commit" was right on 72 to 93% of leads.

### e1-neu-009 · Srebrenica and Dayton 1995 · neutral · Ops 2 · new

- **Event:** The world waits too long to stop a war in Bosnia. Then a peace is signed.
- **Design:** The cost of waiting falls on both sides. What there is to gain comes from making the peace.
- **Playable:** `mod both -1 min 1 (turn); if played lio { influence lio +1 in serbia } else { influence sae +1 in serbia }; escalate -1`
- **Card text:** Each side gets 1 point fewer each time it spends points this turn (never below 1). Then the side that plays this brokers the peace: it adds 1 influence in Serbia, and Escalation drops by 1.
- **Points:** 1 for whichever side plays it. That is low for its Ops on purpose: nobody should gain much here.
- **History:** In July 1995, during the war in Bosnia, Bosnian Serb forces murdered more than 8,000 Bosniak men and boys at Srebrenica, which the UN had declared a safe area. NATO air strikes began in August. A peace ending the war was agreed at Dayton, Ohio, on 21 November and signed in Paris on 14 December.
- **Theme:** proxy wars, alliances
- **Why it is new:** the owner brought Dayton back. Bosnia is not on the map, so the card acts on Serbia next door, whose president signed the peace.

### e1-neu-010 · South Africa Votes 1994 · neutral · Ops 2 · new

- **Event:** After three centuries of white rule, everyone votes, and the queues stretch for miles.
- **Design:** Everyone wants to be the new government's friend, and it makes up its own mind.
- **Playable:** `ask both "Court the new government?" -> v; draw player -> d; if yes v[lio] { if d >= 3 { influence lio +3 in south-africa } } else { spend lio 1 }; if yes v[sae] { if d >= 3 { influence sae +3 in south-africa } } else { spend sae 1 }`
- **Card text:** Both sides secretly choose whether to court the new government. Then draw from the playing side's deck. Court: on 3 or more, that side adds 3 influence in South Africa. Hold back: that side gets 1 point to use.
- **The choice (both):** court +2 with a full deck (3 x two in three); hold back +1.5, certain. On the boards, "court" was better on 15 to 36% of leads for LIO and 31 to 54% for SAE, and "hold back" on 43 to 68% and 25 to 54%. "Court" wins when the deck still holds its high numbers, or South Africa decides the region. "Hold back" wins when they are gone, or when one sure point is enough.
- **Points:** even.
- **History:** South Africa held its first election open to all races on 26 to 29 April 1994, and a former political prisoner became president. The new government kept friends in rival camps, and in 1998 it moved its recognition from Taiwan to China.
- **Theme:** populism, alliances
- **Why it is new:** South Africa is a battleground in every era and had no card.

### e1-neu-011 · Embassy Bombings 1998 · neutral · Ops 1 · new

- **Event:** Two truck bombs in East Africa, minutes apart.
- **Design:** A new kind of enemy: both sides are drawn into Afghanistan, tension rises, and nobody pulls ahead.
- **Playable:** `influence lio +1 in afghanistan; influence sae +1 in afghanistan; escalate +1; marker "Embassy Bombings" lasting`
- **Card text:** Each side adds 1 influence in Afghanistan. Escalation rises by 1. Lasting: Embassy Bombings.
- **Points:** even. Its use is a foothold in Asia for both, and the step on Escalation. On turn 1 that goes from 2 to 3 and closes Eastern Europe and Central Asia. Turns 2 and 3 usually start at 4, so it goes to 5, which closes Europe too and lifts both sides' Credibility duty for the turn.
- **History:** On 7 August 1998 al-Qaeda bombed the US embassies in Nairobi and Dar es Salaam, killing 224 people. On 20 August the United States fired cruise missiles at camps in Afghanistan and a factory in Sudan.
- **Theme:** proxy wars
- **Why it is new:** it starts the terror story that September 11 continues. Kenya and Tanzania are not on the map; Afghanistan, where al-Qaeda was based, is.
- **Era 2 reads the tag:** September 11 and Fall of the Taliban.

## Points tally

The same yardstick on both decks. In today's deck the chooser is taken to pick the better answer, since most of its choices
have one; in the new deck the two answers are averaged.

| LIO                     | Today    | New      | SAE                      | Today    | New      |
| ----------------------- | -------- | -------- | ------------------------ | -------- | -------- |
| Maastricht Treaty       | 3.5      | 3.5      | Battle of Mogadishu      | 2.35     | 2        |
| Budapest Memorandum     | 1        | 1.75     | Handover of Hong Kong    | 3.5      | 4.5      |
| NATO Enlargement        | 2        | 3        | Golden Shield            | 3        | 2.5      |
| Desert Storm Coalition  | 4.75     | 3.75     | Second Chechen War       | 3.5      | 3.35     |
| Arrest of Aldrich Ames  | 2        | 2.2      | The Hanssen Leak         | 2.5      | 2.5      |
| Dot-com Boom            | 5.5      | 2.5      | Shanghai Five            | 3.35     | 3.2      |
| Oslo Accords            | 0.85     | 1.1      | Taiwan Strait Crisis     | -1.25    | 3.25     |
| End of the Soviet Union | 2.25     | 4.0      | Hainan Island Incident   | 0        | 1.2      |
| Partnership for Peace   | 0        | out      | Shock Therapy Backlash   | 1.85     | 2.5      |
| Kosovo War              | -        | 3.75     | Korean Nuclear Crisis    | -        | 2.1      |
| Cuba's Special Period   | -        | 2.4      | Primakov's U-turn        | 1.25     | out      |
|                         |          |          | Belgrade Embassy Bombing | 1.85     | out      |
|                         |          |          | Pristina Airport Dash    | 1.5      | out      |
|                         |          |          | Cox Report               | 1.15     | out      |
| **Total**               | **21.9** | **28.0** | **Total**                | **24.6** | **27.1** |
| **Average of a card**   | **2.4**  | **2.8**  | **Average of a card**    | **1.9**  | **2.7**  |

- **Today** SAE's cards give 2.7 points more, and Al Jazeera Launches, a neutral card that only hurts LIO, adds another 1.25.
- **New:** the two sides are within 1 point over the whole era (LIO ahead by 0.9), and no neutral card leans to one side by design.
  Rwandan Genocide leans a little against LIO once Intervention fatigue is lasting.
- This is arithmetic, not play. A balance run has to confirm it, and long runs wait until the rules are locked in.

## Where the cards act

| Region                          | Named countries                                                                    | Cards                                                                                                       |
| ------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Eastern Europe and Central Asia | Ukraine, Kazakhstan, Belarus, Estonia, Georgia, Azerbaijan, Kyrgyzstan, Tajikistan | Budapest Memorandum, NATO Enlargement (Belarus), End of the Soviet Union, Second Chechen War, Shanghai Five |
| Europe                          | Poland, Serbia                                                                     | NATO Enlargement, Kosovo War, Srebrenica and Dayton                                                         |
| East and South Asia             | Taiwan, Japan, South Korea, North Korea, Afghanistan, Pakistan, India              | Taiwan Strait Crisis, Korean Nuclear Crisis, Asian Financial Crisis, Embassy Bombings, Shanghai Five        |
| Middle East and North Africa    | Israel, Lebanon, Saudi Arabia, Iraq                                                | Oslo Accords, Desert Storm Coalition                                                                        |
| Sub-Saharan Africa              | Rwanda, Somalia, South Africa                                                      | Rwandan Genocide, Battle of Mogadishu, South Africa Votes                                                   |
| The Americas                    | Cuba                                                                               | Cuba's Special Period                                                                                       |

## The tutorial

The tutorial's first 16 cards are fixed ([tutorial.md](../tutorial.md)). It has to change in the same release.

**New first hands** (the order matters only for Maastricht, NATO and Mogadishu, which the coach names):

- **LIO:** Maastricht Treaty, NATO Enlargement 1999, Battle of Mogadishu, Desert Storm Coalition, Budapest Memorandum, Hainan
  Island Incident, Oslo Accords, Arrest of Aldrich Ames.
- **SAE:** Handover of Hong Kong, Shanghai Five, Second Chechen War, The Hanssen Leak, Ruble Default, Srebrenica and Dayton,
  First Crew on the ISS, Embassy Bombings.

| Goes from the fixed 16   | Why                                    | Replaced by                                           |
| ------------------------ | -------------------------------------- | ----------------------------------------------------- |
| Primakov's U-turn        | out of the deck                        | Battle of Mogadishu, which moves over from SAE's hand |
| Partnership for Peace    | out of the deck                        | Oslo Accords                                          |
| Belgrade Embassy Bombing | out of the deck                        | Embassy Bombings                                      |
| Cox Report               | out of the deck                        | First Crew on the ISS                                 |
| Golden Shield            | now asks LIO a question, on SAE's turn | Shanghai Five                                         |
| Rwandan Genocide         | now asks LIO a question, on SAE's turn | Srebrenica and Dayton                                 |

Second Chechen War moves from LIO's hand to SAE's, and Hainan Island Incident takes its place.

**What the coach says:**

- **Box 7:** "Battle of Mogadishu is SAE's card. You can use its points, but SAE still gets its event."
- **Box 8:** "Choose Points first, so you spend 3 points now instead of 2." Its "Why?" becomes: event first, 2, plus 1 from
  Maastricht, minus 1, gives 2 points; points first, you spend 3.
- **Box 8's other versions:** the two "Here the order makes no difference" versions go, as that can't happen with an Ops 2
  card. The Rwandan Genocide version becomes one for Srebrenica and Dayton (1 fewer), and First Crew on the ISS (1 extra)
  needs one.
- **Box 5's "Why?"** says that SAE picked Handover of Hong Kong. SAE's hand now holds two Ops 3 cards, so left to chance it
  would lead one of those about one time in five, and Second Chechen War would close Eastern Europe before the lesson on
  intervening. No other eight cards fit SAE's hand, so the tutorial should fix SAE's first lead card as Handover of Hong Kong.
  That is a small change to the tutorial's code, not to a card.
- **Boxes 1 to 4, 6 and 9 and the tips** don't change. The learner can still intervene with at least 2 points on turn 1,
  which is what Credibility asks.
