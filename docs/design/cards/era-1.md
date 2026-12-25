# Era 1 cards: 1991 to 2001 (the Cold War's end to 9/11)

Part of the [deck plan](deck-plan.md). Notation, rules-text templates and the wish-list codes (W1-W8) are
defined there. Every card: LIO 11, SAE 13, neutral 9 (the plan had 13, 13 and 8; the owner removed the rest as not well known or significant enough, and their numbers stay unused; the owner then added End of the Soviet Union, Owner question 52). Era string in JSON: `"era-1"`. Era 1 is the
starting deck: the turn 1 refill deals both hands from it, so it must hold at least 2 x the hand size (16 cards).

The card overhaul (owner, 24 Dec 2026) is changing this era's cards, and this file describes them as they play today.
The approved cards not built yet are in [overhaul-era-1.md](overhaul-era-1.md); each moves into this file when it is built.
The built ones have the overhaul's fuller entries and a year in their names. Pristina Airport Dash (e1-sae-011) went out
when the Kosovo War came in, and Al Jazeera Launches (e1-neu-006) with batch 3; their numbers stay unused.

## LIO (11)

### e1-lio-001 · Maastricht Treaty 1992 · LIO · Ops 2 · once-only

- **Event:** Twelve states found the European Union and promise a single currency.
- **Design:** The tempo card: 1 point now, and every later spend this turn is stronger. Play it early in the turn.
- **Playable:** `marker "union founded" lasting; spend lio 1; mod lio +1 (turn); once-only`
- **Card text:** LIO gets 1 point to use. After that, LIO gets 1 extra point each time it spends points this turn. Lasting: Union founded. The card leaves the game after its event.
- **Points:** LIO 3.5 as a lead card (1.5 + 2), less later in the turn.
- **History:** Twelve states signed the Treaty on European Union at Maastricht on 7 February 1992. It took effect on 1 November 1993, creating the European Union and the path to a single currency.
- **Theme:** alliances · **Notion:** update `3fceb012942f811086dde641d138fee3`
- **Changed:** once-only, as the owner chose. Nothing else: it is the tutorial's first card. Euro Cash and Big Bang Enlargement read its tag.

### e1-lio-002 · Budapest Memorandum 1994 · LIO · Ops 2

- **Event:** Ukraine gives up the Soviet nuclear weapons on its soil, the world's third-largest stock, for a promise.
- **Design:** LIO gains ground in Ukraine and Kazakhstan. SAE keeps its word for a free point and a calmer world, or breaks it and hits Ukraine.
- **Playable:** `influence lio +2 in ukraine; influence lio +1 in kazakhstan; ask sae "Honour the assurances?" -> v; if yes v { spend sae 1; escalate -1 } else { marker "hollow assurance" lasting; influence lio -1 in ukraine }`
- **Card text:** LIO adds 2 influence in Ukraine and 1 in Kazakhstan. Then SAE chooses whether to honour the assurances. Yes: SAE gets 1 point to use, and Escalation drops by 1. No: LIO loses 1 influence in Ukraine, and Lasting: Hollow assurance.
- **The choice (SAE):** yes +1.5, a free point; no +1, the loss in Ukraine, and an easier Crimea in Era 3. "No" wins when it breaks LIO's hold on Ukraine, as it does when both sides started with nothing there. "Yes" wins when Ukraine is settled, or when a calmer world reopens a region SAE wants to act in.
- **Points:** LIO 1.75 (3 - 1.25).
- **History:** On 5 December 1994 the United States, the United Kingdom and Russia gave Ukraine, Belarus and Kazakhstan security assurances in return for giving up the Soviet nuclear weapons left on their territory. Russia seized Crimea from Ukraine in 2014.
- **Theme:** alliances, arms · **Notion:** update `3fceb012942f817a8e02cd42a2327bba`
- **Changed:** acts on Ukraine and Kazakhstan. The old "yes" was better by 2 to 2.7 points; the two are now close. Crimea still reads the tag.

### e1-lio-004 · NATO Enlargement 1999 · LIO · Ops 3

- **Event:** Poland, Hungary and the Czech Republic join the alliance.
- **Design:** LIO moves into Poland with points to follow up. SAE answers with a union of its own in Belarus, or takes the partnership on offer.
- **Playable:** `influence lio +2 in poland; spend lio 2; ask sae "Protest the enlargement?" -> v; if yes v { influence sae +2 in belarus } else { spend sae 1 }`
- **Card text:** LIO adds 2 influence in Poland and gets 2 points to use on one action. Then SAE chooses whether to protest. Yes: SAE adds 2 influence in Belarus. No: SAE gets 1 point to use.
- **The choice (SAE):** yes +1.5, fixed in Belarus; no +1.5, anywhere. "Yes" is an investment: 2 falls short of taking Belarus, which has stability 3, unless SAE has some there. "No" is worth more now, when one point takes a country or pushes LIO back.
- **Points:** LIO 3 (2 + 2.5 - 1.5).
- **History:** Poland, Hungary and the Czech Republic joined NATO on 12 March 1999, the first enlargement since the Cold War. NATO had offered its old rivals, Russia included, a Partnership for Peace in 1994. Russia opposed the enlargement. Later that year, on 8 December 1999, it signed a treaty on a Union State with Belarus, building on earlier agreements.
- **Theme:** alliances · **Notion:** update `3fceb012942f81528f67f03656d2a2e8` (was "Visegrád NATO Enlargement"; Slovakia joined only in 2004)
- **Changed:** acts on Poland and Belarus. The old protest was better by 1.3 to 1.8 points. It takes in the Partnership for Peace.

