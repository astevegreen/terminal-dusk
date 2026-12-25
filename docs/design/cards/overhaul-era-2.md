# The new Era 2 cards: approved, not built yet

**Approved by the owner on 24 December 2026, in chat:** "A and C as recommended. B:²". That answers three numbered questions:

- **A, the cards:** build all 29 as listed here (option 1).
- **B, who places first on September 11:** the side behind on the score (option 2).
- **C, when it happens:** after both hands are filled, before the lead cards (option 1).

Part of the card overhaul (#1106): the owner's answers and the roster are in [overhaul.md](overhaul.md).
[era-2.md](era-2.md) describes the cards the game has today. Each building batch moves its own cards from here into that
file, so that file always matches the game. The cards use the same yardstick as [Era 1's](overhaul-era-1.md) and read five
of their tags.

## The era at a glance

| Side    | Cards | Ops 1 | Ops 2 | Ops 3 | Ops 4 | Ops in all |
| ------- | ----- | ----- | ----- | ----- | ----- | ---------- |
| LIO     | 11    | 2     | 6     | 2     | 1     | 24         |
| SAE     | 11    | 2     | 6     | 2     | 1     | 24         |
| Neutral | 7     | 2     | 4     | 1     | 0     | 13         |
| All     | 29    | 6     | 16    | 5     | 2     | 61         |

- **September 11 is not one of the 29 cards.** It happens by itself when Era 2 starts, after both hands are filled, and the
  side behind on the score places first: see [its own section](#september-11-2001-the-event-that-starts-era-2).
- **Kept 19, reworked 5, new 5.** The numbers of the five cards that go out (e2-lio-009, e2-sae-002, e2-sae-010,
  e2-neu-004, e2-neu-008) are never used again.
- **On the map:** 18 of the 29 act on named countries: 7 LIO, 7 SAE and 4 neutral cards. Every region has at least two.
- **Score:** 7 cards can move the score, six of them by 1 and Invasion of Iraq by 2.
- **Once-only:** Big Bang Enlargement and Olympic Summer 2008.
- **At most one choice on a card.** 19 cards have one.
- **Escalation:** only Invasion of Iraq and the North Korean Nuclear Test always raise it, 5 of SAE's 24 Ops. ABM Treaty
  Withdrawal raises it only when LIO plays the card and leaves. No side's answer raises it on a card its rival played.
- **Every name ends in its year.**
- **Ops changes:** Munich Speech goes from 1 to 2.

## What an Era 2 board looks like

The cards were tested on 48 boards: 24 seeded games (Medium against Medium, today's deck) at the start of turns 4 and 5.
On each, September 11 had already happened, with LIO placing first, the order planned at the time; the approved order came
later, and the cards were not run again with it. A small program ran each card's Playable line, with both sides spending and answering for the best result. "On the boards" means this. A
lead card is counted at Escalation 3 and a later play at 4. A range covers which side played the card, and three ways of
valuing a board: influence for later matters more; a scoring now matters more; or a scoring matters more and a step of
the score is worth only half a point. A choice counts as lopsided only when one answer is better on 85% of the boards in
all three. No choice is, as a lead card or with plays still to come; the closest is Article 5 Invoked, with "no" on
73-77%. Two are on a side's last play of the turn, by timing: Litvinenko Poisoning is then always "no", and SARS is
"report" on 85-100%. A gap under 0.15 of a point is a tie, and ties make up the rest to 100%. It is a yardstick, not
play. It doesn't value a drop in Escalation, and the boards come from today's deck, not the new one.

- **Escalation is usually 4 when Era 2 starts, and September 11 drops it to 3.** At 3, Eastern Europe and Central Asia are
  closed to interventions and realignments; at 4 also East and South Asia; at 5 also Europe. At 5 a further rise is a
  crisis for the side that played the card. In today's games it was 5 for about three quarters of the card plays in turns
  4 and 5. The drop, and fewer cards that raise it, should bring that down.
- **Many countries are still empty:** India, Iran, Poland, Estonia, South Korea, Saudi Arabia, South Africa, Venezuela and
  Brazil in almost every game. "Loses influence" would mean nothing there, so these cards add influence instead.
- **A card that raises Escalation does so before anyone spends its points.** Otherwise the rival could spend them on an
  intervention that takes Escalation to 5, and the card's own rise would then make a crisis for the side that played it.
- **Most Era 2 events happen after Era 2.** Two turns deal 12 cards from a pile of 30, so an Era 2 card reaches a hand in
  its own era in 40% of games. Its event comes more often in turns 6 to 10, so every card has to work there too. The choices
  were also run on 21 boards of turn 6, with the same result.

## How the points are counted

The score is one shared track, so only the gap between the two sides counts. Each sum below is the average gain of one side
over the other. The yardstick is the one of the approved Era 1 cards, so the two eras can be compared:

| What a card gives                                                             | Counted as     |
| ----------------------------------------------------------------------------- | -------------- |
| 1 point to use                                                                | 1              |
| A spend that may also intervene, on top of its points                         | 0.5            |
| 1 point that only places influence, or comes at the end of the turn           | 0.85           |
| 1 point only for a few countries or one region                                | 0.8            |
| 1 influence in one of this era's battlegrounds / in another country           | 1 / 0.75       |
| 1 influence taken away, where the side may have none                          | its chance     |
| The score moving 1                                                            | 1              |
| 1 point fewer each time a side spends this turn (measured on #1106: 1 to 1.6) | 1.25           |
| 1 extra point each time a side spends this turn (measured on #1106: 2 to 3)   | 2              |
| Seeing a hand                                                                 | 0.5            |
| What a card gives only with a Lasting tag, there in about half of the games   | half its worth |
| Escalation moving 1, setting a Lasting tag                                    | 0, but named   |

- **The two "each time" effects shrink as the turn goes on.** They are worth the most on a lead card and nothing after the
  turn's last play. No card here has one as its main effect.
- **Battlegrounds of Era 2:** Ukraine, Georgia, Kyrgyzstan, Germany, France, Poland, Iraq, Iran, Lebanon, Saudi Arabia,
  Nigeria, Somalia, South Africa, North Korea, India, Pakistan, Afghanistan, Mexico, Venezuela, Brazil.

## Notation

The **Playable** line uses the notation of [deck-plan.md](deck-plan.md) and the new steps:

| Notation                                   | Means                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------------ |
| `influence lio +2 in estonia`              | LIO's influence in Estonia goes up by 2, wherever LIO's influence is     |
| `influence sae -1 in lebanon`              | SAE's influence in Lebanon goes down by 1, never below 0                 |
| `score sae +1`                             | The score moves 1 towards SAE                                            |
| `spend lio 3 in countries(...) place only` | LIO gets 3 points that only place influence, and only in those countries |
| `in regions(americas)`                     | Only in the countries of those regions                                   |
| `once per country`                         | At most 1 influence in each country                                      |
| `escalate -1`                              | Escalation drops by 1                                                    |
| `spend behind 3`, `spend ahead 3`          | September 11 only: the side behind on the score, then the other side     |

**No step from the "on demand" list is needed.** The Anti-Satellite Test could move the tech race marker, but it is a good
card without it (see that card), so the step can wait for Era 3, whose AI and chip cards need it more.

## LIO (11)

### e2-lio-002 · Article 5 Invoked 2001 · LIO · Ops 1

- **Event:** For the first time ever, NATO declares an attack on one member an attack on all.
- **Design:** The allies rally. SAE can offer its help too, which gives both sides something and calms the world.
- **Playable:** `ask sae "Offer to help?" -> v; if yes v { escalate -1; spend sae 1 place only; spend lio 2 } else { spend lio 1 }`
- **Card text:** SAE chooses whether to offer its help. Yes: Escalation drops by 1, SAE gets 1 point for placing influence, then LIO gets 2 points to use on one action. No: LIO gets 1 point to use.
- **The choice (SAE):** yes -1.65 (0.85, less LIO's 2.5); no -1.5. On the boards, as a lead card: yes 19%, no 73%; as a later play: yes 15-17%, no 73-77%. "Yes" wins when one placed influence gives SAE a country, or when the drop opens Asia for an intervention SAE needs. "No" wins when LIO's 2 points together would settle its Credibility or flip a country.
- **Points:** LIO 1.6.
- **History:** NATO invoked Article 5 of its founding treaty on 12 September 2001 and confirmed it on 2 October. Its radar planes then patrolled American skies. Russia shared intelligence and accepted US bases in Central Asia for the war in Afghanistan.
- **Theme:** alliances
- **Changed:** it was the same as the Maastricht Treaty (1 point, then 1 extra each time). Now SAE has a say, as it did in 2001.

### e2-lio-004 · ABM Treaty Withdrawal 2001 · LIO · Ops 2

- **Event:** Washington leaves the 1972 missile-defence treaty to build interceptors.
- **Design:** LIO takes a stronger play in a tenser world that SAE answers, or a smaller one in a calmer world.
- **Playable:** `ask lio "Leave the treaty?" -> v; if yes v { if played lio { escalate +1 }; spend lio 3; on turnEnd { spend sae 1 } } else { spend lio 2; escalate -1 }`
- **Card text:** LIO chooses whether to leave the treaty. Yes: Escalation rises by 1 if LIO plays this, LIO gets 3 points to use on one action, and at the end of the turn, SAE gets 1 point for placing influence. No: LIO gets 2 points to use on one action, and Escalation drops by 1.
- **The choice (LIO):** leave +2.65 (3.5, less 0.85); stay +2.5. On the boards, as a lead card: yes 27-46%, no 42-48%; as a later play: yes 46-52%, no 33-42%. "Leave" wins when 3 points do what 2 can't. "Stay" wins when a drop opens a region, or on an era's last turn, when SAE's point lands just before the regions score. If LIO plays it itself at Escalation 5, leaving is a crisis, so it stays.
- **Points:** LIO 2.6.
- **History:** The United States gave notice on 13 December 2001 that it would leave the 1972 Anti-Ballistic Missile Treaty, and left on 13 June 2002. A day later Russia said it was no longer bound by the START II arms treaty.
- **Theme:** arms
- **Changed:** both answers used to come to about the same small gain, and leaving also raised Escalation, so it leaned "no". Staying now calms the world, both answers are worth more, and Escalation rises only when LIO plays the card itself: LIO's answer can't hand SAE a crisis.

### e2-lio-006 · Libya Disarms 2003 · LIO · Ops 2

- **Event:** Tripoli gives up its secret weapons, and the files hold bomb plans partly written in Chinese.
- **Design:** LIO cashes in a peaceful win. SAE opens its books, or stays silent and lets LIO build on the find.
- **Playable:** `influence lio +1 in libya; spend lio 1; ask sae "Open the books?" -> v; if yes v { show sae } else { spend lio 1 place only }`
- **Card text:** LIO adds 1 influence in Libya and gets 1 point to use. Then SAE chooses whether to open its books. Yes: LIO sees SAE's hand. No: LIO gets 1 point for placing influence.
- **The choice (SAE):** yes -0.5; no -0.85. On the boards, as a lead card: yes 48-50%, no 31-33%; as a later play: yes 35%, no 48%. "Yes" wins when SAE's hand hides nothing that matters, or when one more influence would give LIO a country. "No" wins when one more influence does little, or when SAE holds a card it must keep secret.
- **Points:** LIO 2.9 (0.75 + 1.5 + 0.7).
- **History:** On 19 December 2003 Libya announced that it would give up its nuclear, chemical and long-range missile programmes. Libya handed over files with bomb designs, partly in Chinese, from a Pakistani scientist's smuggling network.
- **Theme:** arms, sanctions
- **Changed:** it was a plain 2 points and a drop in Escalation. Now it acts on Libya, and SAE has a choice between a secret and a point.

### e2-lio-007 · Big Bang Enlargement 2004 · LIO · Ops 4 · once-only

- **Event:** Seven states join NATO and ten join the European Union within five weeks.
- **Design:** LIO's biggest event of the era: the border moves east overnight, and LIO decides where to press on.
- **Playable:** `influence lio +3 in estonia; if has "union founded" { spend lio 4 in countries(poland, belarus, ukraine) place only } else { spend lio 3 in countries(poland, belarus, ukraine) place only }; once-only`
- **Card text:** LIO adds 3 influence in Estonia. Then LIO gets 3 points (4 if Union founded is lasting) for placing influence in Poland, Belarus and Ukraine only. The card leaves the game after its event.
- **Points:** LIO 5.1 (2.25 + 2.4 + 0.4 for the tag), whoever plays it. The 3 influence take Estonia on every board, and Estonia opens Poland and Belarus next door.
- **History:** Seven countries, Estonia, Latvia and Lithuania among them, joined NATO on 29 March 2004. Ten countries, including the same three and Poland, joined the European Union on 1 May 2004. Its border now ran along Belarus and Ukraine.
- **Theme:** alliances
- **Changed:** acts on Estonia and its neighbours instead of giving 3 points anywhere. It still reads the Maastricht Treaty's tag.

### e2-lio-008 · Smartphones and Social Networks 2007 · LIO · Ops 2

- **Event:** The internet moves into everyone's pocket, and everyone starts posting.
- **Design:** The platforms are LIO's. SAE can let them in: both sides gain from them, but LIO reads along.
- **Playable:** `spend lio 2; ask sae "Let the platforms in?" -> v; if yes v { show sae; spend lio 1; spend sae 1 }`
- **Card text:** LIO gets 2 points to use on one action. Then SAE chooses whether to let the platforms in. Yes: LIO sees SAE's hand, then each side gets 1 point to use, LIO first. No: nothing more happens.
- **The choice (SAE):** yes -0.5 (1.5 each, less the secret); no 0. On the boards, as a lead card: yes 50-52%, no 42-44%; as a later play: yes 46-58%, no 38-40%. "Yes" wins when SAE's one point, played last, takes or flips something. "No" wins when LIO's one point would, or when SAE's hand must stay secret.
- **Points:** LIO 2.8.
- **History:** The first iPhone went on sale on 29 June 2007, and social networks grew into the hundreds of millions in the years that followed. China blocked Facebook and Twitter in 2009.
- **Theme:** technology, information
- **Changed:** the extra points used to come whatever SAE wanted, and helped whoever had more plays left, as on First Crew on the ISS. Now SAE decides, and pays with its secrets.

### e2-lio-010 · PEPFAR 2003 · LIO · Ops 2

- **Event:** A 15-billion-dollar US programme puts millions of people with HIV on treatment.
- **Design:** The aid wins LIO friends in Africa. SAE joins the effort, which does more good for everyone, or leaves LIO all the credit.
- **Playable:** `influence lio +1 in nigeria; influence lio +1 in rwanda; ask sae "Join the effort?" -> v; if yes v { spend lio 1 place only; escalate -1 } else { score lio +1 }`
- **Card text:** LIO adds 1 influence in Nigeria and 1 in Rwanda. Then SAE chooses whether to join the effort. Yes: LIO gets 1 point for placing influence, and Escalation drops by 1. No: the score moves 1 towards LIO.
- **The choice (SAE):** yes -0.85; no -1. On the boards, as a lead card: yes 4-60%, no 21-65%; as a later play: yes 4-60%, no 21-65%. "Yes" wins when LIO has nothing to take with one influence, when the score is tight, or when the drop opens a region for SAE. "No" wins when LIO's one influence would take a country, or while the score is far from the end.
- **Points:** LIO 2.7 (1.75 + 0.95).
- **History:** The US President's Emergency Plan for AIDS Relief was announced on 28 January 2003 with 15 billion dollars over five years, mainly for Africa. Nigeria and Rwanda were among its first focus countries. By the programme's own estimate it has saved about 25 million lives.
- **Theme:** pandemics
- **Changed:** acts on Nigeria and Rwanda, as the card is about Africa. Matching the aid used to be much the better answer; the two are now close.

### e2-lio-011 · Cedar Revolution 2005 · LIO · Ops 2

- **Event:** A million Lebanese march, and Syrian troops leave after 29 years.
- **Design:** LIO wins Lebanon. SAE fights for it on a draw that can cost it Syria too, or takes its troops home.
- **Playable:** `influence lio +2 in lebanon; spend lio 1; ask sae "Back the old order?" -> v; if yes v { draw sae -> d; if d >= 4 { influence sae +2 in lebanon } else { influence lio +2 in syria } } else { escalate -1 }`
- **Card text:** LIO adds 2 influence in Lebanon and gets 1 point to use. Then SAE chooses whether to back the old order. No: Escalation drops by 1. Yes: draw from SAE's deck. 4 or more: SAE adds 2 influence in Lebanon. Otherwise: LIO adds 2 in Syria.
- **The choice (SAE):** yes +0.25 with a full deck (2 or -1.5, one in two), from -1.5 to +2 with what is left in it; no 0, and a calmer world. On the boards, as a lead card: yes 44%, no 13-19%; as a later play: yes 46%, no 10-17%. "Yes" wins when SAE's deck is high, or when Lebanon, a battleground, would decide the region. "No" wins when its high numbers are gone, or when a drop opens Asia for an intervention.
- **Points:** LIO 3.4 (2 + 1.5 - 0.1).
- **History:** A former prime minister was murdered in Beirut on 14 February 2005. A month later about a million people marched against Syria's hold on Lebanon, and the last Syrian troops left on 26 April.
- **Theme:** populism, proxy wars
- **Changed:** acts on Lebanon and Syria. Backing the old order was better by about 1.7 points; the two are now close.

### e2-lio-012 · Euro Cash 2002 · LIO · Ops 1

- **Event:** Twelve countries swap their notes and coins for the euro overnight.
- **Design:** A small gain that grows into a strong early play if the union was founded.
- **Playable:** `spend lio 1; if has "union founded" { on cardPlayed by lio (turn) { spend lio 1 } }`
- **Card text:** LIO gets 1 point to use. If Union founded is lasting: after each of LIO's later plays this turn (lead cards don't count), LIO gets 1 more point to use.
- **Points:** LIO 2.3: 1.5, and up to 3 more with the tag as a lead card, 1.5 more as LIO's first play.
- **History:** Euro notes and coins entered circulation on 1 January 2002 in twelve European Union countries with about 300 million people.
- **Theme:** finance
- **Changed:** the late point at the end of the turn goes out. The Maastricht Treaty's tag now matters much more.

### e2-lio-013 · India-US Nuclear Deal 2008 · LIO · Ops 3

- **Event:** Washington brings India in from the nuclear cold.
- **Design:** LIO wins a giant. SAE spoils it in India itself, or builds up its friend next door.
- **Playable:** `influence lio +3 in india; spend lio 3 in regions(east-south-asia); ask sae "Build reactors for Pakistan?" -> v; if yes v { influence sae +2 in pakistan } else { influence sae +2 in india; escalate -1 }`
- **Card text:** LIO adds 3 influence in India and gets 3 points to use on one action in East and South Asia. Then SAE chooses whether to build reactors for Pakistan. Yes: SAE adds 2 influence in Pakistan. No: SAE adds 2 influence in India, and Escalation drops by 1.
- **The choice (SAE):** 2 either way. On the boards, as a lead card: yes 21-23%, no 29%; as a later play: yes 25%, no 25-48%. "Yes" wins when Pakistan is open: 2 influence take it. "No" wins when India decides the region, as it breaks LIO's hold there, when Pakistan is settled, or when Asia should open again.
- **Points:** LIO 3.4 (3 + 2.4 - 2).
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
- **Playable:** `influence lio +1 in georgia; spend lio 3 in countries(georgia, ukraine, kyrgyzstan) place only; ask sae "Crack down?" -> v; if yes v { spend sae 3 in countries(georgia, ukraine, kyrgyzstan) place only; score lio +1 } else { spend sae 1 place only }`
- **Card text:** LIO adds 1 influence in Georgia, then gets 3 points for placing influence in Georgia, Ukraine and Kyrgyzstan only. SAE chooses whether to crack down. Yes: SAE gets 3 points to place in the same way, and the score moves 1 towards LIO. No: SAE gets 1 point for placing influence.
- **The choice (SAE):** yes +1.4 (2.4, less 1 of score), less where LIO now controls, as placing there costs double; no +0.85, anywhere SAE can reach. On the boards, as a lead card: yes 31-48%, no 23-52%; as a later play: yes 31-48%, no 23-52%. "Yes" wins when a country LIO took can still be tied up. "No" wins when LIO holds what it took, or when the score is tight.
- **Points:** LIO 2.3 (1 + 2.4 - 1.1).
- **History:** Disputed elections led to Georgia's Rose Revolution in November 2003, Ukraine's Orange Revolution between November 2004 and January 2005, and Kyrgyzstan's Tulip Revolution in March 2005. Moscow saw the West's hand in all three.
- **Theme:** populism
- **Why it is new:** the owner brought it back. All three countries are battlegrounds in Era 2. The influence in Georgia comes first because it also opens Ukraine next door, so LIO always has somewhere to place.

## SAE (11)

### e2-sae-001 · Invasion of Iraq 2003 · SAE · Ops 3

- **Event:** The coalition splits over a war sold on weapons that were not there.
- **Design:** LIO takes Iraq, and SAE gains nearly everywhere else. LIO can stake its good name on one informant's story.
- **Playable:** `influence lio +1 in iraq; escalate +1; if played lio { spend sae 2 } else { spend sae 3 }; marker "coalition fractures" lasting; ask lio "Trust the informant?" -> v; if yes v { draw lio -> d; if d >= 4 { spend lio 1 } else { score sae +2 } } else { spend sae 1 }`
- **Card text:** LIO adds 1 influence in Iraq. Escalation rises by 1. SAE gets 3 points to use (2 when LIO plays this). Lasting: Coalition fractures. LIO: trust the informant? No: SAE gets 1 point. Yes: draw from LIO's deck. 4 or more: LIO gets 1 point. If not: the score moves 2 to SAE.
- **The choice (LIO):** trust -0.25 with a full deck (+1.5 or -2, one in two), and it runs from -2 to +1.5 with what is left in the deck; no -1.5, certain. On the boards, as a lead card: yes 40-77%, no 13-44%; as a later play: yes 31-75%, no 15-52%. "Trust" wins when LIO's low numbers are out of its deck. "No" wins when its high ones are, or when 2 steps could lose the game.
- **Points:** SAE 3.4 (3.5 - 1 + 0.9), or 2.4 when LIO plays it.
- **History:** A US-led coalition invaded Iraq on 20 March 2003 and took Baghdad on 9 April. Claims of mobile weapons laboratories, shown to the UN Security Council that February, rested largely on one informant, code-named Curveball, who had made them up.
- **Theme:** proxy wars, information
- **Changed:** acts on Iraq and takes in Curveball, whose gamble leaned "no" by about 2 points. Abu Ghraib still reads its tag.

### e2-sae-003 · Olympic Summer 2008 · SAE · Ops 4 · once-only

- **Event:** Beijing opens the Games with 2,008 drummers, and the whole world watches.
- **Design:** SAE's biggest event of the era: prestige on the score at once, and when the turn ends, new friends everywhere.
- **Playable:** `score sae +1; if played lio { on turnEnd { spend sae 3 place only once per country } } else { on turnEnd { spend sae 4 place only once per country } }; once-only`
- **Card text:** The score moves 1 towards SAE. At the end of the turn, SAE gets 4 points (3 when LIO plays this) for placing influence, at most 1 in each country. The card leaves the game after its event.
- **Points:** SAE 4.4 (1 + 3.4), or 3.6 when LIO plays it. Strongest on an era's last turn, just before the regions score.
- **History:** The Beijing Olympics ran from 8 to 24 August 2008, with more than 200 teams. China won the most gold medals for the first time.
- **Theme:** information, alliances
- **Changed:** Beijing only: the war in Georgia has its own card now. The score move and the spread-out placing at the end of the turn are new. Handover of Hong Kong also moves the score, but its points come at once, for one action.

### e2-sae-004 · Estonian Cyberattacks 2007 · SAE · Ops 1

- **Event:** A row over a Soviet war memorial sets off a wave of attacks on a country's websites.
- **Design:** The attack leaves a mark, or it makes the target harder than before.
- **Playable:** `spend sae 1; draw sae -> d; if d >= 3 { influence sae +1 in estonia } else { influence lio +2 in estonia }`
- **Card text:** SAE gets 1 point to use. Then draw from SAE's deck (the World deck when LIO plays this). 3 or more: SAE adds 1 influence in Estonia. 2 or less: LIO adds 2 there.
- **Points:** SAE 1.5 (1.5 + 0.5 - 0.5).
- **History:** From 27 April 2007 Estonia's government, banks and media faced weeks of cyberattacks after the state moved a Soviet war memorial in Tallinn. A cyber defence centre for NATO allies opened there a year later.
- **Theme:** cyber
- **Changed:** acts on Estonia.

### e2-sae-005 · Litvinenko Poisoning 2006 · SAE · Ops 1

- **Event:** A former Russian officer dies of polonium in a London hospital.
- **Design:** LIO throws out the diplomats and slows SAE down, or keeps quiet and keeps the money flowing.
- **Playable:** `if has "Second Chechen War" { spend sae 3 } else { spend sae 2 }; ask lio "Expel diplomats?" -> v; if yes v { mod sae -1 min 1 (turn) } else { spend lio 1 place only }`
- **Card text:** SAE gets 2 points to use on one action (3 if Second Chechen War is lasting). Then LIO chooses whether to expel diplomats. Yes: SAE gets 1 point fewer each time it spends points this turn (never below 1). No: LIO gets 1 point for placing influence.
- **The choice (LIO):** expel +1.25 on a lead card, less with each SAE play gone, 0 after its last; no +0.85. On the boards, as a lead card: yes 63-67%, no 15-19%; as a later play: yes 38-67%, no 15-48%. As SAE's last play it is always "no", as nothing is left to slow down. "Expel" wins early in the turn, when SAE's big plays are still to come. "No" wins later, or when one influence takes something now.
- **Points:** SAE 1.5 without the tag, 2.5 with it; 2 on average.
- **History:** Alexander Litvinenko, a former Russian security officer and a critic of the war in Chechnya, fell ill in London on 1 November 2006 and died on 23 November. In 2021 the European Court of Human Rights found Russia responsible.
- **Theme:** gray zone, intelligence
- **Changed:** both answers used to come to about the same. Now it is timing. It reads the Second Chechen War, which he had written against.

### e2-sae-007 · North Korean Nuclear Test 2006 · SAE · Ops 2

- **Event:** Pyongyang sets off its first bomb. Nobody is sure how well it worked.
- **Design:** The North grows stronger either way. A clean blast shakes LIO's friends next door; a fizzle brings them closer.
- **Playable:** `if has "Korean Crisis" { influence sae +5 in north-korea } else { influence sae +4 in north-korea }; escalate +1; draw sae -> d; if d >= 4 { influence lio -1 in japan; influence sae +1 in south-korea }; if d <= 2 { influence lio +1 in japan; influence lio +1 in south-korea }`
- **Card text:** SAE adds 4 influence in North Korea (5 if Korean Crisis is lasting). Escalation rises by 1. Draw from SAE's deck (the World deck when LIO plays this). 4 or more: LIO loses 1 in Japan, and SAE adds 1 in South Korea. 3: nothing more. 2 or less: LIO adds 1 in each.
- **Points:** SAE 4.6 (4 + 0.5 for the tag + 0.1) on paper, but only 1.0 to 1.3 on the boards: it takes one country, and Escalation rises. North Korea has a stability of 4, so 4 influence take it at once.
- **History:** North Korea announced in January 2003 that it was leaving the Non-Proliferation Treaty, and tested its first nuclear bomb on 9 October 2006. The blast was small, under a kiloton by most estimates.
- **Theme:** arms
- **Changed:** acts on North Korea, Japan and South Korea. It reads the Korean Nuclear Crisis: a North that got no deal in 1994 is further along.

### e2-sae-008 · Pink Tide 2005 · SAE · Ops 2

- **Event:** From Caracas to Brasília the left wins, and cheap Venezuelan oil buys friends.
- **Design:** SAE steps into LIO's back yard, and LIO has until the end of the turn to answer.
- **Playable:** `influence sae +2 in venezuela; influence sae +1 in brazil; influence sae +1 in cuba; on turnEnd { spend lio 1 in regions(americas) place only }`
- **Card text:** SAE adds 2 influence in Venezuela, 1 in Brazil and 1 in Cuba. At the end of the turn, LIO gets 1 point for placing influence in the Americas.
- **Points:** SAE 3 (3.75 - 0.8).
- **History:** Left-wing presidents took office in Venezuela in 1999 and Brazil in 2003, and more followed. Venezuela founded Petrocaribe on 29 June 2005 to sell its neighbours oil on easy terms. That November the US plan for a free-trade area of the Americas stalled at a summit in Argentina.
- **Theme:** energy, populism
- **Changed:** Petrocaribe, widened to Latin America's turn to the left and renamed. Acts on Venezuela, Brazil and Cuba.

### e2-sae-011 · Munich Speech 2007 · SAE · Ops 2

- **Event:** Russia's president tells the West that its time as the only superpower is over.
- **Design:** LIO takes the warning seriously, and Moscow has won respect; or it shrugs, and SAE acts at once.
- **Playable:** `if has "Kosovo War" { spend sae 2 place only } else { spend sae 1 place only }; ask lio "Heed the warning?" -> v; if yes v { score sae +1 } else { spend sae 1 }`
- **Card text:** SAE gets 1 point for placing influence (2 if Kosovo War is lasting). Then LIO chooses whether to heed the warning. Yes: the score moves 1 towards SAE. No: SAE gets 1 point to use.
- **The choice (LIO):** heed -1; shrug -1.5. On the boards, as a lead card: yes 52-79%, no 8-38%; as a later play: yes 52-79%, no 8-38%. "Heed" wins when SAE's point would take or flip a country. "Shrug" wins when the score is tight, or when one point has nothing big to do.
- **Points:** SAE 2.1, and 0.85 more with the tag; 2.5 on average.
- **History:** At the Munich Security Conference on 10 February 2007 Russia's president attacked a world with "one master" and NATO's growth to the east. Many now see the speech as a turning point.
- **Theme:** information, alliances
- **Changed:** Ops 1 to 2. It was 1 extra point for the whole turn, which gave nothing as SAE's last play. Now it is worth the same all turn long, and LIO has a choice. It reads the Kosovo War, one of Moscow's grievances.

### e2-sae-012 · Abu Ghraib 2004 · SAE · Ops 2

- **Event:** Photographs from an Iraqi prison undercut the liberators' story.
- **Design:** LIO's good name pays, and so does its hold on Iraq.
- **Playable:** `score sae +1; influence sae +1 in iraq; if has "coalition fractures" { influence lio -1 in iraq }`
- **Card text:** The score moves 1 towards SAE. SAE adds 1 influence in Iraq. If Coalition fractures is lasting, LIO also loses 1 influence there.
- **Points:** SAE 2.3 (1 + 1 + 0.25).
- **History:** Photographs of US soldiers abusing prisoners at Abu Ghraib prison in Iraq were broadcast on 28 April 2004. Eleven soldiers were convicted, and the pictures did lasting harm to the standing of the United States.
- **Theme:** information
- **Changed:** the score and Iraq, instead of points and 1 fewer for LIO.

### e2-sae-013 · Chinese Anti-Satellite Test 2007 · SAE · Ops 2

- **Event:** A missile shatters an old weather satellite and fills an orbit with debris.
- **Design:** A show of strength, and then a mess that slows everybody. SAE wants it after its big play, or before LIO's.
- **Playable:** `spend sae 2; mod both -1 min 1 (turn)`
- **Card text:** SAE gets 2 points to use on one action. Then each side gets 1 point fewer each time it spends points this turn (never below 1).
- **Points:** SAE 2.5. The debris is even on a lead card; after that it hurts whoever still has the bigger plays to make.
- **History:** On 11 January 2007 China destroyed one of its own old weather satellites with a missile, leaving more than 3,000 pieces of debris big enough to track. It confirmed the test on 23 January.
- **Theme:** space
- **Changed:** no draw any more, and the debris now hits both sides. It doesn't raise Escalation: too many of SAE's cards did.
- **The tech race, left out:** the test could move the tech race marker 1 towards SAE instead (`moveTechRace`). It would fit the first step, Networks and Orbit, but one move is worth anything from 1 to 8 points by where the marker stands, which is too much for an Ops 2 card. It would also need a new engine step, its display and the AI's judgement of it, about one small build of its own.

### e2-sae-014 · Russia-Georgia War 2008 · SAE · Ops 3 · new

- **Event:** Five days of war, while the world watches the Olympics.
- **Design:** SAE rolls into Georgia. LIO stands by a friend, or draws its line further west.
- **Playable:** `influence lio -1 in georgia; influence sae +2 in georgia; if has "Second Chechen War" { spend sae 3 } else { if has "precedent set" { spend sae 3 } else { spend sae 2 } }; ask lio "Stand by Georgia?" -> v; if yes v { influence lio +2 in georgia } else { influence lio +1 in poland }`
- **Card text:** LIO loses 1 influence in Georgia, and SAE adds 2. SAE gets 2 points to use on one action (3 if Second Chechen War or Precedent set is lasting). Then LIO chooses whether to stand by Georgia. Yes: LIO adds 2 influence there. No: LIO adds 1 in Poland.
- **The choice (LIO):** yes +2, but often wasted where SAE already holds Georgia fast; no +1. On the boards, as a lead card: yes 25-27%, no 17-50%; as a later play: yes 25-27%, no 17-52%. "Yes" wins when 2 more keep SAE from controlling Georgia. "No" wins when Georgia is lost anyway, or when LIO already stands in Poland (NATO Enlargement) and 1 more takes it.
- **Points:** SAE 4.3 (0.7 + 2 + 2.5 + 0.6 for the tags - 1.5).
- **History:** After fighting around South Ossetia, Georgian forces shelled Tskhinvali, the region's main town, on the night of 7 August 2008, and Russian forces invaded Georgia. France brokered a ceasefire on 12 August. Russia then recognised two breakaway regions as states, pointing to Kosovo. Poland agreed to host US missile interceptors that same month.
- **Theme:** proxy wars
- **Why it is new:** the owner asked for it. The Olympic card used to tell this war in half a line.

### e2-sae-015 · China Goes to Africa 2006 · SAE · Ops 2 · new

- **Event:** Forty-eight African states come to Beijing, which offers billions in loans and asks few questions.
- **Design:** LIO joins the bidding and the two split Africa's prizes, or stays out and uses the money elsewhere.
- **Playable:** `influence sae +2 in nigeria; influence sae +2 in south-africa; ask lio "Match the offer?" -> v; if yes v { influence lio +2 in nigeria; influence sae +1 in south-africa } else { spend lio 1 place only }`
- **Card text:** SAE adds 2 influence in Nigeria and 2 in South Africa. Then LIO chooses whether to match the offer. Yes: LIO adds 2 influence in Nigeria, and SAE adds 1 more in South Africa. No: LIO gets 1 point for placing influence.
- **The choice (LIO):** yes +1 (2, less 1), but SAE then takes an open South Africa; no +0.85, anywhere LIO can reach. On the boards, as a lead card: yes 17%, no 50%; as a later play: yes 17%, no 50%. "Yes" wins when Nigeria is the prize LIO needs, or when LIO already stands in South Africa, so that 3 don't take it. "No" wins when South Africa must stay open, or when Nigeria is settled.
- **Points:** SAE 3.1 (4 - 0.9).
- **History:** China hosted 48 African states at a summit in Beijing on 4 and 5 November 2006 and promised to double its aid and lend 5 billion dollars. Chinese firms bought into Nigeria's oil, and South Africa sold China minerals.
- **Theme:** finance, energy
- **Why it is new:** Nigeria and South Africa are battlegrounds in every era, and no Era 2 card of SAE's acted on them.

## Neutral (7)

A neutral card gives both sides the same chance, or comes out near 0. Playing one for its points means its event does not
happen, so a neutral event is seen most on a card with few Ops.

### e2-neu-001 · China Joins the WTO 2001 · neutral · Ops 3

- **Event:** The world's factory enters the trade club.
- **Design:** SAE gains from trade whatever LIO does. LIO opens its market wide for a big play now, or keeps its guard up.
- **Playable:** `spend sae 2; ask lio "Grant permanent normal trade?" -> v; if yes v { spend lio 3; spend sae 1 place only } else { spend lio 2 }`
- **Card text:** SAE gets 2 points to use on one action. Then LIO chooses whether to grant permanent normal trade. Yes: LIO gets 3 points to use on one action, then SAE gets 1 point for placing influence. No: LIO gets 2 points to use on one action.
- **The choice (LIO):** yes +2.65 (3.5, less 0.85); no +2.5. On the boards, as a lead card: yes 50-54%, no 31-38%; as a later play: yes 56-63%, no 27-33%. "Yes" wins when 3 points together do what 2 can't: a country of stability 3, or a rival's country taken back. "No" wins when 2 are enough, or when SAE's one influence would take something.
- **Points:** even (LIO 0.1).
- **History:** China became the 143rd member of the World Trade Organization on 11 December 2001. The United States had voted in 2000 to give it permanent normal trade relations. China's exports grew about fivefold by 2008.
- **Theme:** supply chains, finance
- **Changed:** granting normal trade used to be worse by 0.6 to 1.5 points. The two answers are now close, and there is no draw. It has the outline of ABM Treaty Withdrawal, but here SAE's gain comes at once, and Escalation plays no part.

### e2-neu-003 · SARS 2003 · neutral · Ops 1

- **Event:** A new virus spreads from southern China while officials stay quiet.
- **Design:** Come clean for a sure point, or hide it and keep going at full speed, if it doesn't leak.
- **Playable:** `ask both "Hide the outbreak?" -> v; draw player -> d; if d >= 4 { if yes v[lio] { spend sae 2 }; if yes v[sae] { spend lio 2 } }; if yes v[lio] { mod lio +1 (turn) } else { spend lio 1 }; if yes v[sae] { mod sae +1 (turn) } else { spend sae 1 }`
- **Card text:** Both sides secretly choose whether to hide the outbreak. Draw from the playing side's deck. 4 or more: the rival of a side that hid it gets 2 points to use on one action. Then a side that hid it gets 1 extra point each time it spends this turn. A side that didn't gets 1 point.
- **The choice (both):** hide: 1 extra on each of the turn's later spends, less an even chance of 2 points for the rival; report: 1 point, certain. On the boards, as a lead card, hiding is best whatever the rival does on 38-50%, reporting on 27-35%. Later a side with one play left mostly reports (73-81%), and one with two mostly hides (58-63%). "Hide" wins with two plays to come, or when the deck's high numbers are gone. "Report" wins later in the turn, and on a side's last play it is better on 85-100%.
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
- **The choice (SAE):** ride 0 with a full deck (+3.5 or -3.5, one in two), and from -1.75 to +1.75 with what is left in it; no 0. On the boards, as a lead card: yes 35-52%, no 38-48%; as a later play: yes 29-38%, no 52-63%. "Ride" wins when the deck is high. "No" wins when it is low, or when 3 points would let LIO break SAE's hold on a region.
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

  | LIO \ SAE  | presses on                | holds back           |
  | ---------- | ------------------------- | -------------------- |
  | presses on | +1 (caught in the act)    | -1.5 (a false alarm) |
  | holds back | -2 (the site is finished) | +1 (a deal)          |

  Neither side has a best answer: each wants to guess the other. LIO wants to match SAE, and SAE wants to differ.

- **Points:** even on the boards, where the right answer always depends on the rival's. The yardstick gives SAE 0.4.
- **History:** An Iranian opposition group exposed the secret enrichment site at Natanz in August 2002. Iran agreed with Britain, France and Germany to pause in October 2003, and started again in 2006. The UN Security Council's first sanctions followed in December 2006.
- **Theme:** arms
- **Changed:** acts on Iran, which had no card, and is now a contest of nerves. Stuxnet still reads its tag.

### e2-neu-007 · Kosovo Declares Independence 2008 · neutral · Ops 2

- **Event:** Europe's newest state is a precedent that both sides will quote.
- **Design:** LIO recognises it and gains now, but SAE wins Serbia over and gets a precedent to use later.
- **Playable:** `spend sae 1; ask lio "Recognise it?" -> v; if yes v { spend lio 2; influence sae +2 in serbia; marker "precedent set" lasting } else { influence lio +1 in serbia; spend lio 1 place only }`
- **Card text:** SAE gets 1 point to use. Then LIO chooses whether to recognise it. Yes: LIO gets 2 points to use on one action, and SAE adds 2 influence in Serbia. Lasting: Precedent set. No: LIO adds 1 influence in Serbia and gets 1 point for placing influence.
- **The choice (LIO):** yes +1 (2.5, less 1.5), and the tag helps SAE with two later cards; no +1.6 (0.75 + 0.85). On the boards, as a lead card: yes 52-67%, no 17-27%; as a later play: yes 48-60%, no 21-35%. "Yes" wins when 2 points together flip a country, or when Serbia is lost or settled anyway. "No" wins when Serbia is closely fought, or when the Russia-Georgia War or Annexation of Crimea is still to come.
- **Points:** even (SAE 0.2).
- **History:** Kosovo declared independence from Serbia on 17 February 2008. The United States and most EU states recognised it; Serbia and Russia did not. Russia quoted it over Georgia that summer and over Crimea in 2014.
- **Theme:** alliances, gray zone
- **Changed:** acts on Serbia, and has a choice. The precedent is now set only when LIO recognises Kosovo.

### e2-neu-009 · Mumbai Attacks 2008 · neutral · Ops 2 · new

- **Event:** Ten gunmen hold a city hostage for three days, and two nuclear powers stand at the edge of war.
- **Design:** Someone has to talk Pakistan and India down. An envoy costs a side its plans elsewhere, and only two envoys together calm the crisis. Nobody gains from the attack itself.
- **Playable:** `ask both "Send an envoy?" -> v; if yes v[lio] { if yes v[sae] { escalate -1 } }; if yes v[lio] { influence lio +2 in pakistan } else { spend lio 1 in regions(americas, europe, eastern-europe-central-asia, middle-east-north-africa, sub-saharan-africa) }; if yes v[sae] { influence sae +2 in pakistan } else { spend sae 1 in regions(americas, europe, eastern-europe-central-asia, middle-east-north-africa, sub-saharan-africa) }`
- **Card text:** Both sides secretly choose whether to send an envoy to Pakistan. If both do, Escalation drops by 1. Then, LIO first, a side that sent one adds 2 influence there. A side that didn't gets 1 point to use outside East and South Asia.
- **The choice (both), what happens:**

  | LIO \ SAE | envoy                                                           | no envoy                                  |
  | --------- | --------------------------------------------------------------- | ----------------------------------------- |
  | envoy     | +2 each in Pakistan, and nobody takes it if it was open; calmer | LIO +2 in Pakistan; SAE 1 point elsewhere |
  | no envoy  | LIO 1 point elsewhere; SAE +2 in Pakistan                       | 1 point each elsewhere                    |

  On the boards an envoy is best whatever the rival does on 19-29% for LIO and 2-13% for SAE, staying out on 31-60% and 60-69%, and on the rest it depends on the rival. SAE stays out more often because it already holds Pakistan on many boards after September 11. An envoy wins when Pakistan is open or would decide the region: alone, 2 influence take it, and against a rival's envoy they keep it open. Staying out wins when Pakistan is settled, or when 1 point takes or flips a country elsewhere.

- **Points:** even.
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

## September 11 2001: the event that starts Era 2

**The owner, in chat on 24 December 2026:** "September 11 should probably always happen when Era 2 starts". So it is no
longer a card that a side may or may not draw. The approval of the era the same day confirmed it, with who places first and
when it happens.

- **Event:** Four hijacked airliners, nearly three thousand dead, and a war on terror that shapes the next twenty years.
- **Design:** For a moment the world stands together. Then both powers turn to the same few countries at once. Nobody plays it, so nobody profits from the attack.
- **Playable:** `escalate -1; influence lio +1 in afghanistan; influence sae +1 in afghanistan; if has "Embassy Bombings" { spend behind 4 in countries(afghanistan, pakistan, iraq, saudi-arabia) place only; spend ahead 4 in countries(afghanistan, pakistan, iraq, saudi-arabia) place only } else { spend behind 3 in countries(afghanistan, pakistan, iraq, saudi-arabia) place only; spend ahead 3 in countries(afghanistan, pakistan, iraq, saudi-arabia) place only }`
- **Event text:** Era 2 starts. Escalation drops by 1, and each side adds 1 influence in Afghanistan. Then each side, the one behind on the score first (SAE if level), gets 3 points (4 if Embassy Bombings is lasting) for placing influence in Afghanistan, Pakistan, Iraq and Saudi Arabia only.
- **History:** On 11 September 2001 al-Qaeda hijackers crashed airliners into the World Trade Center in New York and the Pentagon near Washington; a fourth came down in a field in Pennsylvania. 2,977 people were killed. Within a month the United States was at war in Afghanistan. In 2003 it invaded Iraq, which had no part in the attacks.
- **Theme:** proxy wars, alliances
- **Number:** it keeps e2-neu-002, but has no side and no Ops.

### The rule, as a player reads it

> **When Era 2 starts.** At the start of turn 4, shuffle Era 2's cards into the draw pile and fill both hands. Then
> September 11 happens: do what it says before you pick your lead cards. The side behind on the score places its points
> first. If the score is level, SAE does. Points a side can't place are lost. Nobody plays September 11. It is never in a hand or in the deck, and it happens once. A game
> that ends before Era 2 never has it.

- **When exactly:** after Era 1's last scoring, once the new cards are in and both hands are full, and before the lead cards.
- **Who places first:** the side behind on the score. With the score level it is the rule for two lead cards of equal Ops
  ([core-loop.md](../core-loop.md), "A turn", step 4): LIO on odd turns and SAE on even ones, so SAE on turn 4. Going first
  is worth something: that side can take Pakistan, and the other then pays double there.
- **Nowhere to place:** that can't happen here. Each side has just got 1 influence in Afghanistan, and placing there costs
  2 points at most. Without that influence, LIO reached none of the four countries on 8 of the 48 boards.
- **The free game** is Era 1 only, so it never reaches the event.
- **How it is shown:** first the era's title, The Shock, as today. Then September 11 appears large for both players at the
  same time, with its text and history, and the map shows whose turn it is to place. It is in the log. The Codex lists it
  under Era 2, marked "Happens when Era 2 starts" instead of a side and Ops. So both players can see it coming, and may
  prepare in turn 3.

### Is it even?

Yes, over many games. In a single game it helps the side that is behind. Tested on 48 boards of turn 4, half of them from new
games. A player may look ahead or not when going first, so both were tried:

| Gain for LIO, in points                           | First side doesn't look ahead | First side foresees the reply |
| ------------------------------------------------- | ----------------------------- | ----------------------------- |
| **The side behind first, 3 points each**          | -0.1                          | 0.0                           |
| **The side behind first, 4 points each (tag)**    | 0.0                           | +0.1                          |
| only the 17 boards with LIO behind, 3 points each | +0.1                          | +0.5                          |
| only the 17 boards with LIO behind, 4 points each | +0.2 to +0.4                  | +0.7 to +0.8                  |
| only the 31 boards with SAE first, 3 points each  | -0.3 to -0.2                  | -0.4 to -0.3                  |
| only the 31 boards with SAE first, 4 points each  | -0.3 to -0.1                  | -0.3 to -0.2                  |
| SAE always first, 3 points each (not chosen)      | -0.2 to -0.1                  | -0.3 to -0.2                  |
| SAE always first, 4 points each (not chosen)      | -0.2 to 0.0                   | -0.2                          |
| LIO always first, 3 points each (not chosen)      | 0.0                           | +0.4 to +0.5                  |
| LIO always first, 4 points each (not chosen)      | +0.1 to +0.3                  | +0.7 to +0.8                  |

- **The approved order is the most even of the three on average:** within 0.1 of a point.
- **The known cost:** when LIO is behind, going first gives it up to 0.5 of a point, or 0.8 with the Embassy Bombings. When
  SAE is behind, going first gives it about 0.3. The owner was told LIO's figures before choosing.
- **On these boards SAE was behind on 30, LIO on 17, and one was level.** They come from today's deck, where LIO tends to lead
  after Era 1. With the new Era 1 cards the split can change, and the average
  then moves towards the rows for LIO behind or for SAE first.
- **Both sides always have somewhere to place,** on every board.
- The drop in Escalation isn't in these figures. It opens East and South Asia to both sides.

### Its links

- **Embassy Bombings** (Era 1) raises the 3 points to 4, for both sides.
- **No card reads September 11,** in Era 2 or in today's Era 3. It happens in every game that gets there, so a Lasting tag
  would tell a card nothing. Fall of the Taliban, Invasion of Iraq and Mumbai Attacks follow it in the same countries.
- **Once only by its nature:** it is no card and happens once, so it needs no once-only flag
  ([overhaul.md](overhaul.md), answer 8).

### What the owner chose between

1. **Who places first?** The side behind on the score. The draft had recommended SAE always, which is a little less even on
   average but never gives LIO the stronger first place.
2. **Before or after the hands are filled?** After, as recommended: each side places knowing its new cards, and the lead
   cards follow at once.

### What it does to a deck of 29 cards

- **Hands:** nothing. Both sides still fill up to 8 cards.
- **Neutral cards:** 7 instead of 8, with 13 Ops instead of 15. LIO and SAE keep 11 cards each.
- **How often a card is seen:** the pile at turn 4 is 30 cards instead of 31 (29, and the 1 left from Era 1). So an Era 2 card
  reaches a hand in its own era in 40% of games instead of 39%.
- **The reshuffle:** still none. The base game deals 70 of its 89 cards, so 19 are left instead of 20. The 1991 to 2027 game
  deals 76 of 95. The test game (hands of 6, 3 plays) deals 84 of 89: only 5 are left, so extra plays from the tech race
  could empty the pile. The discards are then shuffled into a new one, as the rules already say.
- **No card is needed to fill the gap.** It would only make each of the others rarer.

### What has to be built

One small step, which also works for a later era:

- **Game data:** an era may name a start event. That event can't also be in a deck, and it can't use steps that need a
  player (`if played`, or a draw from the playing side's deck). The base game and the 1991 to 2027 game name September 11.
- **Engine:** the event's points go to the side behind on the score first, by the same rule as `leadTieFirst`. `startTurn`
  runs it after `enterEra` and the refill. The lead-card pick, also the one under Quantum Computing,
  waits until its points are placed.
- **App and computer player:** the screen above, the log and the Codex. The computer player places its points as it does for
  any card.
- **Tests and pages:** the recorded games change from turn 4 on. eras.md and core-loop.md get the rule.

## Points tally

The same yardstick on both decks, on paper. In today's deck the chooser is taken to pick the better answer, since most of
its choices have one; in the new deck the two answers are averaged.

| LIO                   | Today    | New      | SAE                         | Today    | New      |
| --------------------- | -------- | -------- | --------------------------- | -------- | -------- |
| Article 5 Invoked     | 3.5      | 1.6      | Invasion of Iraq            | 3.75     | 3.4      |
| ABM Treaty Withdrawal | 1.5      | 2.6      | Olympic Summer 2008         | 5.5      | 4.4      |
| Libya Disarms         | 2.5      | 2.9      | Estonian Cyberattacks       | 1.2      | 1.5      |
| Big Bang Enlargement  | 4.8      | 5.1      | Litvinenko Poisoning        | 0.85     | 2        |
| Smartphones           | 1.5      | 2.8      | North Korean Nuclear Test   | 1        | 4.6      |
| PEPFAR                | 1.25     | 2.7      | Pink Tide (Petrocaribe)     | 1.65     | 3        |
| Cedar Revolution      | 0        | 3.4      | Munich Speech               | 2        | 2.5      |
| Euro Cash             | 2.85     | 2.3      | Abu Ghraib                  | 3.25     | 2.3      |
| India-US Nuclear Deal | 2.25     | 3.4      | Chinese Anti-Satellite Test | 1.7      | 2.5      |
| Fall of the Taliban   | 3        | 3.3      | Russia-Georgia War          | -        | 4.3      |
| Colour Revolutions    | -        | 2.3      | China Goes to Africa        | -        | 3.1      |
| Ana Montes Unmasked   | 2.75     | out      | Peace Mission 2005          | 4.5      | out      |
|                       |          |          | Curveball                   | -1.5     | out      |
| **Total**             | **25.9** | **32.4** | **Total**                   | **23.9** | **33.6** |
| **Average of a card** | **2.4**  | **2.9**  | **Average of a card**       | **2.2**  | **3.1**  |

- **Era 1's approved cards** average 2.8 on the same yardstick, with 28.0 for LIO and 27.1 for SAE over 10 cards each.
- **On the boards,** in the three ways of counting, LIO's cards add up to 18.6, 17.8 and 17.2 points and SAE's to 16.8, 15.8
  and 14.3. So paper puts SAE slightly ahead and the boards LIO, each time by 0.3 of a point a card or less. That is no
  reason to change a card yet.
- **No neutral card leans to one side by design.** Oil at $147 leans to LIO by about half a point on the boards.
- A balance run has to confirm all this, and long runs wait until the rules are locked in.

## Where the cards act

| Region                          | Named countries                                               | Cards                                                                                               |
| ------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Eastern Europe and Central Asia | Georgia, Ukraine, Kyrgyzstan, Estonia, Belarus                | Colour Revolutions, Russia-Georgia War, Big Bang Enlargement, Estonian Cyberattacks                 |
| East and South Asia             | India, Pakistan, Afghanistan, North Korea, South Korea, Japan | India-US Nuclear Deal, Fall of the Taliban, Mumbai Attacks, September 11, North Korean Nuclear Test |
| Europe                          | Poland, Serbia                                                | Big Bang Enlargement, Kosovo Declares Independence, Russia-Georgia War                              |
| Middle East and North Africa    | Iraq, Iran, Lebanon, Syria, Saudi Arabia, Libya               | Invasion of Iraq, Abu Ghraib, Natanz Revealed, Cedar Revolution, Libya Disarms, September 11        |
| Sub-Saharan Africa              | Nigeria, South Africa, Rwanda                                 | China Goes to Africa, PEPFAR                                                                        |
| The Americas                    | Venezuela, Brazil, Cuba, Mexico                               | Pink Tide, Mexican Drug War                                                                         |

## Links between the eras

| Lasting tag         | Set by                                         | Read in Era 2 by                                  |
| ------------------- | ---------------------------------------------- | ------------------------------------------------- |
| Union founded       | Maastricht Treaty                              | Big Bang Enlargement, Euro Cash                   |
| Embassy Bombings    | Embassy Bombings                               | September 11, Fall of the Taliban                 |
| Kosovo War          | Kosovo War                                     | Munich Speech                                     |
| Second Chechen War  | Second Chechen War                             | Russia-Georgia War, Litvinenko Poisoning          |
| Korean Crisis       | Korean Nuclear Crisis (if LIO stands firm)     | North Korean Nuclear Test                         |
| Coalition fractures | Invasion of Iraq                               | Abu Ghraib                                        |
| Programme revealed  | Natanz Revealed                                | Stuxnet and Iran Nuclear Deal in Era 3            |
| Precedent set       | Kosovo Declares Independence (if LIO says yes) | Russia-Georgia War; Annexation of Crimea in Era 3 |

No tag is new from Era 2 to Era 3. Every card that reads a tag also works without it.
