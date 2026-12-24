Proposal, not a rule

# Era 2's cards, redrafted: 2001 to 2008

All 30 Era 2 cards of the card overhaul (#1106), for the owner to approve as a whole. Nothing here is built. Once
approved, it moves into [era-2.md](../../design/cards/era-2.md). The owner's answers and the roster are in
[overhaul.md](../../design/cards/overhaul.md). It follows the Era 1 draft (#1265), which is not approved yet.

## The era at a glance

| Side    | Cards | Ops 1 | Ops 2 | Ops 3 | Ops 4 | Ops in all |
| ------- | ----- | ----- | ----- | ----- | ----- | ---------- |
| LIO     | 11    | 2     | 6     | 2     | 1     | 24         |
| SAE     | 11    | 2     | 6     | 2     | 1     | 24         |
| Neutral | 8     | 2     | 5     | 1     | 0     | 15         |
| All     | 30    | 6     | 17    | 5     | 2     | 63         |

- **Kept 19, reworked 6, new 5.** The numbers of the five cards that go out (e2-lio-009, e2-sae-002, e2-sae-010,
  e2-neu-004, e2-neu-008) are never used again.
- **On the map:** 18 of the 30 act on named countries: 6 LIO, 7 SAE and 5 neutral cards. That leans a
  little to SAE, as Era 1 leans to LIO. Every region has at least one.
- **Score:** 7 cards can move the score, six of them by 1 and Invasion of Iraq by 2.
- **Once-only:** Big Bang Enlargement, Olympic Summer 2008 and September 11.
- **At most one choice on a card.** 19 cards have one.
- **Every name ends in its year.**
- **Ops changes:** September 11 goes from 1 to 2 and Munich Speech from 1 to 2. No kept card changes otherwise.

## What an Era 2 board looks like

The choices below were checked against 24 seeded games (Medium against Medium, today's deck) read at the start of turn 4,
when these cards arrive. Four things matter for the cards:

- **Escalation usually starts the era at 4.** Eastern Europe and Central Asia, and East and South Asia, are then closed to
  interventions and realignments. One rise makes it 5: Europe closes too, and nobody owes Credibility that turn. A second
  is a crisis for the side that played the card. So a drop from 4 to 3, which opens Asia again, is worth having.
- **Many countries are still empty:** India, Iran, Poland, Estonia, South Korea, Saudi Arabia, South Africa, Venezuela and
  Brazil in almost every game. "Loses influence" would mean nothing there, so these cards add influence instead.
- **A card that raises Escalation does so before anyone spends its points.** Otherwise the rival could spend them on an
  intervention that takes Escalation to 5, and the card's own rise would then make a crisis for the side that played it.
- **Era 2 lasts two turns.** A gain at the end of the second one lands just before the regions score.

## How the points are counted

The score is one shared track, so only the gap between the two sides counts. Each sum below is the average gain of one side
over the other, in points to use. The yardstick is Era 1's, a rough one, and play decides:

| What a card gives                                                             | Counted as     |
| ----------------------------------------------------------------------------- | -------------- |
| 1 point to use                                                                | 1              |
| 1 point that only places influence, or only works in one region               | 0.85           |
| 1 influence in one of this era's battlegrounds / in another country           | 1 / 0.75       |
| 1 influence taken away, where the side may have none                          | its chance     |
| The score moving 1                                                            | 1.25           |
| 1 point fewer each time a side spends this turn (measured on #1106: 1 to 1.6) | 1.25           |
| 1 extra point each time a side spends this turn (measured on #1106: 2 to 3)   | 2              |
| Seeing a hand                                                                 | 0.5            |
| A Lasting tag from Era 1, there in about half of the games                    | half its worth |
| Escalation moving 1                                                           | 0, but named   |

- **Two corrections to Era 1's yardstick,** from its second critic. A score step is worth nearer 1 point than 1.5, so 1.25
  is used here. One point spent intervening in an open country of stability 1 is worth more than 1, so "1 point to use
  anywhere" is better than it looks when the rival stands in one (Iraq, Lebanon, Libya, Nigeria, Rwanda, Somalia).
- **The two "each time" effects shrink as the turn goes on.** They are worth the most on a lead card and little on the
  turn's last plays. No card here has "1 point fewer" as its main effect.
- **Battlegrounds of Era 2:** Ukraine, Georgia, Kyrgyzstan, Germany, France, Poland, Iraq, Iran, Lebanon, Saudi Arabia,
  Nigeria, Somalia, South Africa, North Korea, India, Pakistan, Afghanistan, Mexico, Venezuela, Brazil.

## Notation

The **Playable** line uses the notation of [deck-plan.md](../../design/cards/deck-plan.md) and the new steps:

| Notation                                   | Means                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------------ |
| `influence lio +2 in estonia`              | LIO's influence in Estonia goes up by 2, wherever LIO's influence is     |
| `influence sae -1 in lebanon`              | SAE's influence in Lebanon goes down by 1, never below 0                 |
| `score sae +1`                             | The score moves 1 towards SAE                                            |
| `spend lio 3 in countries(...) place only` | LIO gets 3 points that only place influence, and only in those countries |
| `in regions(americas)`                     | Only in the countries of those regions                                   |
| `once per country`                         | At most 1 influence in each country                                      |
| `escalate -1`                              | Escalation drops by 1                                                    |

**No step from the "on demand" list is needed.** The Anti-Satellite Test could move the tech race marker, but it is a good
card without it (see that card), so the step can wait for Era 3, whose AI and chip cards need it more.

## LIO (11)

### e2-lio-002 · Article 5 Invoked 2001 · LIO · Ops 1

- **Event:** For the first time ever, NATO declares an attack on one member an attack on all.
- **Design:** The allies rally. SAE can offer its help too, which gives both sides something and calms the world.
- **Playable:** `ask sae "Offer to help?" -> v; if yes v { escalate -1; spend sae 1 place only; spend lio 2 } else { spend lio 1 }`
- **Card text:** SAE chooses whether to offer its help. Yes: Escalation drops by 1, SAE gets 1 point for placing influence, then LIO gets 2 points to use on one action. No: LIO gets 1 point to use.
- **The choice (SAE):** yes -1.15 (0.85, less LIO's 2); no -1. "Yes" wins when one placed influence gives SAE a country, or when the drop opens Asia for an intervention SAE needs. "No" wins when LIO's 2 points together would settle its Credibility or flip a country.
- **Points:** LIO 1.1.
- **History:** NATO invoked Article 5 of its founding treaty on 12 September 2001 and confirmed it on 2 October. Its radar planes then patrolled American skies. Russia shared intelligence and accepted US bases in Central Asia for the war in Afghanistan.
- **Theme:** alliances
- **Changed:** it was the same as the Maastricht Treaty (1 point, then 1 extra each time). Now SAE has a say, as it did in 2001.

### e2-lio-004 · ABM Treaty Withdrawal 2001 · LIO · Ops 2

- **Event:** Washington leaves the 1972 missile-defence treaty to build interceptors.
- **Design:** LIO takes a stronger play in a tenser world that SAE answers, or a smaller one in a calmer world.
- **Playable:** `ask lio "Leave the treaty?" -> v; if yes v { escalate +1; spend lio 3; on turnEnd { spend sae 1 } } else { spend lio 2; escalate -1 }`
- **Card text:** LIO chooses whether to leave the treaty. Yes: Escalation rises by 1, LIO gets 3 points to use on one action, and at the end of the turn, SAE gets 1 point for placing influence. No: LIO gets 2 points to use on one action, and Escalation drops by 1.
- **The choice (LIO):** leave +2.15 (3, less 0.85); stay +2. "Leave" wins when 3 points do what 2 can't, or when Escalation at 5 would excuse LIO from Credibility. "Stay" wins when LIO played the card with Escalation at 5 (the rise is then LIO's crisis; if SAE played it, SAE's), when a drop opens a region, or on an era's last turn, when SAE's point lands just before the regions score.
- **Points:** LIO 2.1.
- **History:** The United States gave notice on 13 December 2001 that it would leave the 1972 Anti-Ballistic Missile Treaty, and left on 13 June 2002. A day later Russia said it was no longer bound by the START II arms treaty.
- **Theme:** arms
- **Changed:** both answers used to come to 1 point, and leaving also raised Escalation, so it leaned "no". Staying now calms the world, and both answers are worth more.

### e2-lio-006 · Libya Disarms 2003 · LIO · Ops 2

- **Event:** Tripoli gives up its secret weapons, and the files hold bomb plans partly written in Chinese.
- **Design:** LIO cashes in a peaceful win. SAE opens its books, or stays silent and lets LIO build on the find.
- **Playable:** `influence lio +2 in libya; ask sae "Open the books?" -> v; if yes v { show sae } else { spend lio 1 place only }`
- **Card text:** LIO adds 2 influence in Libya. Then SAE chooses whether to open its books. Yes: LIO sees SAE's hand. No: LIO gets 1 point for placing influence.
- **The choice (SAE):** yes -0.5; no -0.85. "Yes" wins when SAE's hand hides nothing that matters, or when one more influence would give LIO a country. "No" wins when SAE holds a card it must keep secret, such as next turn's lead card or a way to finish off a region.
- **Points:** LIO 2.2 (1.5 + 0.7).
- **History:** On 19 December 2003 Libya announced that it would give up its nuclear, chemical and long-range missile programmes. Libya handed over files with bomb designs, partly in Chinese, from a Pakistani scientist's smuggling network.
- **Theme:** arms, sanctions
- **Changed:** it was a plain 2 points and a drop in Escalation. Now it acts on Libya, and SAE has a choice between a secret and a point.

### e2-lio-007 · Big Bang Enlargement 2004 · LIO · Ops 4 · once-only

- **Event:** Seven states join NATO and ten join the European Union within five weeks.
- **Design:** LIO's biggest event of the era: the border moves east overnight, and LIO decides where to press on.
- **Playable:** `if played lio { influence lio +3 in estonia } else { influence lio +2 in estonia }; if has "union founded" { spend lio 3 in countries(poland, belarus, ukraine) place only } else { spend lio 2 in countries(poland, belarus, ukraine) place only }; once-only`
- **Card text:** LIO adds 3 influence in Estonia (2 when SAE plays this). Then LIO gets 2 points (3 if Union founded is lasting) for placing influence in Poland, Belarus and Ukraine only. The card leaves the game after its event.
- **Points:** LIO 4.4 (2.25 + 1.7 + 0.4), or 3.6 when SAE plays it. The 3 influence take Estonia at once, and Estonia opens Poland and Belarus next door.
- **History:** Seven countries, Estonia, Latvia and Lithuania among them, joined NATO on 29 March 2004. Ten countries, including the same three and Poland, joined the European Union on 1 May 2004. Its border now ran along Belarus and Ukraine.
- **Theme:** alliances
- **Changed:** acts on Estonia and its neighbours instead of giving 3 points anywhere. It still reads the Maastricht Treaty's tag.

### e2-lio-008 · Smartphones and Social Networks 2007 · LIO · Ops 2

- **Event:** The internet moves into everyone's pocket, and everyone starts posting.
- **Design:** The platforms are LIO's. SAE can let them in: everybody moves faster, but nothing stays secret.
- **Playable:** `spend lio 2; ask sae "Let the platforms in?" -> v; if yes v { show sae; mod both +1 (turn) }`
- **Card text:** LIO gets 2 points to use on one action. Then SAE chooses whether to let the platforms in. Yes: LIO sees SAE's hand, and each side gets 1 extra point each time it spends points this turn. No: nothing more happens.
- **The choice (SAE):** no 0; yes from -0.5 to +1, by who has the bigger plays to come. When LIO plays the card, SAE has more plays left this turn, so "yes" can pay. "No" wins late in the turn, or when SAE's hand must stay secret.
- **Points:** LIO 2 to 2.5.
- **History:** The first iPhone went on sale on 29 June 2007, and social networks grew into the hundreds of millions in the years that followed. China blocked Facebook and Twitter in 2009.
- **Theme:** technology, information
- **Changed:** the extra points used to come whatever SAE wanted, as on First Crew on the ISS. Now SAE decides, and pays with its secrets.

### e2-lio-010 · PEPFAR 2003 · LIO · Ops 2

- **Event:** A 15-billion-dollar US programme puts millions of people with HIV on treatment.
- **Design:** SAE joins the effort, which does more good for everyone, or leaves LIO all the credit.
- **Playable:** `spend lio 1; ask sae "Join the effort?" -> v; if yes v { spend lio 1; escalate -1 } else { score lio +1 }`
- **Card text:** LIO gets 1 point to use. Then SAE chooses whether to join the effort. Yes: LIO gets 1 more point to use, and Escalation drops by 1. No: the score moves 1 towards LIO.
- **The choice (SAE):** yes -1; no -1.25. "Yes" wins when the score is tight, or when the drop opens a region for SAE. "No" wins when LIO's point would take an open country of stability 1, or when an open Asia would help LIO more.
- **Points:** LIO 2.1.
- **History:** The US President's Emergency Plan for AIDS Relief was announced on 28 January 2003 with 15 billion dollars over five years, mainly for Africa. By the programme's own estimate it has saved about 25 million lives.
- **Theme:** pandemics
- **Changed:** matching the aid was better by about 1.5 points. Now it is a point against the score.

### e2-lio-011 · Cedar Revolution 2005 · LIO · Ops 2

- **Event:** A million Lebanese march, and Syrian troops leave after 29 years.
- **Design:** LIO wins Lebanon. SAE fights for it on a draw that can cost it Syria too, or takes its troops home.
- **Playable:** `influence lio +2 in lebanon; ask sae "Back the old order?" -> v; if yes v { draw sae -> d; if d >= 4 { influence sae +2 in lebanon } else { influence lio +2 in syria } } else { escalate -1 }`
- **Card text:** LIO adds 2 influence in Lebanon. Then SAE chooses whether to back the old order. No: Escalation drops by 1. Yes: draw from SAE's deck. 4 or more: SAE adds 2 influence in Lebanon. Otherwise: LIO adds 2 in Syria.
- **The choice (SAE):** yes +0.25 with a full deck (2 or -1.5, one in two), from -1.5 to +2 with what is left in it; no 0, and a calmer world. "Yes" wins when SAE's deck is high, or when Lebanon, a battleground, would decide the region. "No" wins when its high numbers are gone, or when a drop opens Asia for an intervention.
- **Points:** LIO 1.9.
- **History:** A former prime minister was murdered in Beirut on 14 February 2005. A month later about a million people marched against Syria's hold on Lebanon, and the last Syrian troops left on 26 April.
- **Theme:** populism, proxy wars
- **Changed:** acts on Lebanon and Syria. Backing the old order was better by about 1.7 points; the two are now close.

### e2-lio-012 · Euro Cash 2002 · LIO · Ops 1

- **Event:** Twelve countries swap their notes and coins for the euro overnight.
- **Design:** A small gain that grows into a strong early play if the union was founded.
- **Playable:** `spend lio 1; if has "union founded" { on cardPlayed by lio (turn) { spend lio 1 } }`
- **Card text:** LIO gets 1 point to use. If Union founded is lasting: after each of LIO's later plays this turn (lead cards don't count), LIO gets 1 more point to use.
- **Points:** LIO 1.6: 1, and up to 2 more with the tag, or 1 more as LIO's first play.
- **History:** Euro notes and coins entered circulation on 1 January 2002 in twelve European Union countries with about 300 million people.
- **Theme:** finance
- **Changed:** the late point at the end of the turn goes out. The Maastricht Treaty's tag now matters much more.

### e2-lio-013 · India-US Nuclear Deal 2008 · LIO · Ops 3

- **Event:** Washington brings India in from the nuclear cold.
- **Design:** LIO wins a giant. SAE spoils it in India itself, or builds up its friend next door.
- **Playable:** `influence lio +3 in india; spend lio 2 in regions(east-south-asia); ask sae "Build reactors for Pakistan?" -> v; if yes v { influence sae +2 in pakistan } else { influence sae +1 in india; escalate -1 }`
- **Card text:** LIO adds 3 influence in India and gets 2 points to use on one action in East and South Asia. Then SAE chooses whether to build reactors for Pakistan. Yes: SAE adds 2 influence in Pakistan. No: SAE adds 1 influence in India, and Escalation drops by 1.
- **The choice (SAE):** yes +2, enough to take an empty Pakistan; no +1, but in India, where it breaks LIO's hold if LIO has just 3 there and would cost 2 points any other way. "Yes" wins when Pakistan is open. "No" wins when India decides the region, when Pakistan is settled, or when Asia should open again.
- **Points:** LIO 3.2 (3 + 1.7 - 1.5).
- **History:** The United States and India announced nuclear cooperation on 18 July 2005. The Nuclear Suppliers Group agreed to allow trade with India on 6 September 2008, and the agreement was signed on 10 October. Pakistan said that month that China would help it build two more reactors.
- **Theme:** alliances, energy
- **Changed:** acts on India and Pakistan instead of giving points anywhere, and SAE's answers are new.

### e2-lio-014 · Fall of the Taliban 2001 · LIO · Ops 3

- **Event:** The Northern Alliance, with special forces on horseback and allied air power, drives the Taliban from Kabul in under six weeks.
- **Design:** Afghanistan falls fast. The gamble is Pakistan: an ally in the hunt, or a refuge for the men who got away.
- **Playable:** `influence lio +3 in afghanistan; draw lio -> d; if has "Embassy Bombings" { add d +1 }; if d >= 4 { influence lio +2 in pakistan } else { influence sae +2 in pakistan }`
- **Card text:** LIO adds 3 influence in Afghanistan. Then draw from LIO's deck (the World deck when SAE plays this), and add 1 if Embassy Bombings is lasting. 4 or more: LIO adds 2 influence in Pakistan. Otherwise: SAE adds 2 there.
- **Points:** LIO 3.3 (3, and 0.7 more with the tag).
- **History:** US and British air strikes began on 7 October 2001. The Northern Alliance took Kabul on 13 November, and the Taliban gave up Kandahar, their last stronghold, in early December. Many fighters escaped over the border into Pakistan.
- **Theme:** proxy wars, alliances
- **Changed:** acts on Afghanistan and Pakistan. Embassy Bombings helps the draw: the hunters already knew whom to look for.

### e2-lio-015 · Colour Revolutions 2003-05 · LIO · Ops 2 · new

- **Event:** Roses in Tbilisi, orange scarves in Kyiv, tulips in Bishkek: three disputed elections, three crowds.
- **Design:** LIO picks where the crowds win. SAE sends help to the old rulers in plain view, or lets go and acts elsewhere.
- **Playable:** `influence lio +1 in georgia; spend lio 3 in countries(georgia, ukraine, kyrgyzstan) place only; ask sae "Crack down?" -> v; if yes v { spend sae 3 in countries(georgia, ukraine, kyrgyzstan) place only; score lio +1 } else { spend sae 1 }`
- **Card text:** LIO adds 1 influence in Georgia, then gets 3 points for placing influence in Georgia, Ukraine and Kyrgyzstan only. SAE chooses whether to crack down. Yes: SAE gets 3 points to place in the same way, and the score moves 1 towards LIO. No: SAE gets 1 point to use.
- **The choice (SAE):** yes +1.3 (2.55, less 1.25 of score), less where LIO now controls, as placing there costs double; no +1, anywhere. "Yes" wins when a country LIO took can still be tied up. "No" wins when LIO holds what it took, when the score is tight, or when one point intervenes somewhere open.
- **Points:** LIO 2.4 (1 + 2.55 - 1.15).
- **History:** Disputed elections led to Georgia's Rose Revolution in November 2003, Ukraine's Orange Revolution between November 2004 and January 2005, and Kyrgyzstan's Tulip Revolution in March 2005. Moscow saw the West's hand in all three.
- **Theme:** populism
- **Why it is new:** the owner brought it back. All three countries are battlegrounds in Era 2. The influence in Georgia comes first because it also opens Ukraine next door, so LIO always has somewhere to place.

## SAE (11)

### e2-sae-001 · Invasion of Iraq 2003 · SAE · Ops 3

- **Event:** The coalition splits over a war sold on weapons that were not there.
- **Design:** LIO takes Iraq, and SAE gains nearly everywhere else. LIO can stake its good name on one informant's story.
- **Playable:** `influence lio +1 in iraq; escalate +1; if played lio { spend sae 2 } else { spend sae 3 }; marker "coalition fractures" lasting; ask lio "Trust the informant?" -> v; if yes v { draw lio -> d; if d >= 4 { spend lio 1 } else { score sae +2 } } else { spend sae 1 }`
- **Card text:** LIO adds 1 influence in Iraq. Escalation rises by 1. SAE gets 3 points to use (2 when LIO plays this). Lasting: Coalition fractures. LIO: trust the informant? No: SAE gets 1 point. Yes: draw from LIO's deck. 4 or more: LIO gets 1 point. If not: the score moves 2 to SAE.
- **The choice (LIO):** trust -0.75 with a full deck (+1 or -2.5, one in two), and it runs from -2.5 to +1 with what is left in the deck; no -1, certain. "Trust" wins when LIO's low numbers are out of its deck. "No" wins when its high ones are, or when 2 steps could lose the game.
- **Points:** SAE 2.9 (3 - 1 + 0.9), or 1.9 when LIO plays it.
- **History:** A US-led coalition invaded Iraq on 20 March 2003 and took Baghdad on 9 April. Claims of mobile weapons laboratories, shown to the UN Security Council that February, rested largely on one informant, code-named Curveball, who had made them up.
- **Theme:** proxy wars, information
- **Changed:** acts on Iraq and takes in Curveball, whose gamble leaned "no" by about 2 points. Abu Ghraib still reads its tag.

### e2-sae-003 · Olympic Summer 2008 · SAE · Ops 4 · once-only

- **Event:** Beijing opens the Games with 2,008 drummers, and the whole world watches.
- **Design:** SAE's biggest event of the era: prestige on the score at once, and when the turn ends, new friends everywhere.
- **Playable:** `score sae +1; if played lio { on turnEnd { spend sae 3 place only once per country } } else { on turnEnd { spend sae 4 place only once per country } }; once-only`
- **Card text:** The score moves 1 towards SAE. At the end of the turn, SAE gets 4 points (3 when LIO plays this) for placing influence, at most 1 in each country. The card leaves the game after its event.
- **Points:** SAE 4.5 (1.25 + 4 x 0.8, as they must be spread), or 3.7 when LIO plays it. Strongest on an era's last turn, just before the regions score.
- **History:** The Beijing Olympics ran from 8 to 24 August 2008, with more than 200 teams. China won the most gold medals for the first time.
- **Theme:** information, alliances
- **Changed:** Beijing only: the war in Georgia has its own card now. The score move and the spread-out placing at the end of the turn are new. Handover of Hong Kong also moves the score, but its points come at once, for one action.

### e2-sae-004 · Estonian Cyberattacks 2007 · SAE · Ops 1

- **Event:** A row over a Soviet war memorial sets off a wave of attacks on a country's websites.
- **Design:** The attack leaves a mark, or it makes the target harder than before.
- **Playable:** `spend sae 1; draw sae -> d; if d >= 3 { influence sae +1 in estonia } else { influence lio +2 in estonia }`
- **Card text:** SAE gets 1 point to use. Then draw from SAE's deck (the World deck when LIO plays this). 3 or more: SAE adds 1 influence in Estonia. 2 or less: LIO adds 2 there.
- **Points:** SAE 1 (1 + 0.5 - 0.5).
- **History:** From 27 April 2007 Estonia's government, banks and media faced weeks of cyberattacks after the state moved a Soviet war memorial in Tallinn. A cyber defence centre for NATO allies opened there a year later.
- **Theme:** cyber
- **Changed:** acts on Estonia.

### e2-sae-005 · Litvinenko Poisoning 2006 · SAE · Ops 1

- **Event:** A former Russian officer dies of polonium in a London hospital.
- **Design:** LIO throws out the diplomats and slows SAE down, or keeps quiet and keeps the money flowing.
- **Playable:** `if has "Second Chechen War" { spend sae 3 } else { spend sae 2 }; ask lio "Expel diplomats?" -> v; if yes v { mod sae -1 min 1 (turn) } else { spend lio 1 place only }`
- **Card text:** SAE gets 2 points to use on one action (3 if Second Chechen War is lasting). Then LIO chooses whether to expel diplomats. Yes: SAE gets 1 point fewer each time it spends points this turn (never below 1). No: LIO gets 1 point for placing influence.
- **The choice (LIO):** expel about +1.25 on a lead card, less with each SAE play gone, 0 after its last; no +0.85. "Expel" wins early in the turn, when SAE's big plays are still to come. "No" wins later, or when one influence takes something now.
- **Points:** SAE 1 without the tag, 2 with it.
- **History:** Alexander Litvinenko, a former Russian security officer and a critic of the war in Chechnya, fell ill in London on 1 November 2006 and died on 23 November. In 2021 the European Court of Human Rights found Russia responsible.
- **Theme:** gray zone, intelligence
- **Changed:** both answers used to come to about the same. Now it is timing. It reads the Second Chechen War, which he had written against.

### e2-sae-007 · North Korean Nuclear Test 2006 · SAE · Ops 2

- **Event:** Pyongyang sets off its first bomb. Nobody is sure how well it worked.
- **Design:** The North grows stronger either way. A clean blast shakes LIO's friends next door; a fizzle brings them closer.
- **Playable:** `if has "Korean Crisis" { influence sae +3 in north-korea } else { influence sae +2 in north-korea }; escalate +1; draw sae -> d; if d >= 4 { influence lio -1 in japan; influence sae +1 in south-korea }; if d <= 2 { influence lio +1 in japan; influence lio +1 in south-korea }`
- **Card text:** SAE adds 2 influence in North Korea (3 if Korean Crisis is lasting). Escalation rises by 1. Draw from SAE's deck (the World deck when LIO plays this). 4 or more: LIO loses 1 in Japan, and SAE adds 1 in South Korea. 3: nothing more. 2 or less: LIO adds 1 in each.
- **Points:** SAE 2.4 (2, 0.4 for the tag; the draw evens out).
- **History:** North Korea announced in January 2003 that it was leaving the Non-Proliferation Treaty, and tested its first nuclear bomb on 9 October 2006. The blast was small, under a kiloton by most estimates.
- **Theme:** arms
- **Changed:** acts on North Korea, Japan and South Korea. It reads the Korean Nuclear Crisis: a North that got no deal in 1994 is further along.

### e2-sae-008 · Pink Tide 2005 · SAE · Ops 2

- **Event:** From Caracas to Brasília the left wins, and cheap Venezuelan oil buys friends.
- **Design:** SAE steps into LIO's back yard, and LIO has until the end of the turn to answer.
- **Playable:** `influence sae +2 in venezuela; influence sae +1 in brazil; influence sae +1 in cuba; on turnEnd { spend lio 2 in regions(americas) place only }`
- **Card text:** SAE adds 2 influence in Venezuela, 1 in Brazil and 1 in Cuba. At the end of the turn, LIO gets 2 points for placing influence in the Americas.
- **Points:** SAE 2 (3.75 - 1.7).
- **History:** Left-wing presidents took office in Venezuela in 1999 and Brazil in 2003, and more followed. Venezuela founded Petrocaribe on 29 June 2005 to sell its neighbours oil on easy terms. That November the US plan for a free-trade area of the Americas stalled at a summit in Argentina.
- **Theme:** energy, populism
- **Changed:** Petrocaribe, widened to Latin America's turn to the left and renamed. Acts on Venezuela, Brazil and Cuba.

### e2-sae-011 · Munich Speech 2007 · SAE · Ops 2

- **Event:** Russia's president tells the West that its time as the only superpower is over.
- **Design:** LIO takes the warning seriously, which costs it attention, or shrugs, and SAE does as it said.
- **Playable:** `if has "Kosovo War" { spend sae 1 }; ask lio "Heed the warning?" -> v; if yes v { spend sae 1; mod lio -1 min 1 (turn) } else { mod sae +1 (turn) }`
- **Card text:** If Kosovo War is lasting, SAE gets 1 point to use. LIO chooses whether to heed the warning. Yes: SAE gets 1 point to use, then LIO gets 1 point fewer each time it spends this turn (never below 1). No: SAE gets 1 extra point each time it spends this turn.
- **The choice (LIO):** heed -2.25 on a lead card, -1 when LIO has no plays left; shrug -2 to -3 on a lead card, -1 for each SAE play left. "Heed" wins when SAE has big plays to come or LIO has only small ones. "Shrug" wins when LIO's big play is still to come, or SAE has few left.
- **Points:** SAE 2.1 on a lead card, and 1 more with the tag. Later in the turn about 1.
- **History:** At the Munich Security Conference on 10 February 2007 Russia's president attacked a world with "one master" and NATO's growth to the east. Many now see the speech as a turning point.
- **Theme:** information, alliances
- **Changed:** Ops 1 to 2, and no longer just 1 extra point. It reads the Kosovo War, one of Moscow's grievances.

### e2-sae-012 · Abu Ghraib 2004 · SAE · Ops 2

- **Event:** Photographs from an Iraqi prison undercut the liberators' story.
- **Design:** LIO's good name pays, and so does its hold on Iraq.
- **Playable:** `score sae +1; influence sae +1 in iraq; if has "coalition fractures" { influence lio -1 in iraq }`
- **Card text:** The score moves 1 towards SAE. SAE adds 1 influence in Iraq. If Coalition fractures is lasting, LIO also loses 1 influence there.
- **Points:** SAE 2.4 (1.25 + 1 + 0.2).
- **History:** Photographs of US soldiers abusing prisoners at Abu Ghraib prison in Iraq were broadcast on 28 April 2004. Eleven soldiers were convicted, and the pictures did lasting harm to the standing of the United States.
- **Theme:** information
- **Changed:** the score and Iraq, instead of points and 1 fewer for LIO.

### e2-sae-013 · Chinese Anti-Satellite Test 2007 · SAE · Ops 2

- **Event:** A missile shatters an old weather satellite and fills an orbit with debris.
- **Design:** A show of strength, and then a mess that slows everybody. SAE wants it after its big play, or before LIO's.
- **Playable:** `escalate +1; spend sae 2; mod both -1 min 1 (turn)`
- **Card text:** Escalation rises by 1, and SAE gets 2 points to use on one action. Then each side gets 1 point fewer each time it spends points this turn (never below 1).
- **Points:** SAE 2. The debris is even on a lead card; after that it hurts whoever still has the bigger plays to make.
- **History:** On 11 January 2007 China destroyed one of its own old weather satellites with a missile, leaving more than 3,000 pieces of debris big enough to track. It confirmed the test on 23 January.
- **Theme:** space
- **Changed:** no draw any more, and the debris now hits both sides.
- **The tech race, not proposed:** the test could move the tech race marker 1 towards SAE instead (`moveTechRace`). It would fit the first step, Networks and Orbit, but one move is worth anything from 1 to 8 points by where the marker stands, which is too much for an Ops 2 card. It would also need a new engine step, its display and the AI's judgement of it, about one small build of its own.

### e2-sae-014 · Russia-Georgia War 2008 · SAE · Ops 3 · new

- **Event:** Five days of war, while the world watches the Olympics.
- **Design:** SAE rolls into Georgia. LIO stands by a friend at a cost, or draws its line further west.
- **Playable:** `influence lio -1 in georgia; influence sae +2 in georgia; escalate +1; if has "Second Chechen War" { spend sae 3 } else { if has "precedent set" { spend sae 3 } else { spend sae 2 } }; ask lio "Stand by Georgia?" -> v; if yes v { influence lio +2 in georgia; mod lio -1 min 1 (turn) } else { influence lio +2 in poland }`
- **Card text:** LIO loses 1 influence in Georgia, SAE adds 2, and Escalation rises by 1. SAE gets 2 points to use (3 if Second Chechen War or Precedent set is lasting). LIO: stand by Georgia? Yes: LIO adds 2 there, but gets 1 fewer each time it spends this turn. No: LIO adds 2 in Poland.
- **The choice (LIO):** yes +0.75 on a lead card (2, less 1.25), rising to +2 once LIO has no plays left; no +2, but in Poland, where 2 fall one short of control. "Yes" wins when 2 more keep SAE from controlling Georgia, or late in the turn. "No" wins early, when LIO's big play is still to come, or when LIO already stands in Poland (NATO Enlargement) and 2 more take it.
- **Points:** SAE 3.6 (0.7 + 2 + 2.6 - 1.7).
- **History:** After fighting around South Ossetia, Georgian forces shelled Tskhinvali, the region's main town, on the night of 7 August 2008, and Russian forces invaded Georgia. France brokered a ceasefire on 12 August. Russia then recognised two breakaway regions as states, pointing to Kosovo. Poland agreed to host US missile interceptors that same month.
- **Theme:** proxy wars
- **Why it is new:** the owner asked for it. The Olympic card used to tell this war in half a line.

### e2-sae-015 · China Goes to Africa 2006 · SAE · Ops 2 · new

- **Event:** Forty-eight African states come to Beijing, which offers billions in loans and asks few questions.
- **Design:** LIO joins the bidding and the two split Africa's prizes, or stays out and uses the money elsewhere.
- **Playable:** `influence sae +1 in nigeria; influence sae +2 in south-africa; ask lio "Match the offer?" -> v; if yes v { influence lio +2 in nigeria; influence sae +1 in south-africa } else { spend lio 1 place only }`
- **Card text:** SAE adds 1 influence in Nigeria and 2 in South Africa. Then LIO chooses whether to match the offer. Yes: LIO adds 2 influence in Nigeria, and SAE adds 1 more in South Africa. No: LIO gets 1 point for placing influence.
- **The choice (LIO):** yes +1 (2, less 1), but SAE then takes an open South Africa; no +0.85, anywhere LIO can reach. "Yes" wins when Nigeria is the prize LIO needs, or when LIO already stands in South Africa, so that 3 don't take it. "No" wins when South Africa must stay open, or when LIO holds Nigeria anyway.
- **Points:** SAE 2.1 (3 - 0.9).
- **History:** China hosted 48 African states at a summit in Beijing on 4 and 5 November 2006 and promised to double its aid and lend 5 billion dollars. Chinese firms bought into Nigeria's oil, and South Africa sold China minerals.
- **Theme:** finance, energy
- **Why it is new:** Nigeria and South Africa are battlegrounds in every era, and no Era 2 card acted on them.

## Neutral (8)

A neutral card gives both sides the same chance, or comes out near 0. Playing one for its points means its event does not
happen, so a neutral event is seen most on a card with few Ops.

### e2-neu-001 · China Joins the WTO 2001 · neutral · Ops 3

- **Event:** The world's factory enters the trade club.
- **Design:** SAE gains from trade whatever LIO does. LIO opens its market wide for a big play now, or keeps its guard up.
- **Playable:** `spend sae 2; ask lio "Grant permanent normal trade?" -> v; if yes v { spend lio 3; spend sae 1 place only; score sae +1 } else { spend lio 2 }`
- **Card text:** SAE gets 2 points to use on one action. Then LIO chooses whether to grant permanent normal trade. No: LIO gets 2 points to use on one action. Yes: LIO gets 3, then SAE gets 1 point for placing influence, and the score moves 1 towards SAE.
- **The choice (LIO):** yes +0.9 (3, less 0.85 and 1.25); no +2. The sum misses what a third point does in one action: it takes a country of stability 3, or wins an intervention that 2 points lose. Valued on the 24 boards, "yes" is better on 8, "no" on 14, and 2 are even. "Yes" wins when 3 points together take something big. "No" wins when 2 are enough, or when the score is tight.
- **Points:** SAE 0.5 by the yardstick, which undercounts LIO's third point.
- **History:** China became the 143rd member of the World Trade Organization on 11 December 2001. The United States had voted in 2000 to give it permanent normal trade relations. China's exports grew about fivefold by 2008.
- **Theme:** supply chains, finance
- **Changed:** granting normal trade was worse by 0.6 to 1.5 points. The two answers are now close, and there is no draw. With no point for SAE under "yes", "yes" was better on 19 of the 24 boards.

### e2-neu-002 · September 11 2001 · neutral · Ops 2 · once-only

- **Event:** Four hijacked airliners, nearly three thousand dead, and a war on terror that shapes the next twenty years.
- **Design:** For a moment the world stands together. Then both powers turn to the same few countries at once, and nobody gains from the attack itself.
- **Playable:** `escalate -1; if has "Embassy Bombings" { if played lio { spend sae 4 in countries(afghanistan, pakistan, iraq, saudi-arabia) place only; spend lio 4 in countries(afghanistan, pakistan, iraq, saudi-arabia) } else { spend lio 4 in countries(afghanistan, pakistan, iraq, saudi-arabia) place only; spend sae 4 in countries(afghanistan, pakistan, iraq, saudi-arabia) } } else { if played lio { spend sae 3 in countries(afghanistan, pakistan, iraq, saudi-arabia) place only; spend lio 3 in countries(afghanistan, pakistan, iraq, saudi-arabia) } else { spend lio 3 in countries(afghanistan, pakistan, iraq, saudi-arabia) place only; spend sae 3 in countries(afghanistan, pakistan, iraq, saudi-arabia) } }; once-only`
- **Card text:** Escalation drops by 1. In Afghanistan, Pakistan, Iraq and Saudi Arabia, the rival gets 3 points for placing influence, then the side that plays this gets 3 points to use on one action (4 each if Embassy Bombings is lasting). The card leaves the game after its event.
- **Points:** about 1 for whichever side plays it, from Escalation 4 or lower: any action rather than only placing, and the last word. From 5, Asia stays closed after the drop, and LIO gains nothing by playing it.
- **History:** On 11 September 2001 al-Qaeda hijackers crashed airliners into the World Trade Center in New York and the Pentagon near Washington; a fourth came down in a field in Pennsylvania. 2,977 people were killed. Within a month the United States was at war in Afghanistan. In 2003 it invaded Iraq, which had no part in the attacks.
- **Theme:** proxy wars, alliances
- **Changed:** it was 1 point each, the weakest card in the era. Now it is the landmark: 6 to 8 points land on four battlegrounds that are next to empty when the era starts. The drop in Escalation usually opens Asia for it, and interventions there count for Credibility and raise Escalation again. Once-only, as the owner chose. It reads the Embassy Bombings.

### e2-neu-003 · SARS 2003 · neutral · Ops 1

- **Event:** A new virus spreads from southern China while officials stay quiet.
- **Design:** Come clean for a sure point, or hide it and keep going at full speed, if it doesn't leak.
- **Playable:** `ask both "Hide the outbreak?" -> v; draw player -> d; if d >= 4 { if yes v[lio] { spend sae 1 }; if yes v[sae] { spend lio 1 } }; if yes v[lio] { mod lio +1 (turn) } else { spend lio 1 }; if yes v[sae] { mod sae +1 (turn) } else { spend sae 1 }`
- **Card text:** Both sides secretly choose whether to hide the outbreak. Then draw from the playing side's deck. 4 or more: for each side that hid it, the rival gets 1 point to use. Then a side that hid it gets 1 extra point each time it spends points this turn. A side that didn't gets 1 point.
- **The choice (both):** hide +1.5 on a lead card (2, less one in two), +0.5 with one play left, -0.5 with none; report +1. "Hide" wins with two plays to come, or when the deck's high numbers are gone. "Report" wins later in the turn, or when they aren't.
- **All four pairs:** the rival's answer doesn't change the sum. The clock and the deck do, and they can differ for the two sides: when LIO plays this first, SAE still has two plays and LIO one, so SAE leans to hiding and LIO to reporting.
- **Points:** even.
- **History:** SARS appeared in Guangdong, China, in November 2002, and officials played it down for months. The World Health Organization declared it contained on 5 July 2003. By the final count, about 8,100 people fell ill and 774 died.
- **Theme:** pandemics
- **Changed:** one draw instead of two, the leak comes at once, and the text is much shorter.

### e2-neu-005 · Oil at $147 2008 · neutral · Ops 2

- **Event:** Crude breaks 100 dollars, then 147, and then the price collapses.
- **Design:** The era's biggest gamble: SAE's producers calm the market, or ride the spike for all or nothing.
- **Playable:** `ask sae "Ride the spike?" -> v; if yes v { draw player -> d; if d >= 4 { spend sae 3 } else { spend lio 3 } } else { spend lio 1; spend sae 1 }`
- **Card text:** SAE chooses whether to ride the spike. No: each side gets 1 point to use, LIO first. Yes: draw from the playing side's deck. 4 or more: SAE gets 3 points to use on one action. Otherwise: the price collapses, and LIO gets 3 points to use on one action.
- **The choice (SAE):** ride 0 with a full deck (+3 or -3, one in two), and from -1.5 to +1.5 with what is left in it; no 0. "Ride" wins when the deck is high. "No" wins when it is low, or when 3 points would let LIO break SAE's hold on a region.
- **Points:** even.
- **History:** Oil first traded at 100 dollars a barrel on 2 January 2008 and peaked near 147 dollars on 11 July. By late December it was below 40.
- **Theme:** energy
- **Changed:** the gamble is bigger and its odds are plain to see. SAE no longer loses points on both outcomes.

### e2-neu-006 · Natanz Revealed 2002 · neutral · Ops 2

- **Event:** A secret Iranian enrichment site is exposed, and the guessing game begins.
- **Design:** A game of bluff: LIO presses on with inspections, SAE's client presses on with the centrifuges, and each has to guess.
- **Playable:** `marker "programme revealed" lasting; ask both "Press on?" -> v; if yes v[lio] { if yes v[sae] { score lio +1 } else { spend sae 1 } } else { if yes v[sae] { influence sae +2 in iran } else { influence lio +1 in iran } }`
- **Card text:** Lasting: Programme revealed. Both sides secretly choose whether to press on. Both do: the score moves 1 towards LIO. Only LIO does: SAE gets 1 point to use. Only SAE does: SAE adds 2 influence in Iran. Neither does: LIO adds 1 influence in Iran.
- **The choice (both), as LIO's gain:**

  | LIO \ SAE  | presses on                | holds back         |
  | ---------- | ------------------------- | ------------------ |
  | presses on | +1.25 (caught in the act) | -1 (a false alarm) |
  | holds back | -2 (the site is finished) | +1 (a deal)        |

  Neither side has a best answer: each wants to guess the other. LIO wants to match SAE, and SAE wants to differ.

- **Points:** even (SAE 0.1 if both guess well).
- **History:** An Iranian opposition group exposed the secret enrichment site at Natanz in August 2002. Iran agreed with Britain, France and Germany to pause in October 2003, and started again in 2006. The UN Security Council's first sanctions followed in December 2006.
- **Theme:** arms
- **Changed:** acts on Iran, which had no card, and is now a contest of nerves. Stuxnet still reads its tag.

### e2-neu-007 · Kosovo Declares Independence 2008 · neutral · Ops 2

- **Event:** Europe's newest state is a precedent that both sides will quote.
- **Design:** LIO recognises it and gains now, but SAE wins Serbia over and gets a precedent to use later.
- **Playable:** `spend sae 1; ask lio "Recognise it?" -> v; if yes v { if has "Kosovo War" { spend lio 3 } else { spend lio 2 }; influence sae +2 in serbia; marker "precedent set" lasting } else { influence lio +1 in serbia }`
- **Card text:** SAE gets 1 point to use. Then LIO chooses whether to recognise it. Yes: LIO gets 2 points to use on one action (3 if Kosovo War is lasting), and SAE adds 2 influence in Serbia. Lasting: Precedent set. No: LIO adds 1 influence in Serbia.
- **The choice (LIO):** yes +0.5 (2, less 1.5), or +1.5 with the Kosovo War, and the tag helps SAE with two later cards; no +0.75. "Yes" wins with the Kosovo War, or when Serbia is lost or settled anyway. "No" wins when Serbia is closely fought, which it usually is, or when the Russia-Georgia War or Annexation of Crimea is still to come.
- **Points:** even.
- **History:** Kosovo declared independence from Serbia on 17 February 2008. The United States and most EU states recognised it; Serbia and Russia did not. Russia quoted it over Georgia that summer and over Crimea in 2014.
- **Theme:** alliances, gray zone
- **Changed:** acts on Serbia, and has a choice. The precedent is now set only when LIO recognises Kosovo.

### e2-neu-009 · Mumbai Attacks 2008 · neutral · Ops 2 · new

- **Event:** Ten gunmen hold a city hostage for three days, and two nuclear powers stand at the edge of war.
- **Design:** Someone has to talk Pakistan and India down. An envoy costs a side its plans elsewhere, but if neither side sends one, the crisis grows. Nobody gains from the attack itself.
- **Playable:** `ask both "Send an envoy?" -> v; if yes v[lio] { if yes v[sae] { escalate -1 } } else { if yes v[sae] {} else { escalate +1 } }; if yes v[lio] { influence lio +2 in pakistan } else { spend lio 1 in regions(americas, europe, eastern-europe-central-asia, middle-east-north-africa, sub-saharan-africa) }; if yes v[sae] { influence sae +2 in pakistan } else { spend sae 1 in regions(americas, europe, eastern-europe-central-asia, middle-east-north-africa, sub-saharan-africa) }`
- **Card text:** Both sides secretly choose whether to send an envoy to Pakistan. If both do, Escalation drops by 1. If neither does, it rises by 1. Then, LIO first, a side that sent one adds 2 influence there. A side that didn't gets 1 point to use outside East and South Asia.
- **The choice (both), what happens:**

  | LIO \ SAE | envoy                                             | no envoy                                  |
  | --------- | ------------------------------------------------- | ----------------------------------------- |
  | envoy     | +2 each in Pakistan, neither side gets it; calmer | LIO +2 in Pakistan; SAE 1 point elsewhere |
  | no envoy  | LIO 1 point elsewhere; SAE +2 in Pakistan         | 1 point each elsewhere; tenser            |

  The right answer depends on the rival's on about 15 of the 24 boards at Escalation 4. LIO wants to do what SAE does, and SAE wants to differ. An envoy wins when Pakistan is open or would decide the region: alone, 2 influence take it, and against a rival's envoy they keep it open. Staying out wins when Pakistan is settled, or when 1 point takes or flips a country elsewhere. At Escalation 5 the side that played the card can always send an envoy to avoid the crisis, but its rival knows that and can leave it to do so.

- **Points:** even. At Escalation 5 the side that plays it all but has to send an envoy, which costs it about nothing.
- **History:** From 26 to 29 November 2008 ten gunmen from Lashkar-e-Taiba, a group based in Pakistan, attacked Mumbai and killed 166 people. India did not strike back. American and Chinese envoys travelled to the region in December to calm both governments.
- **Theme:** proxy wars
- **Why it is new:** the owner asked for it. Pakistan is a battleground in Era 2.

### e2-neu-010 · Mexican Drug War 2006 · neutral · Ops 1 · new

- **Event:** Mexico sends its army against the drug cartels. Tens of thousands die in the years that follow.
- **Design:** The army and its American helpers hold the state together, or the violence hollows it out for everyone.
- **Playable:** `draw player -> d; if d >= 4 { influence lio +1 in mexico } else { influence lio -2 in mexico; influence sae -2 in mexico }`
- **Card text:** Draw from the playing side's deck. 4 or more: LIO adds 1 influence in Mexico. Otherwise: each side loses 2 influence in Mexico (or all it has).
- **Points:** even. It depends on who stands in Mexico and on what is left in the playing side's deck.
- **History:** On 11 December 2006 Mexico's new president sent about 6,500 soldiers and federal police into the state of Michoacán against the cartels. From 2008 the United States paid for training and equipment under the Mérida Initiative.
- **Theme:** proxy wars
- **Why it is new:** the owner chose it. Mexico is a battleground in every era and had no card. It is the one card that makes a deck full of low numbers useful: to loosen a rival's hold on Mexico.

## Points tally

The same yardstick on both decks. In today's deck the chooser is taken to pick the better answer, since most of its choices
have one; in the new deck the two answers are averaged.

| LIO                   | Today    | New      | SAE                         | Today    | New     |
| --------------------- | -------- | -------- | --------------------------- | -------- | ------- |
| Article 5 Invoked     | 3        | 1.1      | Invasion of Iraq            | 3.25     | 2.9     |
| ABM Treaty Withdrawal | 1        | 2.1      | Olympic Summer 2008         | 5        | 4.5     |
| Libya Disarms         | 2        | 2.2      | Estonian Cyberattacks       | 1        | 1       |
| Big Bang Enlargement  | 4.3      | 4.4      | Litvinenko Poisoning        | 0.85     | 1.5     |
| Smartphones           | 1        | 2.2      | North Korean Nuclear Test   | 0.85     | 2.4     |
| PEPFAR                | 1.25     | 2.1      | Pink Tide (Petrocaribe)     | 1.15     | 2       |
| Cedar Revolution      | 0        | 1.9      | Munich Speech               | 2        | 2.6     |
| Euro Cash             | 2.35     | 1.6      | Abu Ghraib                  | 2.75     | 2.4     |
| India-US Nuclear Deal | 2.25     | 3.2      | Chinese Anti-Satellite Test | 1.35     | 2       |
| Fall of the Taliban   | 2.35     | 3.3      | Russia-Georgia War          | -        | 3.6     |
| Colour Revolutions    | -        | 2.4      | China Goes to Africa        | -        | 2.1     |
| Ana Montes Unmasked   | 2.25     | out      | Peace Mission 2005          | 4        | out     |
|                       |          |          | Curveball                   | -1       | out     |
| **Total**             | **21.8** | **26.5** | **Total**                   | **21.2** | **27**  |
| **Average of a card** | **2.0**  | **2.4**  | **Average of a card**       | **1.9**  | **2.5** |

- **The two sides are level** within half a point. China Joins the WTO leans to SAE by about 0.5 on
  paper; no other neutral card leans to one side by design.
- This is arithmetic, not play. A balance run has to confirm it, and long runs wait until the rules are locked in.

## Where the cards act

| Region                          | Named countries                                               | Cards                                                                                               |
| ------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Eastern Europe and Central Asia | Georgia, Ukraine, Kyrgyzstan, Estonia, Belarus                | Colour Revolutions, Russia-Georgia War, Big Bang Enlargement, Estonian Cyberattacks                 |
| East and South Asia             | India, Pakistan, Afghanistan, North Korea, South Korea, Japan | India-US Nuclear Deal, Fall of the Taliban, Mumbai Attacks, September 11, North Korean Nuclear Test |
| Europe                          | Poland, Serbia                                                | Big Bang Enlargement, Kosovo Declares Independence, Russia-Georgia War                              |
| Middle East and North Africa    | Iraq, Iran, Lebanon, Syria, Saudi Arabia, Libya               | Invasion of Iraq, Abu Ghraib, Natanz Revealed, Cedar Revolution, Libya Disarms, September 11        |
| Sub-Saharan Africa              | Nigeria, South Africa                                         | China Goes to Africa                                                                                |
| The Americas                    | Venezuela, Brazil, Cuba, Mexico                               | Pink Tide, Mexican Drug War                                                                         |

## Links between the eras

| Lasting tag         | Set by                                         | Read in Era 2 by                                  |
| ------------------- | ---------------------------------------------- | ------------------------------------------------- |
| Union founded       | Maastricht Treaty                              | Big Bang Enlargement, Euro Cash                   |
| Embassy Bombings    | Embassy Bombings                               | September 11, Fall of the Taliban                 |
| Kosovo War          | Kosovo War                                     | Kosovo Declares Independence, Munich Speech       |
| Second Chechen War  | Second Chechen War                             | Russia-Georgia War, Litvinenko Poisoning          |
| Korean Crisis       | Korean Nuclear Crisis (if LIO stands firm)     | North Korean Nuclear Test                         |
| Coalition fractures | Invasion of Iraq                               | Abu Ghraib                                        |
| Programme revealed  | Natanz Revealed                                | nothing in Era 2; Stuxnet in Era 3                |
| Precedent set       | Kosovo Declares Independence (if LIO says yes) | Russia-Georgia War; Annexation of Crimea in Era 3 |

No tag is new from Era 2 to Era 3. Every card that reads a tag also works without it.