### e1-lio-006 · Desert Storm Coalition 1991 · LIO · Ops 3 · once-only

- **Event:** A coalition of more than thirty nations frees Kuwait in six weeks.
- **Design:** The one moment with a single superpower: a foothold in the Gulf, and SAE is slowed for the turn if LIO plays it.
- **Playable:** `influence lio +2 in saudi-arabia; influence lio +1 in iraq; escalate +1; if played lio { mod sae -1 min 1 (turn) }; once-only`
- **Card text:** LIO adds 2 influence in Saudi Arabia and 1 in Iraq. Escalation rises by 1. When LIO plays this: SAE gets 1 point fewer each time it spends points this turn (never below 1). The card leaves the game after its event.
- **Points:** LIO 3.75 (1.5 + 1 + 1.25), or 2.5 when SAE plays it.
- **History:** The air campaign began on 17 January 1991 and a ceasefire followed on 28 February. A coalition of more than thirty nations, acting under a UN mandate, drove Iraqi forces out of Kuwait. US combat forces stayed in Saudi Arabia until 2003.
- **Theme:** alliances, proxy wars · **Notion:** create
- **Changed:** Ops 4 to 3, as the owner chose. Acts on Saudi Arabia and Iraq instead of giving 3 points anywhere.

### e1-lio-010 · Arrest of Aldrich Ames 1994 · LIO · Ops 2

- **Event:** The FBI arrests one of the CIA's own counter-intelligence officers after nine years of betrayal.
- **Design:** The spy card with no gamble: LIO reads SAE's hand now, and builds on what it learnt at the end of the turn.
- **Playable:** `show sae; on turnEnd { spend lio 2 }`
- **Card text:** LIO sees SAE's hand. At the end of the turn, LIO gets 2 points for placing influence.
- **Points:** LIO 2.2 (0.5 + 1.7).
- **History:** Aldrich Ames, a CIA counter-intelligence officer, was arrested on 21 February 1994 after nine years of spying for the Soviet Union and Russia. His betrayal exposed many Western agents, and at least ten were executed.
- **Theme:** gray zone, intelligence · **Notion:** update `3fceb012942f8116b044c7a78f26fddf` (side changed from SAE to LIO: the arrest is LIO's win; see Owner questions)
- **Changed:** the draw goes out, and the points come at the end of the turn. Before, it was nearly The Hanssen Leak with the sides swapped.

### e1-lio-011 · Dot-com Boom 1995 · LIO · Ops 2

- **Event:** A browser company's share price doubles on day one and the web goes mainstream.
- **Design:** Every move SAE makes feeds the boom, so it pays early in the turn. Late in the turn it is a bust.
- **Playable:** `on cardPlayed by sae (turn) { spend lio 1 }`
- **Card text:** After each of SAE's later plays this turn (lead cards don't count), LIO gets 1 point to use.
- **Points:** LIO about 2.5: 3 as a lead card or as LIO's first play, 1.5 as its second. SAE can bury it as the turn's last play.
- **History:** Netscape's shares more than doubled on their first day of trading, 9 August 1995, often taken as the start of the dot-com boom. The Nasdaq index peaked in March 2000 and had lost more than three quarters of its value by late 2002.
- **Theme:** technology, information · **Notion:** create
- **Changed:** only SAE's plays pay, and the extra point at once goes. The card was worth far more than its Ops.

### e1-lio-012 · Partnership for Peace · LIO · Ops 1 · Split (SAE)

- **Event:** NATO offers the old enemies a partnership, not membership.
- **Design:** LIO 1; SAE may join (SAE 1, a "partner" tag) or stay out (SAE -1 Ops this turn as it isolates itself).
- **Playable:** `spend lio 1; ask sae "Join the partnership?" -> v; if yes v { spend sae 1 } else { mod sae -1 min 1 (turn) }`
- **History:** NATO launched the Partnership for Peace at its Brussels summit on 10-11 January 1994, open to former Warsaw Pact states and Soviet republics; Russia signed the framework document on 22 June 1994.
- **Theme:** alliances · **Notion:** create

### e1-lio-013 · Oslo Accords 1993 · LIO · Ops 1

- **Event:** A handshake on the White House lawn promises peace in the Middle East.
- **Design:** A small gain in Israel. SAE can win ground by backing the groups that reject the peace, and is blamed for it.
- **Playable:** `influence lio +1 in israel; ask sae "Back the spoilers?" -> v; if yes v { influence sae +1 in lebanon; score lio +1 } else { escalate -1 }`
- **Card text:** LIO adds 1 influence in Israel. Then SAE chooses whether to back the spoilers. Yes: SAE adds 1 influence in Lebanon, and the score moves 1 towards LIO. No: Escalation drops by 1.
- **The choice (SAE):** yes -0.25 (0.75 in Lebanon, less 1 of score); no 0. "Yes" wins when 1 influence takes Lebanon and puts SAE on the board in the Middle East, which is worth more than a step when the region scores. "No" wins when Lebanon is settled, the score is tight, or a calmer world reopens a region.
- **Points:** LIO 1.1 (1 + 0.1).
- **History:** Israel and the Palestine Liberation Organization signed the Declaration of Principles at the White House on 13 September 1993, a framework for Palestinian self-government. Hezbollah in Lebanon and other groups opposed it. In November 1995 an Israeli extremist opposed to the deal murdered the prime minister who had agreed to it.
- **Theme:** proxy wars, alliances · **Notion:** create
- **Changed:** acts on Israel and Lebanon. "Yes" leaned better by about 1 point; the two are now close.

