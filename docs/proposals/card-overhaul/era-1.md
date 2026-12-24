Proposal, not a rule

# Era 1's cards, redrafted: 1991 to 2001

All 29 Era 1 cards of the card overhaul (#1106), for the owner to approve as a whole. Nothing here is built. Once
approved, it moves into [era-1.md](../../design/cards/era-1.md). The owner's answers and the roster are in
[overhaul.md](../../design/cards/overhaul.md).

## The era at a glance

| Side    | Cards | Ops 1 | Ops 2 | Ops 3 | Ops 4 | Ops in all |
| ------- | ----- | ----- | ----- | ----- | ----- | ---------- |
| LIO     | 10    | 1     | 5     | 3     | 1     | 24         |
| SAE     | 10    | 1     | 5     | 3     | 1     | 24         |
| Neutral | 9     | 2     | 6     | 1     | 0     | 17         |
| All     | 29    | 4     | 16    | 7     | 2     | 65         |

- **Kept 14, reworked 9, new 6.** The numbers of the six cards that go out (e1-lio-012, e1-sae-008, e1-sae-009,
  e1-sae-011, e1-sae-013, e1-neu-006) are never used again.
- **On the map:** 16 of the 29 act on named countries, 23 countries in all: 7 LIO, 4 SAE and 5 neutral cards. Every
  region has at least one.
- **Score:** 6 cards can move the score, five of them by 1 and End of the Soviet Union by 2.
- **Once-only:** Maastricht Treaty, Desert Storm Coalition, End of the Soviet Union, Handover of Hong Kong.
- **At most one choice on a card.** 17 cards have one. Only the Kosovo War has a choice and a draw that isn't part of it.
- **Every name ends in its year,** so the deck reads as a history of the ten years.

## How the points are counted

The score is one shared track, so only the gap between the two sides counts. Each sum below is the average gain of one side
over the other, in points to use. The yardstick is a rough one, and play decides:

| What a card gives                                                             | Counted as   |
| ----------------------------------------------------------------------------- | ------------ |
| 1 point to use                                                                | 1            |
| 1 point that only places influence, or comes at the end of the turn           | 0.85         |
| 1 influence in a named battleground / in another named country                | 1 / 0.75     |
| Taking away 2 influence that may not all be there (Serbia, Cuba)              | 1.3          |
| Taking away 1 influence in Japan / in South Korea                             | 0.8 / 0.3    |
| The score moving 1                                                            | 1.5          |
| 1 point fewer each time a side spends this turn (measured on #1106: 1 to 1.6) | 1.25         |
| 1 extra point each time a side spends this turn (measured on #1106: 2 to 3)   | 2            |
| Seeing a hand                                                                 | 0.5          |
| Escalation moving 1, a Lasting tag                                            | 0, but named |

"Named" matters for the choices: Escalation at 3, 4 and 5 closes Eastern Europe and Central Asia, East and South Asia, then
Europe, so moving it can be the reason for an answer.

## Notation

The **Playable** line uses the notation of [deck-plan.md](../../design/cards/deck-plan.md) and the new steps:

| Notation                                   | Means                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------------ |
| `influence lio +2 in poland`               | LIO's influence in Poland goes up by 2, wherever LIO's influence is      |
| `influence sae -1 in ukraine`              | SAE's influence in Ukraine goes down by 1, never below 0                 |
| `score lio +1`                             | The score moves 1 towards LIO                                            |
| `spend sae 4 in countries(...) place only` | SAE gets 4 points that only place influence, and only in those countries |
| `escalate +1`                              | Escalation rises by 1 (the `escalate` step today's cards already use)    |

**No step from the "on demand" list is needed.** One small thing for the builder: LIO's Resilient institutions sets a 1
aside unless that 1 is LIO's best result, and today the engine can only judge that for points. It should learn fixed
influence and score moves too, for South Africa Votes.

## LIO (10)

### e1-lio-001 · Maastricht Treaty 1992 · LIO · Ops 2 · once-only

- **Event:** Twelve states found the European Union and promise a single currency.
- **Design:** The tempo card: 1 point now, and every later spend this turn is stronger. Play it early in the turn.
- **Playable:** `marker "union founded" lasting; spend lio 1; mod lio +1 (turn); once-only`
- **Card text:** LIO gets 1 point to use. After that, LIO gets 1 extra point each time it spends points this turn. Lasting: Union founded. The card leaves the game after its event.
- **Points:** LIO 3 (1 + 2).
- **History:** Twelve states signed the Treaty on European Union at Maastricht on 7 February 1992. It took effect on 1 November 1993, creating the European Union and the path to a single currency.
- **Theme:** alliances
- **Changed:** once-only, as the owner chose. Nothing else: it is the tutorial's first card. Euro Cash and Big Bang Enlargement read its tag.

### e1-lio-002 · Budapest Memorandum 1994 · LIO · Ops 2

- **Event:** Ukraine gives up the world's third-largest nuclear arsenal for a promise.
- **Design:** LIO gains ground in Ukraine and Kazakhstan. SAE keeps its word for a free point and a calmer world, or breaks it and hits Ukraine.
- **Playable:** `influence lio +2 in ukraine; influence lio +1 in kazakhstan; ask sae "Honour the assurances?" -> v; if yes v { spend sae 1; escalate -1 } else { marker "hollow assurance" lasting; influence lio -1 in ukraine }`
- **Card text:** LIO adds 2 influence in Ukraine and 1 in Kazakhstan. Then SAE chooses whether to honour the assurances. Yes: SAE gets 1 point to use, and Escalation drops by 1. No: LIO loses 1 influence in Ukraine. Lasting: Hollow assurance.
- **The choice (SAE):** yes +1, a free point; no +1, the loss in Ukraine. "No" wins when it breaks LIO's hold on Ukraine, which would cost 2 points any other way, or when SAE plans for Crimea. "Yes" wins when Ukraine is settled, or when a calmer world reopens a region SAE wants to act in.
- **Points:** LIO 2 (3 - 1).
- **History:** On 5 December 1994 the United States, the United Kingdom and Russia gave Ukraine, Belarus and Kazakhstan security assurances in return for giving up the Soviet nuclear weapons left on their territory. Russia seized Crimea from Ukraine in 2014.
- **Theme:** alliances, arms
- **Changed:** acts on Ukraine and Kazakhstan. The old "yes" was better by 2 to 2.7 points; the two are now even. Crimea still reads the tag.

### e1-lio-004 · NATO Enlargement 1999 · LIO · Ops 3

- **Event:** Poland, Hungary and the Czech Republic join the alliance.
- **Design:** LIO moves into Poland with points to follow up. SAE answers with a union of its own in Belarus, or takes the partnership on offer.
- **Playable:** `influence lio +2 in poland; spend lio 2; ask sae "Protest the enlargement?" -> v; if yes v { influence sae +2 in belarus } else { spend sae 1 }`
- **Card text:** LIO adds 2 influence in Poland and gets 2 points to use on one action. Then SAE chooses whether to protest. Yes: SAE adds 2 influence in Belarus. No: SAE gets 1 point to use.
- **The choice (SAE):** yes +1.5, fixed in Belarus; no +1, anywhere. "Yes" wins when Belarus is not yet safe. "No" wins when SAE already holds Belarus, or when one point takes a country or pushes LIO back elsewhere.
- **Points:** LIO 2.75 (2 + 2 - 1.25).
- **History:** Poland, Hungary and the Czech Republic joined NATO on 12 March 1999, the first enlargement since the Cold War. NATO had offered its old rivals, Russia included, a Partnership for Peace in 1994. Russia and Belarus signed a treaty on a Union State on 8 December 1999.
- **Theme:** alliances
- **Changed:** acts on Poland and Belarus. The old protest was better by 1.3 to 1.8 points. It takes in the Partnership for Peace.

### e1-lio-006 · Desert Storm Coalition 1991 · LIO · Ops 3 · once-only

- **Event:** A coalition of more than thirty nations frees Kuwait in six weeks.
- **Design:** The one moment with a single superpower: a foothold in the Gulf, and SAE is slowed for the turn if LIO plays it.
- **Playable:** `influence lio +2 in saudi-arabia; influence lio +1 in iraq; escalate +1; if played lio { mod sae -1 min 1 (turn) }; once-only`
- **Card text:** LIO adds 2 influence in Saudi Arabia and 1 in Iraq. Escalation rises by 1. When LIO plays this: SAE gets 1 point fewer each time it spends points this turn (never below 1). The card leaves the game after its event.
- **Points:** LIO 3.75 (1.5 + 1 + 1.25), or 2.5 when SAE plays it.
- **History:** The air campaign began on 17 January 1991 and a ceasefire followed on 28 February. A coalition of more than thirty nations, acting under a UN mandate, drove Iraqi forces out of Kuwait. US forces stayed in Saudi Arabia until 2003.
- **Theme:** alliances, proxy wars
- **Changed:** Ops 4 to 3, as the owner chose. Acts on Saudi Arabia and Iraq instead of giving 3 points anywhere.

### e1-lio-010 · Arrest of Aldrich Ames 1994 · LIO · Ops 2

- **Event:** The FBI arrests the CIA's own counter-intelligence officer after nine years of betrayal.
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
- **Card text:** After each later card SAE plays this turn, LIO gets 1 point to use.
- **Points:** LIO about 1.7: 2 as a lead card or as LIO's first play, 1 as its second. SAE can bury it as the turn's last play.
- **History:** Netscape's shares more than doubled on their first day of trading, 9 August 1995, often taken as the start of the dot-com boom. The Nasdaq index peaked in March 2000 and had lost more than three quarters of its value by late 2002.
- **Theme:** technology, information
- **Changed:** only SAE's plays pay, and the extra point at once goes. The card was worth far more than its Ops.

### e1-lio-013 · Oslo Accords 1993 · LIO · Ops 1

- **Event:** A handshake on the White House lawn promises peace in the Middle East.
- **Design:** A small gain in Israel. SAE can win ground by backing the groups that reject the peace, and is blamed for it.
- **Playable:** `influence lio +1 in israel; ask sae "Back the spoilers?" -> v; if yes v { influence sae +1 in lebanon; influence sae +1 in syria; score lio +1 } else { escalate -1 }`
- **Card text:** LIO adds 1 influence in Israel. Then SAE chooses whether to back the spoilers. Yes: SAE adds 1 influence in Lebanon and 1 in Syria, and the score moves 1 towards LIO. No: Escalation drops by 1.
- **The choice (SAE):** yes 0 (1.5 on the map, less 1.5 of score); no 0. "Yes" wins when Lebanon, which 1 influence can take, puts SAE on the board in the Middle East. "No" wins when SAE is there already, or is close to losing on the score track.
- **Points:** LIO 1.
- **History:** Israel and the Palestine Liberation Organization signed the Declaration of Principles at the White House on 13 September 1993, a framework for Palestinian self-government. Several of the Palestinian groups that rejected it were based in Damascus. In November 1995 an Israeli extremist murdered Israel's prime minister.
- **Theme:** proxy wars, alliances
- **Changed:** acts on Israel, Lebanon and Syria. "Yes" leaned better by about 1 point; the two are now even.

### e1-lio-014 · End of the Soviet Union 1991 · LIO · Ops 4 · once-only

- **Event:** The red flag comes down over the Kremlin on Christmas night, and fifteen states take its place.
- **Design:** The biggest event of the era: a jump on the score and a foothold in three new states. SAE rebuilds in the east, or saves its strength for elsewhere.
- **Playable:** `if played lio { score lio +2 } else { score lio +1 }; influence lio +1 in estonia; influence lio +1 in ukraine; influence lio +1 in georgia; ask sae "Rebuild next door?" -> v; if yes v { influence sae +1 in belarus; influence sae +2 in kazakhstan } else { spend sae 2 }; once-only`
- **Card text:** The score moves 2 towards LIO (1 when SAE plays this). LIO adds 1 influence each in Estonia, Ukraine and Georgia. SAE chooses whether to rebuild. Yes: SAE adds 1 in Belarus and 2 in Kazakhstan. No: SAE gets 2 points to use on one action. The card leaves the game after its event.
- **The choice (SAE):** yes +2.75, but fixed; no +2, wherever SAE likes. "Yes" wins while Kazakhstan is still open. "No" wins when SAE holds it already, or needs both points in one place, to retake Georgia or to intervene for Credibility.
- **Points:** LIO 3.4 (3 + 2.75 - 2.4), or 1.9 when SAE plays it.
- **History:** On 8 December 1991 the leaders of Russia, Ukraine and Belarus agreed to dissolve the Soviet Union and found the Commonwealth of Independent States. The Soviet president resigned on 25 December, and the Union ended the next day. Estonia, Latvia and Lithuania had already won recognition in September.
- **Theme:** alliances
- **Changed:** Ops 3 to 4 and once-only, as the owner chose. Acts on the new states. "Yes" was better by about 1 point.

### e1-lio-015 · Kosovo War 1999 · LIO · Ops 3 · new

- **Event:** Seventy-eight days of bombing, a hit on the wrong embassy, and a race for an airport.
- **Design:** LIO takes Serbia by force. A bad draw is the embassy. SAE's paratroopers can grab a foothold, or SAE lets it go.
- **Playable:** `marker "Kosovo War" lasting; influence sae -2 in serbia; influence lio +3 in serbia; draw lio -> d; if d <= 2 { score sae +1 }; ask sae "Race for the airport?" -> v; if yes v { influence sae +1 in serbia } else { spend sae 1 }`
- **Card text:** Lasting: Kosovo War. SAE loses 2 influence in Serbia, and LIO adds 3. Draw from LIO's deck (the World deck when SAE plays this). 2 or less: the score moves 1 towards SAE. SAE chooses whether to race for the airport. Yes: SAE adds 1 in Serbia. No: SAE gets 1 point to use.
- **The choice (SAE):** yes +1 on average; no +1. The foothold is worth 2 points if SAE means to fight for Serbia, since placing in a country LIO holds costs double, and nothing if it doesn't. The free point is worth 1 anywhere.
- **Points:** LIO 2.9 (1.3 + 3 - 0.4 - 1).
- **History:** NATO bombed Yugoslavia from 24 March to 10 June 1999, without the UN Security Council's authorisation, to stop the expulsion of Kosovo's Albanians. On 7 May its aircraft hit the Chinese embassy in Belgrade, killing three Chinese journalists. On 12 June about 200 Russian troops occupied Pristina airport ahead of NATO's forces.
- **Theme:** proxy wars, alliances
- **Why it is new:** the owner brought it back. It takes in Primakov's U-turn, the embassy bombing and the airport dash.
- **Era 2 reads the tag:** Kosovo Declares Independence and Munich Speech 2007.

### e1-lio-016 · Cuba's Special Period 1993 · LIO · Ops 2 · new

- **Event:** Moscow's oil stops coming. Havana goes dark, and Cubans ride bicycles to work.
- **Design:** SAE pays to keep its old ally afloat, or watches its position in Cuba shrink.
- **Playable:** `influence lio +1 in cuba; ask sae "Keep Havana afloat?" -> v; if yes v { mod sae -1 min 1 (turn) } else { influence sae -2 in cuba }`
- **Card text:** LIO adds 1 influence in Cuba. Then SAE chooses whether to keep Havana afloat. Yes: SAE gets 1 point fewer each time it spends points this turn (never below 1). No: SAE loses 2 influence in Cuba.
- **The choice (SAE):** yes -1.25; no -1.3 on average, and that runs from 0 to -2. "Yes" wins when Cuba is SAE's one hold in the Americas, or when only cheap plays are left. "No" wins when SAE has little there, or a big play is still to come.
- **Points:** LIO 2.3 (1 + 1.3).
- **History:** Soviet aid and cheap oil ended with the Soviet Union in 1991. Cuba called the hardship that followed the Special Period, and its economy shrank by about a third between 1990 and 1993. In the summer of 1994 more than 30,000 Cubans left on rafts for the United States.
- **Theme:** energy, sanctions
- **Why it is new:** Cuba is a battleground in Era 1 and had no card.

## SAE (10)

### e1-sae-001 · Battle of Mogadishu 1993 · SAE · Ops 2

- **Event:** Eighteen US soldiers die in one battle, and the appetite for intervention dies with them.
- **Design:** The plainest "slow the rival down" card, so it teaches when to let a rival's event happen.
- **Playable:** `marker "intervention fatigue" lasting; mod lio -1 min 1 (turn); escalate -1`
- **Card text:** LIO gets 1 point fewer each time it spends points this turn (never below 1). Escalation drops by 1. Lasting: Intervention fatigue.
- **Points:** SAE 1.25, and about 2 as a lead card.
- **History:** On 3 and 4 October 1993 a US raid in Mogadishu, Somalia, turned into a day-long battle in which 18 US soldiers and several hundred Somalis were killed. US forces left Somalia by the end of March 1994.
- **Theme:** proxy wars
- **Changed:** takes over the main effect, and the tutorial lesson, of Primakov's U-turn; the drop in Escalation is new. Rwandan Genocide still reads its tag.

### e1-sae-002 · Handover of Hong Kong 1997 · SAE · Ops 4 · once-only

- **Event:** The Union flag comes down over a territory promised fifty years of autonomy.
- **Design:** SAE's biggest event: prestige on the score, and points to use with it.
- **Playable:** `marker "one country, two systems" lasting; score sae +1; if played lio { spend sae 2 } else { spend sae 3 }; once-only`
- **Card text:** The score moves 1 towards SAE. SAE gets 3 points to use on one action (2 when LIO plays this). Lasting: One country, two systems. The card leaves the game after its event.
- **Points:** SAE 4.5 (1.5 + 3), or 3.5 when LIO plays it.
- **History:** Britain returned Hong Kong to China on 1 July 1997. Under the 1990 Basic Law the territory was promised a high degree of autonomy for fifty years, to 2047.
- **Theme:** alliances, gray zone
- **Changed:** the score move is new. It was a plain 3 points, the same as Second Chechen War. Hong Kong Security Law still reads its tag.

### e1-sae-003 · Golden Shield 1998 · SAE · Ops 2

- **Event:** China starts building the wall around its internet.
- **Design:** LIO's companies can sell the parts: good money now, a stronger rival by the end of the turn.
- **Playable:** `spend sae 1; ask lio "Sell the equipment?" -> v; if yes v { spend lio 2; on turnEnd { spend sae 3 } } else { spend sae 1 }`
- **Card text:** SAE gets 1 point to use. Then LIO chooses whether to sell the equipment. Yes: LIO gets 2 points to use on one action, and at the end of the turn, SAE gets 3 points for placing influence. No: SAE gets 1 more point to use.
- **The choice (LIO):** yes -0.55 (2 now, less 2.55 later); no -1. "Yes" wins when 2 points now flip a country or settle Credibility. "No" wins on an era's last turn, when SAE's 3 points land just before the regions score and LIO can't answer.
- **Points:** SAE 1.8 (1 + 0.8).
- **History:** China's Ministry of Public Security launched the Golden Shield project in 1998, with some of its equipment bought from Western companies. Its best-known part is the Great Firewall, which filters foreign websites.
- **Theme:** cyber, information
- **Changed:** was Dot-com Boom with the sides swapped. Now it is a trade between now and later.

### e1-sae-004 · Second Chechen War 1999 · SAE · Ops 3

- **Event:** A new prime minister wins a war, and the war wins him the Kremlin.
- **Design:** A harder Kremlin leans on its southern neighbours.
- **Playable:** `if played lio { influence sae +1 in georgia } else { influence sae +2 in georgia }; influence sae +1 in azerbaijan; spend sae 1; escalate +1; marker "Second Chechen War" lasting`
- **Card text:** SAE adds 2 influence in Georgia (1 when LIO plays this) and 1 in Azerbaijan. SAE gets 1 point to use. Then Escalation rises by 1. Lasting: Second Chechen War.
- **Points:** SAE 3.75 (2 + 0.75 + 1), or 2.75 when LIO plays it.
- **History:** Russian ground forces entered Chechnya on 1 October 1999 under a prime minister appointed that August. He became acting president on 31 December and won the election of 26 March 2000. Russia accused Georgia of sheltering Chechen fighters in the Pankisi Gorge.
- **Theme:** proxy wars, populism
- **Changed:** acts on Georgia and Azerbaijan instead of giving 3 points anywhere, and tells the change in the Kremlin.
- **Era 2 reads the tag:** Russia-Georgia War 2008 and Litvinenko Poisoning.

### e1-sae-005 · The Hanssen Leak 2001 · SAE · Ops 2

- **Event:** An FBI agent sells secrets for two decades before he is caught.
- **Design:** A strong haul with a small chance that the mole is caught early.
- **Playable:** `spend sae 2; show lio; draw sae -> d; if d <= 2 { spend lio 1 }`
- **Card text:** SAE gets 2 points to use on one action and sees LIO's hand. Then draw from SAE's deck (the World deck when LIO plays this). 2 or less: LIO gets 1 point to use.
- **Points:** SAE 2.2 (2 + 0.5 - 0.3).
- **History:** FBI agent Robert Hanssen was arrested on 18 February 2001, after spying for the Soviet Union and Russia on and off since 1979. He was sentenced to life imprisonment.
- **Theme:** gray zone, intelligence
- **Changed:** nothing but the year in its name.

### e1-sae-006 · Shanghai Five 1996 · SAE · Ops 3

- **Event:** Russia and China turn a border talk into a bloc.
- **Design:** SAE builds up its Central Asian neighbours, and chooses how to spread the points.
- **Playable:** `spend sae 4 in countries(kazakhstan, kyrgyzstan, tajikistan) place only`
- **Card text:** SAE gets 4 points for placing influence in Kazakhstan, Kyrgyzstan and Tajikistan only.
- **Points:** SAE 3.2: 4 points, each worth about 0.8 because the place is fixed.
- **History:** China, Russia, Kazakhstan, Kyrgyzstan and Tajikistan met in Shanghai on 26 April 1996. With Uzbekistan they founded the Shanghai Cooperation Organisation there on 15 June 2001.
- **Theme:** alliances
- **Changed:** acts on its own three members instead of giving points anywhere.

### e1-sae-007 · Taiwan Strait Crisis 1996 · SAE · Ops 3

- **Event:** Missiles splash down near Taiwan before its first direct presidential election.
- **Design:** LIO guards Taiwan and leaves the rest of the map open, or gives ground there.
- **Playable:** `escalate +1; ask lio "Send the carriers?" -> v; if yes v { spend sae 3 } else { influence lio -2 in taiwan; influence sae +2 in taiwan }`
- **Card text:** Escalation rises by 1. Then LIO chooses whether to send the carriers. Yes: SAE gets 3 points to use on one action. No: LIO loses 2 influence in Taiwan, and SAE adds 2 there.
- **The choice (LIO):** yes -3, wherever SAE likes; no -4 when LIO has 2 or more there, as at the start of the game, and -2 when it has none. "Yes" wins when Taiwan is worth keeping. "No" wins when LIO is thin there, or when 3 points would flip more elsewhere.
- **Points:** SAE 3.
- **History:** China fired missiles into the waters near Taiwan and held exercises between July 1995 and March 1996, ahead of Taiwan's first direct presidential election on 23 March 1996. The United States sent two aircraft-carrier groups to the area.
- **Theme:** gray zone, alliances
- **Changed:** acts on Taiwan. "Yes" was better by about 3 points, the worst choice in the deck. Now it depends on how much LIO has in Taiwan.

### e1-sae-010 · Hainan Island Incident 2001 · SAE · Ops 1

- **Event:** A US spy plane and a Chinese fighter collide; 24 crew are held for eleven days.
- **Design:** An apology costs face at once. Refusing leaves SAE more time with the plane, and it pays later.
- **Playable:** `ask lio "Say sorry?" -> v; if yes v { score sae +1 } else { on turnEnd { spend sae 2 } }`
- **Card text:** LIO chooses whether to say sorry. Yes: the score moves 1 towards SAE. No: at the end of the turn, SAE gets 2 points for placing influence.
- **The choice (LIO):** yes -1.5; no -1.7 (2 x 0.85). "Yes" wins on an era's last turn, when SAE's 2 points would land just before the regions score. "No" wins when the score is tight, or when LIO can answer them next turn.
- **Points:** SAE 1.6.
- **History:** On 1 April 2001 a US Navy reconnaissance plane collided with a Chinese fighter near Hainan Island. The Chinese pilot died, and the 24 US crew were held for eleven days, until China accepted a carefully worded US letter. China sent the plane back in pieces in July.
- **Theme:** gray zone
- **Changed:** both answers are new. The old card gave SAE about nothing once LIO answered well.

### e1-sae-012 · Shock Therapy Backlash 1993 · SAE · Ops 2

- **Event:** Prices are freed, savings vanish, and tanks shell the parliament.
- **Design:** LIO can bet on Russia's reformers, and both sides can see how good the odds are.
- **Playable:** `ask lio "Fund the reformers?" -> v; if yes v { draw lio -> d; if d >= 4 { spend sae 1 } else { spend sae 3 } } else { spend sae 2 }`
- **Card text:** LIO chooses whether to fund the reformers. No: SAE gets 2 points to use on one action. Yes: draw from LIO's deck. 4 or more: SAE gets 1 point to use. Otherwise: SAE gets 3 points to use on one action.
- **The choice (LIO):** yes -2 with a full deck (-1.8 when LIO plays the card, as it draws a first 1 again); no -2. "Yes" wins when LIO's low numbers are already out of its deck. "No" wins when its high ones are.
- **Points:** SAE 2.
- **History:** Russia freed most prices on 2 January 1992, and inflation wiped out savings. The struggle between president and parliament ended on 4 October 1993, when tanks shelled the parliament building.
- **Theme:** finance, populism
- **Changed:** both answers used to come to the same. Now it is a bet that the state of LIO's deck decides.

### e1-sae-014 · Korean Nuclear Crisis 1994 · SAE · Ops 2 · new

- **Event:** North Korea starts unloading its reactor, and Washington draws up plans to strike.
- **Design:** LIO buys a deal that props up the North, or stands firm and shakes its own allies.
- **Playable:** `influence sae +1 in north-korea; ask lio "Make a deal?" -> v; if yes v { influence sae +1 in north-korea; escalate -1 } else { influence lio -1 in japan; influence lio -1 in south-korea; escalate +1; marker "Korean Crisis" lasting }`
- **Card text:** SAE adds 1 influence in North Korea. Then LIO chooses whether to make a deal. Yes: SAE adds 1 more there, and Escalation drops by 1. No: LIO loses 1 influence in Japan and 1 in South Korea, Escalation rises by 1. Lasting: Korean Crisis.
- **The choice (LIO):** yes -1; no -1.1, which runs from 0 to -2, and a worse test in Era 2. "Yes" wins when LIO leans on Japan or South Korea, or wants a calmer world. "No" wins when it has nothing to lose there, or when one more would give SAE North Korea.
- **Points:** SAE 2 (1 + 1).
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
- **Card text:** Both sides secretly choose whether to send help. Help: that side adds 1 influence in Rwanda, then gets 1 point fewer each time it spends points this turn (never below 1). If Intervention fatigue is lasting, LIO gets 2 points fewer each time instead.
- **The choice (both):** help from -1 early in the turn to +1 at its end (1 influence, less 0 to 2 points; more for LIO with Intervention fatigue); stay out 0. "Help" wins late in the turn, or when Rwanda, which 1 influence can take, decides Africa. "Stay out" wins early, or when the region is settled.
- **Points:** even.
- **History:** Between April and July 1994 an estimated 500,000 to 800,000 people, mostly Tutsi, were murdered in Rwanda, urged on by the radio station RTLM. In April the UN cut its force there from about 2,500 troops to 270.
- **Theme:** information, proxy wars
- **Changed:** acts on Rwanda, and is now about who sends help. Nothing in it rewards the killing.

### e1-neu-002 · Asian Financial Crisis 1997 · neutral · Ops 3

- **Event:** The Thai baht falls, and the "miracle" economies follow.
- **Design:** Buy a strong place in South Korea, or use the money elsewhere, without knowing what the rival does.
- **Playable:** `ask both "Bail out South Korea?" -> v; if yes v[lio] { influence lio +3 in south-korea } else { spend lio 2 }; if yes v[sae] { influence sae +3 in south-korea } else { spend sae 2 }`
- **Card text:** Both sides secretly choose whether to bail out South Korea. Bail out: that side adds 3 influence there. Refuse: that side gets 2 points to use on one action.
- **The choice (both):** bail out +2.25 (3 x 0.75); refuse +2. Alone, 3 takes South Korea; if both pay, nobody has it. "Bail out" wins to take the country or to stop the rival taking it. "Refuse" wins when South Korea is settled, or when 2 points decide something elsewhere.
- **Points:** even.
- **History:** Thailand floated the baht on 2 July 1997, and the crisis spread to Indonesia, South Korea and beyond. In December South Korea agreed a rescue led by the International Monetary Fund worth about 58 billion dollars, the largest until then.
- **Theme:** finance
- **Changed:** acts on South Korea and drops the draw. "Yes" was better for both sides; the text is a third of its old length.

### e1-neu-003 · Ruble Default 1998 · neutral · Ops 2

- **Event:** Russia defaults on its own debt, and a Wall Street fund nearly takes the system down.
- **Design:** Investors run to safety, which helps LIO. SAE can wipe its debts for a bigger play, and send LIO more of the money.
- **Playable:** `spend lio 1; ask sae "Default?" -> v; if yes v { spend sae 2; spend lio 1 } else { spend sae 1 }`
- **Card text:** LIO gets 1 point to use. Then SAE chooses whether to default. Yes: SAE gets 2 points to use on one action, then LIO gets 1 more point to use. No: SAE gets 1 point to use.
- **The choice (SAE):** yes +1 (2, less LIO's 1); no +1. "Yes" wins when 2 points together flip a country or settle Credibility. "No" wins when LIO's extra point would hurt.
- **Points:** even (LIO 1, SAE 1).
- **History:** On 17 August 1998 Russia devalued the ruble and defaulted on its domestic debt. The shock led to a 3.6 billion dollar rescue of the hedge fund Long-Term Capital Management that September.
- **Theme:** finance
- **Changed:** the draw goes out. "Default" was better by about 1 point; the two are now even.

### e1-neu-004 · Test Ban Treaty 1996 · neutral · Ops 2

- **Event:** The world agrees to stop testing nuclear weapons, if everyone signs.
- **Design:** The credit for signing, or a free hand. If both sign, the world calms down instead.
- **Playable:** `ask both "Ratify?" -> v; if yes v[lio] { if yes v[sae] { escalate -1 } else { score lio +1; spend sae 2 place only } } else { spend lio 2 place only; if yes v[sae] { score sae +1 } else { spend sae 2 place only } }`
- **Card text:** Both sides secretly choose whether to ratify. Refuse: that side gets 2 points for placing influence. Only one ratifies: the score moves 1 towards it. Both ratify: Escalation drops by 1 instead.
- **The choice (both):** ratify +1.5 of score; refuse +1.7 (2 x 0.85). The gap is the same whatever the rival does. "Ratify" wins when 2 points have nowhere good to go, when a side is a step from the end of the track, or to keep the last regions open. "Refuse" wins when 2 points flip a country.
- **Points:** even.
- **History:** The Comprehensive Nuclear-Test-Ban Treaty opened for signature on 24 September 1996. India and Pakistan tested in 1998, the US Senate rejected ratification on 13 October 1999, and the treaty has never entered into force.
- **Theme:** arms
- **Changed:** refusing used to be better whatever the rival did. Now it is score against points.

### e1-neu-007 · First Crew on the ISS 2000 · neutral · Ops 1

- **Event:** An American and two Russians move into a station built by both.
- **Design:** Cooperation lifts everyone, and whoever has the bigger plays left gains most.
- **Playable:** `mod both +1 (turn)`
- **Card text:** Each side gets 1 extra point each time it spends points this turn.
- **Points:** even as a lead card. Later in the turn it helps whoever has more plays left.
- **History:** The station's first crew, one American and two Russians, arrived in November 2000. People have lived there without a break ever since.
- **Theme:** space
- **Changed:** nothing but the year in its name.

### e1-neu-008 · Kyoto Protocol 1997 · neutral · Ops 2

- **Event:** Rich countries promise to cut emissions; the biggest one never ratifies.
- **Design:** Pay now and gain more later, or take the smaller gain at once.
- **Playable:** `ask both "Commit to the targets?" -> v; if yes v[lio] { on turnEnd { spend lio 3 } } else { spend lio 2 }; if yes v[sae] { on turnEnd { spend sae 3 } } else { spend sae 2 }`
- **Card text:** Both sides secretly choose whether to commit to the targets. Commit: at the end of the turn, that side gets 3 points for placing influence. Refuse: that side gets 2 points to use on one action now.
- **The choice (both):** commit +2.55 at the end of the turn; refuse +2 now, for anything. "Commit" wins on an era's last turn, just before the regions score. "Refuse" wins when a country must be taken back now, or when the points are needed for interventions.
- **Points:** even.
- **History:** The Kyoto Protocol was adopted on 11 December 1997 and entered into force on 16 February 2005. The United States signed it in 1998 but never ratified it.
- **Theme:** climate
- **Changed:** the old answers hardly mattered (0.3 to 0.8 points). Now it is less now against more later.

### e1-neu-009 · Srebrenica and Dayton 1995 · neutral · Ops 2 · new

- **Event:** The world waits too long. Then a peace is signed.
- **Design:** The cost of waiting falls on both sides. What there is to gain comes from making the peace.
- **Playable:** `mod both -1 min 1 (turn); if played lio { influence lio +2 in serbia } else { influence sae +2 in serbia }; escalate -1`
- **Card text:** Each side gets 1 point fewer each time it spends points this turn (never below 1). Then the side that plays this brokers the peace: it adds 2 influence in Serbia, and Escalation drops by 1.
- **Points:** 2 for whichever side plays it.
- **History:** In July 1995 Bosnian Serb forces murdered more than 8,000 Bosniak men and boys at Srebrenica, which the UN had declared a safe area. NATO air strikes followed. A peace was agreed at Dayton, Ohio, on 21 November and signed in Paris on 14 December.
- **Theme:** proxy wars, alliances
- **Why it is new:** the owner brought Dayton back. Bosnia is not on the map, so the card acts on Serbia next door, whose president signed the peace.

### e1-neu-010 · South Africa Votes 1994 · neutral · Ops 2 · new

- **Event:** After three centuries of white rule, everyone votes, and the queues stretch for miles.
- **Design:** Everyone wants to be the new government's friend, and it makes up its own mind.
- **Playable:** `ask both "Court the new government?" -> v; draw player -> d; if yes v[lio] { if d >= 4 { influence lio +3 in south-africa } } else { spend lio 1 }; if yes v[sae] { if d >= 4 { influence sae +3 in south-africa } } else { spend sae 1 }`
- **Card text:** Both sides secretly choose whether to court the new government. Then draw from the playing side's deck. Court: on 4 or more, that side adds 3 influence in South Africa. Hold back: that side gets 1 point to use.
- **The choice (both):** court +1.5 with a full deck (3 x one in two); hold back +1, certain. "Court" wins when the deck still holds its high numbers, or South Africa decides the region. "Hold back" wins when they are gone, or one sure point is enough.
- **Points:** even.
- **History:** South Africa held its first election open to all races on 26 to 29 April 1994, and a former political prisoner became president. The new government traded with every side, and in 1998 it moved its recognition from Taiwan to China.
- **Theme:** populism, alliances
- **Why it is new:** South Africa is a battleground in every era and had no card.

### e1-neu-011 · Embassy Bombings 1998 · neutral · Ops 1 · new

- **Event:** Two truck bombs in East Africa, minutes apart.
- **Design:** A new kind of enemy: both sides are drawn into Afghanistan, tension rises, and nobody pulls ahead.
- **Playable:** `influence lio +1 in afghanistan; influence sae +1 in afghanistan; escalate +1; marker "Embassy Bombings" lasting`
- **Card text:** Each side adds 1 influence in Afghanistan. Escalation rises by 1. Lasting: Embassy Bombings.
- **Points:** even. Its use is a foothold in Asia for both, and the step on Escalation: from 2 to 3 it closes Eastern Europe and Central Asia for the turn.
- **History:** On 7 August 1998 al-Qaeda bombed the US embassies in Nairobi and Dar es Salaam, killing 224 people. On 20 August the United States fired cruise missiles at camps in Afghanistan and a factory in Sudan.
- **Theme:** proxy wars
- **Why it is new:** it starts the terror story that September 11 continues. Kenya and Tanzania are not on the map; Afghanistan, where the bombers were based, is.
- **Era 2 reads the tag:** September 11 and Fall of the Taliban.

## Points tally

The same yardstick on both decks. In today's deck the chooser is taken to pick the better answer, since most of its choices
have one; in the new deck the two answers are averaged.

| LIO                     | Today    | New      | SAE                      | Today    | New      |
| ----------------------- | -------- | -------- | ------------------------ | -------- | -------- |
| Maastricht Treaty       | 3        | 3        | Battle of Mogadishu      | 1.85     | 1.25     |
| Budapest Memorandum     | 1        | 2        | Handover of Hong Kong    | 3        | 4.5      |
| NATO Enlargement        | 1.5      | 2.75     | Golden Shield            | 2.4      | 1.8      |
| Desert Storm Coalition  | 4.25     | 3.75     | Second Chechen War       | 3        | 3.75     |
| Arrest of Aldrich Ames  | 1.5      | 2.2      | The Hanssen Leak         | 2.2      | 2.2      |
| Dot-com Boom            | 3.5      | 1.7      | Shanghai Five            | 2.85     | 3.2      |
| Oslo Accords            | 0.85     | 1        | Taiwan Strait Crisis     | -0.75    | 3        |
| End of the Soviet Union | 2.25     | 3.4      | Hainan Island Incident   | 0        | 1.6      |
| Partnership for Peace   | 0        | out      | Shock Therapy Backlash   | 1.85     | 2        |
| Kosovo War              | -        | 2.9      | Korean Nuclear Crisis    | -        | 2        |
| Cuba's Special Period   | -        | 2.3      | Primakov's U-turn        | 1.25     | out      |
|                         |          |          | Belgrade Embassy Bombing | 1.7      | out      |
|                         |          |          | Pristina Airport Dash    | 1        | out      |
|                         |          |          | Cox Report               | 1        | out      |
| **Total**               | **17.9** | **25.0** | **Total**                | **21.4** | **25.3** |
| **Average of a card**   | **2.0**  | **2.5**  | **Average of a card**    | **1.6**  | **2.5**  |

- **Today** SAE's cards give 3.5 points more, and Al Jazeera Launches, a neutral card that only hurts LIO, adds another 1.25.
- **New:** the two sides' cards are within half a point over the whole era, and no neutral card leans to one side by design. Rwandan Genocide
  leans a little against LIO once Intervention fatigue is lasting.
- This is arithmetic, not play. A balance run has to confirm it, and long runs wait until the rules are locked in.

## Where the cards act

| Region                          | Named countries                                                                    | Cards                                                                                                       |
| ------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Eastern Europe and Central Asia | Ukraine, Kazakhstan, Belarus, Estonia, Georgia, Azerbaijan, Kyrgyzstan, Tajikistan | Budapest Memorandum, NATO Enlargement (Belarus), End of the Soviet Union, Second Chechen War, Shanghai Five |
| Europe                          | Poland, Serbia                                                                     | NATO Enlargement, Kosovo War, Srebrenica and Dayton                                                         |
| East and South Asia             | Taiwan, Japan, South Korea, North Korea, Afghanistan                               | Taiwan Strait Crisis, Korean Nuclear Crisis, Asian Financial Crisis, Embassy Bombings                       |
| Middle East and North Africa    | Israel, Lebanon, Syria, Saudi Arabia, Iraq                                         | Oslo Accords, Desert Storm Coalition                                                                        |
| Sub-Saharan Africa              | Rwanda, South Africa                                                               | Rwandan Genocide, South Africa Votes                                                                        |
| The Americas                    | Cuba                                                                               | Cuba's Special Period                                                                                       |

## The tutorial

The tutorial's first 16 cards are fixed ([tutorial.md](../../design/tutorial.md)). It has to change in the same release.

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