### e1-lio-014 · End of the Soviet Union 1991 · LIO · Ops 4 · once-only

- **Event:** The red flag comes down over the Kremlin on Christmas night, and fifteen states take its place.
- **Design:** The biggest event of the era: a jump on the score and a foothold in three new states. SAE rebuilds in the east, or saves its strength for elsewhere.
- **Playable:** `if played lio { score lio +2 } else { score lio +1 }; influence lio +2 in ukraine; influence lio +1 in estonia; influence lio +1 in georgia; ask sae "Rebuild next door?" -> v; if yes v { influence sae +2 in kazakhstan } else { spend sae 1 }; once-only`
- **Card text:** The score moves 2 towards LIO (1 when SAE plays this). LIO adds 2 influence in Ukraine, and 1 each in Estonia and Georgia. SAE chooses whether to rebuild. Yes: SAE adds 2 in Kazakhstan. No: SAE gets 1 point to use. The card leaves the game after its event.
- **The choice (SAE):** yes +2, all in Kazakhstan; no +1.5, wherever SAE likes, and more when it can push LIO back out of Georgia. "Yes" wins when 2 more takes Kazakhstan. "No" wins when SAE holds it already, or on turn 1, when Georgia is open to interventions.
- **Points:** LIO 4 (2 + 3.75 - 1.75), or 3 when SAE plays it.
- **History:** On 8 December 1991 the leaders of Russia, Ukraine and Belarus agreed to dissolve the Soviet Union and found the Commonwealth of Independent States. The Soviet president resigned on 25 December, and the Union ended the next day. Estonia, Latvia and Lithuania had already won recognition in September.
- **Theme:** alliances · **Notion:** create
- **Changed:** Ops 3 to 4 and once-only, as the owner chose. Acts on the new states. "Yes" was better by about 1 point.

### e1-lio-015 · Kosovo War 1999 · LIO · Ops 3 · new

- **Event:** Seventy-eight days of bombing, a deadly hit on China's embassy, and a race for an airport.
- **Design:** LIO takes Serbia by force. SAE's paratroopers can grab a foothold, or SAE lets it go.
- **Playable:** `marker "Kosovo War" lasting; influence sae -2 in serbia; influence lio +3 in serbia; spend lio 1; ask sae "Race for the airport?" -> v; if yes v { influence sae +2 in serbia } else { spend sae 1 }`
- **Card text:** SAE loses 2 influence in Serbia (or all it has), and LIO adds 3 there and gets 1 point to use. Then SAE chooses whether to race for the airport. Yes: SAE adds 2 influence in Serbia. No: SAE gets 1 point to use. Either way, Lasting: Kosovo War.
- **The choice (SAE):** yes +2; no +1.5. On the boards, "yes" was better on 56 to 58% of leads and "no" on 29 to 32%. "Yes" wins when the 2 break LIO's hold on Serbia, as they did on 52 of 72 openings. "No" wins when LIO holds it anyway, or when a free point does more elsewhere.
- **Points:** LIO 3.75 (1 + 3 + 1.5 - 1.75).
- **History:** NATO bombed Yugoslavia, by then only Serbia and Montenegro, from 24 March to 10 June 1999, without the UN Security Council's authorisation. NATO said it was acting to stop attacks on Kosovo's Albanians, hundreds of thousands of whom were driven out during the campaign. On 7 May its aircraft hit the Chinese embassy in Belgrade, killing three Chinese journalists. On 12 June about 200 Russian troops occupied Pristina airport ahead of NATO's forces.
- **Theme:** proxy wars, alliances · **Notion:** create
- **Why it is new:** the owner brought it back. It takes in Primakov's U-turn and the airport dash, and tells the embassy bombing in its history.
- **Era 2 reads the tag:** Munich Speech 2007.

### e1-lio-016 · Cuba's Special Period 1993 · LIO · Ops 2 · new

- **Event:** Moscow's cheap oil dries up. Havana goes dark, and Cubans ride bicycles to work.
- **Design:** SAE pays to keep its old ally afloat, or watches its position in Cuba shrink.
- **Playable:** `influence lio +1 in cuba; ask sae "Keep Havana afloat?" -> v; if yes v { mod sae -1 min 1 (turn) } else { influence sae -1 in cuba; influence lio +1 in cuba }`
- **Card text:** LIO adds 1 influence in Cuba. Then SAE chooses whether to keep Havana afloat. Yes: SAE gets 1 point fewer each time it spends points this turn (never below 1). No: SAE loses 1 influence in Cuba, and LIO adds 1 more.
- **The choice (SAE):** yes -1.25; no -1 when SAE has nothing in Cuba, as in half the games, and -2 when it has. "Yes" wins when Cuba is SAE's one hold in the Americas, or when only cheap plays are left. "No" wins when SAE has little there, or a big play is still to come.
- **Points:** LIO 2.4 (1 + 1.4).
- **History:** Soviet aid and cheap oil ended with the Soviet Union in 1991. Cuba called the hardship that followed the Special Period, and its economy shrank by about a third between 1990 and 1993. In the summer of 1994 more than 30,000 Cubans left on rafts for the United States.
- **Theme:** energy, sanctions · **Notion:** create
- **Why it is new:** Cuba is a battleground in Era 1 and had no card.

## SAE (13)

### e1-sae-001 · Battle of Mogadishu · SAE · Ops 2 · Hold

- **Event:** Eighteen US soldiers die in one night and the appetite for intervention dies with them.
- **Design:** SAE 1 now and 1 at turn end; an "intervention fatigue" tag that the Rwanda card would read (W3).
- **Playable:** `marker "intervention fatigue" lasting; spend sae 1; on turnEnd { spend sae 1 }`
- **History:** On 3-4 October 1993 a US raid in Mogadishu, Somalia turned into a day-long battle in which 18 US soldiers were killed; US forces withdrew from Somalia by March 1994.
- **Theme:** proxy wars · **Notion:** update `3fceb012942f812a8826d4661acad5d6` (was "Black Hawk Down", a film title)

### e1-sae-002 · Handover of Hong Kong 1997 · SAE · Ops 4 · once-only

- **Event:** The Union flag comes down over a territory promised fifty years of autonomy.
- **Design:** SAE's biggest event: prestige on the score, and points to use with it.
- **Playable:** `marker "one country, two systems" lasting; score sae +1; if played lio { spend sae 2 } else { spend sae 3 }; once-only`
- **Card text:** The score moves 1 towards SAE. SAE gets 3 points to use on one action (2 when LIO plays this). Lasting: One country, two systems. The card leaves the game after its event.
- **Points:** SAE 4.5 (1 + 3.5), or 3.5 when LIO plays it.
- **History:** Britain returned Hong Kong to China on 1 July 1997. Under the 1990 Basic Law the territory was promised a high degree of autonomy for fifty years, to 2047.
- **Theme:** alliances, gray zone · **Notion:** update `3fceb012942f8143974df5a9772fb204`
- **Changed:** the score move is new. It was a plain 3 points, the same as Second Chechen War. Hong Kong Security Law still reads its tag.

### e1-sae-003 · Golden Shield · SAE · Ops 2 · Tempo

- **Event:** China starts building the wall around its internet.
- **Design:** SAE 1 now and 1 after every later card LIO plays this turn (W2): control compounds.
- **Playable:** `spend sae 1; on cardPlayed by lio (turn) { spend sae 1 }`
- **History:** China's Ministry of Public Security launched the Golden Shield project in 1998; the filtering and surveillance system, widely known as the Great Firewall, was operational by 2003.
- **Theme:** cyber, information · **Notion:** update `3fceb012942f81e2827be465891b3789`

### e1-sae-004 · Second Chechen War 1999 · SAE · Ops 3

- **Event:** A new prime minister goes to war, and the war helps win him the Kremlin.
- **Design:** A harder Kremlin leans on its southern neighbours, and has points left for the rest of the old Union.
- **Playable:** `influence sae +1 in georgia; influence sae +1 in azerbaijan; if played lio { spend sae 1 in regions(eastern-europe-central-asia) } else { spend sae 2 in regions(eastern-europe-central-asia) }; escalate +1; marker "Second Chechen War" lasting`
- **Card text:** SAE adds 1 influence each in Georgia and Azerbaijan. Then SAE gets 2 points to use on one action in Eastern Europe and Central Asia (1 when LIO plays this). Escalation rises by 1. Lasting: Second Chechen War.
- **Points:** SAE 3.35 (1 + 0.75 + 1.6), or 2.55 when LIO plays it. That region is usually closed to interventions after turn 1, so the points mostly place influence.
- **History:** Russian ground forces entered Chechnya, a breakaway region of Russia, on 1 October 1999, after fighters from there raided neighbouring Dagestan and bombings hit Russian apartment blocks. The prime minister, appointed that August, became acting president on 31 December and won the election of 26 March 2000. Russia accused Georgia of sheltering Chechen fighters in the Pankisi Gorge.
- **Theme:** proxy wars, populism · **Notion:** update `3fceb012942f81f6b6c9c3534e43b1a2`
- **Changed:** acts on Georgia and Azerbaijan instead of giving 3 points anywhere, and tells the change in the Kremlin.
- **Era 2 reads the tag:** Russia-Georgia War 2008 and Litvinenko Poisoning.

### e1-sae-005 · The Hanssen Leak 2001 · SAE · Ops 2

- **Event:** An FBI agent sells secrets for two decades before he is caught.
- **Design:** A strong haul with a small chance that the mole is caught early.
- **Playable:** `spend sae 2; show lio; draw sae -> d; if d <= 2 { spend lio 1 }`
- **Card text:** SAE gets 2 points to use on one action and sees LIO's hand. Then draw from SAE's deck (the World deck when LIO plays this). 2 or less: LIO gets 1 point to use.
- **Points:** SAE 2.5 (2.5 + 0.5 - 0.5).
- **History:** FBI agent Robert Hanssen was arrested on 18 February 2001, after spying for the Soviet Union and Russia on and off since 1979. He was sentenced to life imprisonment.
- **Theme:** gray zone, intelligence · **Notion:** update `3fceb012942f81fd8aafecba4f2e3341`
- **Changed:** nothing but the year in its name.

### e1-sae-006 · Shanghai Five 1996 · SAE · Ops 3

- **Event:** Russia and China turn border talks into a regional club.
- **Design:** SAE builds up its Asian neighbours, the club's first members and two that joined later, and chooses how to spread the points.
- **Playable:** `spend sae 4 in countries(kazakhstan, kyrgyzstan, tajikistan, pakistan, india) place only`
- **Card text:** SAE gets 4 points for placing influence in Kazakhstan, Kyrgyzstan, Tajikistan, Pakistan or India.
- **Points:** SAE 3.2 (4 x 0.8).
- **History:** China, Russia, Kazakhstan, Kyrgyzstan and Tajikistan met in Shanghai on 26 April 1996 to build military trust along their borders. With Uzbekistan they founded the Shanghai Cooperation Organisation there on 15 June 2001. India and Pakistan joined it in June 2017.
- **Theme:** alliances · **Notion:** create
- **Changed:** acts on the club's members, first and later, instead of giving points anywhere.

### e1-sae-007 · Taiwan Strait Crisis 1996 · SAE · Ops 3

- **Event:** Missiles splash down near Taiwan before its first direct presidential election.
- **Design:** LIO guards Taiwan and leaves the rest of the map open, or gives ground there.
- **Playable:** `escalate +1; ask lio "Send the carriers?" -> v; if yes v { spend sae 2 } else { influence lio -1 in taiwan; influence sae +3 in taiwan }`
- **Card text:** Escalation rises by 1. Then LIO chooses whether to send the carriers. Yes: SAE gets 2 points to use on one action. No: LIO loses 1 influence in Taiwan, and SAE adds 3 there.
- **The choice (LIO):** yes -2.5, wherever SAE likes; no -4, all in Taiwan. On the boards, "yes" was better on 14 to 51% of leads and "no" on 31 to 74%, as influence in one named country often changes nothing. "Yes" wins when "no" would give SAE Taiwan. "No" wins when LIO's hold is safe, or when 2 free points would hurt more elsewhere.
- **Points:** SAE 3.25.
- **History:** China fired missiles into the waters near Taiwan and held exercises between July 1995 and March 1996, ahead of Taiwan's first direct presidential election on 23 March 1996. The United States sent two aircraft-carrier groups to the area.
- **Theme:** gray zone, alliances · **Notion:** create
- **Changed:** acts on Taiwan. In today's deck "yes" was better by about 3 points, the worst choice in the deck. The version approved first (3 points, or 2 in Taiwan) made "no" right on 97% of leads.

### e1-sae-008 · Primakov's U-turn · SAE · Ops 1 · Opener

- **Event:** Russia's prime minister turns his plane around over the Atlantic as the bombs fall on Belgrade.
- **Design:** LIO -1 Ops this turn: the partnership of the 1990s is over.
- **Playable:** `mod lio -1 min 1 (turn)`
- **History:** On 24 March 1999 Russian prime minister Yevgeny Primakov, flying to Washington, ordered his plane to turn back over the Atlantic when told that NATO's bombing of Yugoslavia was about to begin.
- **Theme:** alliances · **Notion:** create

### e1-sae-009 · Belgrade Embassy Bombing · SAE · Ops 2 · Gamble

- **Event:** NATO bombs hit the Chinese embassy and Chinese cities erupt.
- **Design:** Usually a propaganda windfall (SAE 3); sometimes the apology lands and the anger fades (LIO 1).
- **Playable:** `draw sae -> d; if d >= 3 { spend sae 3 } else { spend lio 1 }`
- **History:** On 7 May 1999 NATO aircraft bombed the Chinese embassy in Belgrade, killing three Chinese journalists; the United States called it a targeting error and paid compensation, and large anti-US protests followed in China.
- **Theme:** information, alliances · **Notion:** create

### e1-sae-010 · Hainan Island Incident 2001 · SAE · Ops 1

- **Event:** A US spy plane and a Chinese fighter collide; 24 crew are held for eleven days.
- **Design:** An apology costs face at once. Refusing leaves SAE more time with the plane, and it pays later.
- **Playable:** `ask lio "Say sorry?" -> v; if yes v { score sae +1 } else { on turnEnd { spend sae 2 in regions(east-south-asia) place only } }`
- **Card text:** LIO chooses whether to say sorry. Yes: the score moves 1 towards SAE. No: at the end of the turn, SAE gets 2 points for placing influence in East and South Asia.
- **The choice (LIO):** yes -1; no -1.4 (2 x 0.7). "Yes" wins while Asia is open, above all on an era's last turn. "No" wins when Asia is settled, or when the score is tight.
- **Points:** SAE 1.2.
- **History:** On 1 April 2001 a US Navy reconnaissance plane collided with a Chinese fighter near Hainan Island. The Chinese pilot died, and the 24 US crew were held for eleven days, until China accepted a carefully worded US letter. China let the plane leave only in pieces, in July.
- **Theme:** gray zone · **Notion:** create
- **Changed:** both answers are new. The old card gave SAE about nothing once LIO answered well.

### e1-sae-012 · Shock Therapy Backlash 1993 · SAE · Ops 2

- **Event:** Prices are freed, savings vanish, and tanks shell the parliament.
- **Design:** LIO can bet on Russia's reformers, and both sides can see how good the odds are.
- **Playable:** `ask lio "Fund the reformers?" -> v; if yes v { draw lio -> d; if d >= 4 { spend sae 1 } else { spend sae 3 } } else { spend sae 2 }`
- **Card text:** LIO chooses whether to fund the reformers. No: SAE gets 2 points to use on one action. Yes: draw from LIO's deck. 4 or more: SAE gets 1 point to use. Otherwise: SAE gets 3 points to use on one action.
- **The choice (LIO):** yes -2.5 with a full deck (a little less when LIO plays the card, as it draws a first 1 again); no -2.5. "Yes" wins when LIO's low numbers are already out of its deck. "No" wins when its high ones are.
- **Points:** SAE 2.5.
- **History:** Russia freed most prices on 2 January 1992, and inflation wiped out savings. The struggle between president and parliament ended on 4 October 1993, when tanks shelled the parliament building.
- **Theme:** finance, populism · **Notion:** create
- **Changed:** both answers used to come to the same. Now it is a bet that the state of LIO's deck decides.

### e1-sae-013 · Cox Report · SAE · Ops 2 · Gamble

- **Event:** Congress says China stole designs for every deployed US warhead.
- **Design:** The designs are copied (SAE 2) or the ring is exposed and security tightens (LIO 1).
- **Playable:** `draw sae -> d; if d >= 3 { spend sae 2 } else { spend lio 1 }`
- **History:** The US congressional Cox Report, released on 25 May 1999, alleged that China had obtained design information on US nuclear warheads through espionage over two decades.
- **Theme:** gray-zone, arms · **Notion:** create

### e1-sae-014 · Korean Nuclear Crisis 1994 · SAE · Ops 2 · new

- **Event:** North Korea starts unloading fuel that could give it bomb material, and Washington draws up plans to strike.
- **Design:** LIO buys a deal that props up the North, or stands firm and worries its own allies.
- **Playable:** `influence sae +1 in north-korea; ask lio "Make a deal?" -> v; if yes v { influence sae +1 in north-korea; escalate -1 } else { influence lio -1 in japan; influence sae +1 in south-korea; escalate +1; marker "Korean Crisis" lasting }`
- **Card text:** SAE adds 1 influence in North Korea. Then LIO chooses whether to make a deal. Yes: SAE adds 1 more there, and Escalation drops by 1. No: LIO loses 1 influence in Japan, SAE adds 1 in South Korea, Escalation rises by 1, and Lasting: Korean Crisis.
- **The choice (LIO):** yes -1; no -0.75 when LIO has nothing in Japan, as in half the games, and -1.75 when it has, and a worse test in Era 2. "Yes" wins when LIO leans on Japan, or wants a calmer world. "No" wins when it has nothing to lose there, or when one more would give SAE North Korea. At Escalation 5, "no" is a crisis for whichever side played the card.
- **Points:** SAE 2.1 (1 + 1.1).
- **History:** In 1994 North Korea removed fuel from its Yongbyon reactor, and the United States prepared plans for a strike. Under the Agreed Framework of 21 October 1994 the North froze its reactors in return for fuel oil and two new ones. The deal collapsed in 2002, and North Korea tested a bomb in 2006.
- **Theme:** arms · **Notion:** create
- **Why it is new:** North Korea is a battleground in Era 1 and had no card.
- **Era 2 reads the tag:** North Korean Nuclear Test.

## Neutral (9)

Neutral cards may draw a Contingency card (allowed since #126; see Owner question 1). One of these now draws one,
from the deck of the side that played the card (owner, 21 Oct, R9 option B): South Africa Votes. The other eight do not
draw.

### e1-neu-001 · Rwandan Genocide · neutral · Ops 2 · Swing (both)

- **Event:** Radio calls for murder for a hundred days and the world looks away.
- **Design:** Both sides -1 Ops this turn: nobody comes out of this with credit. Reads the "intervention fatigue" tag (W3): if it is recorded, LIO -2 Ops and SAE -1 Ops this turn instead, so the fatigue lands on the side that stayed out (owner, 21 Oct).
- **Playable:** `if has "intervention fatigue" { mod lio -2 min 1 (turn); mod sae -1 min 1 (turn) } else { mod both -1 min 1 (turn) }`
- **History:** Between April and July 1994 an estimated 500,000 to 800,000 people, mostly Tutsi, were killed in Rwanda; the radio station RTLM, broadcasting from July 1993, incited the killings.
- **Theme:** information, proxy wars · **Notion:** update `3fceb012942f814cbb1af8b0cbd59a9e` (RTLM row folded in)

### e1-neu-002 · Asian Financial Crisis 1997 · neutral · Ops 3

- **Event:** The Thai baht falls, and the "miracle" economies follow.
- **Design:** Buy a strong place in South Korea, or use the money elsewhere, without knowing what the rival does.
- **Playable:** `ask both "Bail out South Korea?" -> v; if yes v[lio] { influence lio +3 in south-korea } else { spend lio 1 }; if yes v[sae] { influence sae +3 in south-korea } else { spend sae 1 }`
- **Card text:** Both sides secretly choose whether to bail out South Korea. Bail out: that side adds 3 influence there. Refuse: that side gets 1 point to use.
- **The choice (both):** bail out +2.25 (3 x 0.75); refuse +1.5. Alone, 3 takes South Korea; if both pay, nobody has it. On the boards, "bail out" was better on 6 to 42% of leads for LIO and 24 to 60% for SAE, and "refuse" on 28 to 72% and 24 to 36%; for SAE it often hung on what LIO did. "Bail out" wins to take the country, or to stop the rival taking it. "Refuse" wins when South Korea is settled, or when 1 point decides something elsewhere.
- **Points:** even.
- **History:** Thailand floated the baht on 2 July 1997, and the crisis spread to Indonesia, South Korea and beyond. In December South Korea agreed a rescue led by the International Monetary Fund worth about 58 billion dollars, the largest until then.
- **Theme:** finance · **Notion:** update `3fceb012942f81b481a1cfad9e3915ae`
- **Changed:** acts on South Korea and drops the draw. In today's deck "yes" was better for both sides; the text is a third of its old length. The version approved first gave 2 points for "refuse", which was then right on 83 to 97% of leads.

### e1-neu-003 · Ruble Default 1998 · neutral · Ops 2

- **Event:** Russia defaults on its own debt, and the shock nearly sinks a giant American hedge fund.
- **Design:** Investors run to safety, which helps LIO. SAE can wipe its debts for a bigger play, and send LIO more of the money.
- **Playable:** `spend lio 1; ask sae "Default?" -> v; if yes v { spend sae 2; spend lio 1 place only } else { spend sae 1 }`
- **Card text:** LIO gets 1 point to use. Then SAE chooses whether to default. Yes: SAE gets 2 points to use on one action, then LIO gets 1 more point for placing influence. No: SAE gets 1 point to use.
- **The choice (SAE):** yes +1.65 (2.5, less LIO's 0.85); no +1.5. "Yes" wins when 2 points together flip a country or settle Credibility. "No" wins when 1 more influence would take a country for LIO.
- **Points:** about even (LIO 1.5, SAE 1.6).
- **History:** On 17 August 1998 Russia devalued the ruble and defaulted on its domestic debt. The shock led to a 3.6 billion dollar rescue of the hedge fund Long-Term Capital Management that September.
- **Theme:** finance · **Notion:** update `3fceb012942f81788030deb4c013ea60`
- **Changed:** the draw goes out. "Default" was better by about 1 point; the two are now close.

### e1-neu-004 · Test Ban Treaty 1996 · neutral · Ops 2

- **Event:** Most of the world agrees to stop nuclear test explosions, but the treaty needs 44 named states to ratify it.
- **Design:** The credit for signing, or a free hand. If both sign, the world calms down instead.
- **Playable:** `ask both "Ratify?" -> v; if yes v[lio] { if yes v[sae] { escalate -1 } else { score lio +1; spend sae 1 place only } } else { spend lio 1 place only; if yes v[sae] { score sae +1 } else { spend sae 1 place only } }`
- **Card text:** Both sides secretly choose whether to ratify. Refuse: that side gets 1 point for placing influence. Only one ratifies: the score moves 1 towards it. Both ratify: Escalation drops by 1 instead.
- **The choice (both):** ratify +1 of score; refuse +0.85. The gap is the same whatever the rival does. "Refuse" wins when 1 influence takes a country. "Ratify" wins when it doesn't, when a side is a step from the end of the track, or to reopen a region.
- **Points:** even.
- **History:** The Comprehensive Nuclear-Test-Ban Treaty opened for signature on 24 September 1996. India and Pakistan tested in 1998, the US Senate rejected ratification on 13 October 1999, and the treaty has never entered into force.
- **Theme:** arms · **Notion:** update `3fceb012942f8133a5eacd533718fe5e`
- **Changed:** refusing used to be better whatever the rival did. Now it is score against points.

### e1-neu-007 · First Crew on the ISS 2000 · neutral · Ops 1

- **Event:** An American and two Russians move into a new space station their countries are building with others.
- **Design:** Cooperation lifts everyone, and whoever has the bigger plays left gains most.
- **Playable:** `mod both +1 (turn)`
- **Card text:** Each side gets 1 extra point each time it spends points this turn.
- **Points:** even as a lead card. Later in the turn it helps whoever has more plays left.
- **History:** The station's first crew, one American and two Russians, arrived in November 2000. People have lived there without a break ever since.
- **Theme:** space · **Notion:** update `3fceb012942f81d0b641cea4155c452d`
- **Changed:** nothing but the year in its name.

### e1-neu-008 · Kyoto Protocol 1997 · neutral · Ops 2

- **Event:** Rich countries promise to cut emissions; the biggest one never ratifies.
- **Design:** Wait, and shape the map last, or take the same points at once and use them for anything.
- **Playable:** `ask both "Commit to the targets?" -> v; if yes v[lio] { on turnEnd { spend lio 3 } } else { spend lio 3 }; if yes v[sae] { on turnEnd { spend sae 3 } } else { spend sae 3 }`
- **Card text:** Both sides secretly choose whether to commit to the targets. Commit: at the end of the turn, that side gets 3 points for placing influence. Refuse: that side gets 3 points to use on one action now.
- **The choice (both):** commit +2.55 at the end of the turn; refuse +3.5 now, for anything. On the boards, "commit" was still better on 39 to 65% of leads and "refuse" on 10 to 24%, as the last influence of a turn can't be answered. "Commit" wins on an era's last turn, just before the regions score. "Refuse" wins when a country must be taken back now, or when the points are needed for Credibility, which the board test didn't count.
- **Points:** even.
- **History:** The Kyoto Protocol was adopted on 11 December 1997 and entered into force on 16 February 2005. The United States signed it in 1998 but never ratified it.
- **Theme:** climate · **Notion:** create
- **Changed:** the old answers hardly mattered (0.3 to 0.8 points). Now it is points late, for placing only, or points now, for anything. The version approved first gave 2 for "refuse", and "commit" was right on 72 to 93% of leads.

### e1-neu-009 · Srebrenica and Dayton 1995 · neutral · Ops 2 · new

- **Event:** The world waits too long to stop a war in Bosnia. Then a peace is signed.
- **Design:** The cost of waiting falls on both sides. What there is to gain comes from making the peace.
- **Playable:** `mod both -1 min 1 (turn); if played lio { influence lio +1 in serbia } else { influence sae +1 in serbia }; escalate -1`
- **Card text:** Each side gets 1 point fewer each time it spends points this turn (never below 1). Then the side that plays this brokers the peace: it adds 1 influence in Serbia, and Escalation drops by 1.
- **Points:** 1 for whichever side plays it. That is low for its Ops on purpose: nobody should gain much here.
- **History:** In July 1995, during the war in Bosnia, Bosnian Serb forces murdered more than 8,000 Bosniak men and boys at Srebrenica, which the UN had declared a safe area. NATO air strikes began in August. A peace ending the war was agreed at Dayton, Ohio, on 21 November and signed in Paris on 14 December.
- **Theme:** proxy wars, alliances · **Notion:** create
- **Why it is new:** the owner brought Dayton back. Bosnia is not on the map, so the card acts on Serbia next door, whose president signed the peace.

### e1-neu-010 · South Africa Votes 1994 · neutral · Ops 2 · new

- **Event:** After three centuries of white rule, everyone votes, and the queues stretch for miles.
- **Design:** Everyone wants to be the new government's friend, and it makes up its own mind.
- **Playable:** `ask both "Court the new government?" -> v; draw player -> d; if yes v[lio] { if d >= 3 { influence lio +3 in south-africa } } else { spend lio 1 }; if yes v[sae] { if d >= 3 { influence sae +3 in south-africa } } else { spend sae 1 }`
- **Card text:** Both sides secretly choose whether to court the new government. Then draw from the playing side's deck. Court: on 3 or more, that side adds 3 influence in South Africa. Hold back: that side gets 1 point to use.
- **The choice (both):** court +2 with a full deck (3 x two in three); hold back +1.5, certain. On the boards, "court" was better on 15 to 36% of leads for LIO and 31 to 54% for SAE, and "hold back" on 43 to 68% and 25 to 54%. "Court" wins when the deck still holds its high numbers, or South Africa decides the region. "Hold back" wins when they are gone, or when one sure point is enough.
- **Points:** even.
- **History:** South Africa held its first election open to all races on 26 to 29 April 1994, and a former political prisoner became president. The new government kept friends in rival camps, and in 1998 it moved its recognition from Taiwan to China.
- **Theme:** populism, alliances · **Notion:** create
- **Why it is new:** South Africa is a battleground in every era and had no card.

### e1-neu-011 · Embassy Bombings 1998 · neutral · Ops 1 · new

- **Event:** Two truck bombs in East Africa, minutes apart.
- **Design:** A new kind of enemy: both sides are drawn into Afghanistan, tension rises, and nobody pulls ahead.
- **Playable:** `influence lio +1 in afghanistan; influence sae +1 in afghanistan; escalate +1; marker "Embassy Bombings" lasting`
- **Card text:** Each side adds 1 influence in Afghanistan. Escalation rises by 1. Lasting: Embassy Bombings.
- **Points:** even. Its use is a foothold in Asia for both, and the step on Escalation. On turn 1 that goes from 2 to 3 and closes Eastern Europe and Central Asia. Turns 2 and 3 usually start at 4, so it goes to 5, which closes Europe too and lifts both sides' Credibility duty for the turn.
- **History:** On 7 August 1998 al-Qaeda bombed the US embassies in Nairobi and Dar es Salaam, killing 224 people. On 20 August the United States fired cruise missiles at camps in Afghanistan and a factory in Sudan.
- **Theme:** proxy wars · **Notion:** create
- **Why it is new:** it starts the terror story that September 11 continues. Kenya and Tanzania are not on the map; Afghanistan, where al-Qaeda was based, is.
- **Era 2 reads the tag:** September 11 and Fall of the Taliban.

## Stage 2 build notes

All 33 cards are built as `packages/content/cards/era-1/<id>.json`, each with a test that plays it in the real engine
and checks every branch. The rules text of each file is written from the JSON and says what it does today.

- **Neutral cards (all 8): the event is built but cannot run in a game yet.** The engine still lets a neutral card
  be played for points only (a TEMPORARY rule in the engine, written before neutral events were designed), and it
  keeps neutral cards out of lead cards. core-loop.md says neutral cards have events. The JSON holds the intended
  effect and its tests run it as if the card were LIO's; in a real game the event stays dormant. See Owner question 26.
  **Since lifted (Owner question 26):** the engine now runs neutral events and lets a neutral card open, and the
  tests play each neutral card as the neutral card it is.
- **Ops swings: "points spent", not "plays for points".** An opsValue modifier changes every point spent while it lasts
  (including points spent by other effects), not only points from playing a card for points. The rules text
  says "each time <side> spends points, it spends N more" (or "fewer"). See Owner question 28.
