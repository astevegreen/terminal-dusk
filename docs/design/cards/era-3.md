# Era 3 cards: 2008 to 2025 (the crash to today)

Part of the [deck plan](deck-plan.md). Notation, rules-text templates and the wish-list codes (W1-W8) are
defined there. Every card: LIO 11, SAE 12, neutral 8 (the plan had 13, 13 and 8; the owner removed the rest as not well known or significant enough, and their numbers stay unused; the owner then added October 7 and Gaza, Owner question 14, and three LIO cards, Owner question 52; the overhaul took Private Constellation out, whose story Defence of Kyiv takes in, took Ghost Stories out and added Libya 2011 and the Iran Nuclear Deal, took Rare Earth Squeeze out, whose magnets are now in Tariff Shock, and took Hypersonics on Parade out, adding South China Sea Islands and Coups in the Sahel), plus six optional roles-only "future" cards at the
end. Era string in JSON: `"era-3"` (future cards: `"future-early"` and `"future"`). Events from 2025 on name roles, not
people.

The card overhaul (owner, 24 Dec 2026, #1106) changed this era's cards. All 31 approved cards are built, each with the
overhaul's entry and a year in its name; [overhaul-era-3.md](overhaul-era-3.md) keeps the approval, the boards, the
yardstick and the points tally. The six new future cards are built too, at the end of this file.

## LIO (11)

### e3-lio-001 · Stuxnet 2010 · LIO · Ops 2

- **Event:** A computer worm wrecks Iranian centrifuges, and nobody admits writing it.
- **Design:** A gamble: the sabotage opens Iran to LIO, or the weapon escapes and everyone learns from it. A target exposed earlier is easier to hit.
- **Playable:** `draw lio -> d; if has "programme revealed" { add d +1 }; if d >= 3 { influence lio +3 in iran; spend lio 1 } else { spend sae 1 }`
- **Card text:** Draw from LIO's deck (the World deck when SAE plays this), adding 1 if Programme revealed is lasting. 3 or more: LIO adds 3 influence in Iran and gets 1 point to use. Otherwise: SAE gets 1 point to use.
- **Points:** LIO 2.7 (3 when it works, less 0.5 when it doesn't, and 0.2 for the tag). 3 influence take Iran when it is empty.
- **History:** The worm was discovered in June 2010. It had damaged centrifuges that enrich uranium at Iran's Natanz plant. No government has officially said that it made the worm.
- **Theme:** cyber · **Notion:** update `3fceb012942f8102880ce90256a71ff3`
- **Changed:** acts on Iran. The odds and the link to Natanz Revealed stay.

### e3-lio-002 · Neptune Spear 2011 · LIO · Ops 1

- **Event:** Helicopters cross into Pakistan at night, on what looks like an even chance.
- **Design:** LIO goes alone, an even gamble that can cost it Pakistan, or tells Pakistan first and builds trust there.
- **Playable:** `ask lio "Go in alone?" -> v; if yes v { draw lio -> d; if d >= 4 { score lio +1; spend lio 1 place only } else { influence sae +2 in pakistan } } else { influence lio +3 in pakistan }`
- **Card text:** LIO chooses whether to go in alone. Yes: draw from LIO's deck (the World deck when SAE plays this). 4 or more: the score moves 1 towards LIO, and LIO gets 1 point for placing influence. Otherwise: SAE adds 2 influence in Pakistan. No: LIO adds 3 influence in Pakistan.
- **The choice (LIO):** alone +0.2 (1.85 or -1.5); tell them +2.25. "Yes" wins when Pakistan is settled either way, or when the score matters more, as on turn 10. "No" wins when 3 influence take Pakistan. Boards: yes 26 to 47%, no 26 to 53%.
- **Points:** LIO 1.2.
- **History:** On 2 May 2011 US special forces raided a compound in Abbottabad, Pakistan, and killed the leader of al-Qaeda. Pakistan had not been told in advance, and its parliament condemned the raid.
- **Theme:** proxy wars, intelligence · **Notion:** update `3fceb012942f81cda0dcd8e4014b8076`
- **Changed:** it was a plain draw. Now LIO chooses the risk, and Pakistan is at stake.

### e3-lio-006 · Chip Chokepoint 2022 · LIO · Ops 3

- **Event:** Export rules cut China off from the most advanced chips and the machines that make them.
- **Design:** LIO goes alone for more points now, or shares the plan with its allies, who make the rules stick.
- **Playable:** `ask lio "Bring the allies in?" -> v; if yes v { spend lio 2 place only; score lio +1 } else { spend lio 3 }`
- **Card text:** LIO chooses whether to bring the allies in. Yes: LIO gets 2 points for placing influence, and the score moves 1 towards LIO. No: LIO gets 3 points to use on one action.
- **The choice (LIO):** allies +2.7 (1.7 and the score); alone +3.5. "Yes" wins when 2 influence do the job, or when the score is what LIO needs. "No" wins when only 3 points take a country, or when a strong intervention is open. Boards: yes 31 to 74%, no 15 to 46%.
- **Points:** LIO 3.1.
- **History:** On 7 October 2022 the United States limited sales to China of advanced chips and the tools to make them. The Netherlands and Japan, which make key machines, announced export controls of their own in 2023.
- **Theme:** AI and technology, supply chains · **Notion:** update `3fceb012942f8124ba44eea677565da7` (5G/Huawei row folded in)
- **Changed:** no draw. One answer now moves the score.

### e3-lio-009 · Nordic Accession 2023-24 · LIO · Ops 2

- **Event:** Finland and Sweden give up their long military non-alignment.
- **Design:** The alliance grows in the north. LIO secures Finland, or spends its goodwill on Turkey, whose vote it needs.
- **Playable:** `influence lio +2 in finland; ask lio "Meet Turkey's terms?" -> v; if yes v { influence lio +3 in turkey } else { influence lio +2 in finland; spend lio 1 place only }`
- **Card text:** LIO adds 2 influence in Finland. Then LIO chooses whether to meet Turkey's terms. Yes: LIO adds 3 influence in Turkey. No: LIO adds 2 more in Finland and gets 1 point for placing influence.
- **The choice (LIO):** Turkey +3; Finland +2.35. "Yes" takes Turkey, a battleground that stands empty today. "No" takes Finland at once, which counts most when LIO is behind in Europe. Boards: yes 47%, no 47 to 48%.
- **Points:** LIO 4.2 (1.5 + 2.7). High for its Ops on paper; the boards show under 2.
- **History:** Finland joined NATO on 4 April 2023. Sweden joined on 7 March 2024, after Turkey and Hungary had held up its entry. Turkey wanted action against Kurdish groups, and was allowed to buy American fighter jets days after its parliament said yes.
- **Theme:** alliances · **Notion:** update `3fceb012942f819d8ccbf17370554616`
- **Changed:** it was a plain 2 points. Now it acts on the map and has a choice.

### e3-lio-010 · AUKUS 2021 · LIO · Ops 1

- **Event:** Australia, the United Kingdom and the United States agree on nuclear submarines that Australia will not have until the 2030s.
- **Design:** Australia moves closer, France is insulted, and the pact pays later.
- **Playable:** `influence lio +2 in australia; influence lio -1 in france; on turnEnd { spend lio 2 in regions(east-south-asia) }`
- **Card text:** LIO adds 2 influence in Australia and loses 1 in France. At the end of the turn, LIO gets 2 points for placing influence in East and South Asia.
- **Points:** LIO 2.6 (1.5 - 0.3 + 1.4). The boards show 0.8 to 1.1: Australia itself is out of reach for a while.
- **History:** The three countries announced the pact on 15 September 2021. Australia dropped a large order for French submarines, and France called back its ambassadors from Washington and Canberra.
- **Theme:** alliances · **Notion:** update `3fceb012942f81939790c9643c53ad35`
- **Changed:** acts on Australia, Asia and France. It was 1 point now and 1 later anywhere.

### e3-lio-013 · Fall of the Assad Regime 2024 · LIO · Ops 2

- **Event:** Damascus falls in eleven days, and Russia's Mediterranean bases hang by a thread.
- **Design:** The answer to Syrian Intervention: it takes away what SAE built there. SAE moves its bases to Libya, or gives up on the region and turns elsewhere.
- **Playable:** `influence sae -3 in syria; influence lio +3 in syria; if has "proxy war" { spend lio 2 } else { spend lio 1 }; ask sae "Move the bases to Libya?" -> v; if yes v { influence sae +2 in libya } else { spend sae 1 place only }`
- **Card text:** SAE loses 3 influence in Syria (or all it has). LIO adds 3 there and gets 1 point to use (2 if Proxy war is lasting). Then SAE chooses whether to move its bases to Libya. Yes: SAE adds 2 influence in Libya. No: SAE gets 1 point for placing influence.
- **The choice (SAE):** Libya +2; elsewhere +0.85. "Yes" wins when the 2 take Libya or free it. "No" wins when Libya is settled and 1 influence changes a country somewhere else. Boards: yes 47 to 64%, no 17 to 46%.
- **Points:** LIO 3.85 (3 + 0.5 + 1.75 - 1.4). SAE has nothing in Syria on most of today's boards, so the 3 it loses count little until Syrian Intervention has been played.
- **History:** Rebel forces took Damascus on 8 December 2024, and Syria's president fled to Russia, ending more than fifty years of his family's rule. Russia moved military equipment out of Syria, part of it reportedly to Libya.
- **Theme:** proxy wars · **Notion:** update `3fceb012942f81af9c28e803d68d0ffa`
- **Changed:** acts on Syria and Libya, and SAE has a choice. It no longer makes SAE spend less.

### e3-lio-014 · Defence of Kyiv 2022 · LIO · Ops 4 · once-only

- **Event:** Armoured columns stall outside the capital, and a private satellite network keeps the country online.
- **Design:** LIO's biggest event of the era: the attack is thrown back, the world takes note, and help keeps coming. A hot card for SAE to hold.
- **Playable:** `influence sae -2 in ukraine; influence lio +2 in ukraine; score lio +1; on turnEnd { spend lio 1 }; once-only`
- **Card text:** SAE loses 2 influence in Ukraine (or all it has), and LIO adds 2 there. The score moves 1 towards LIO. At the end of the turn, LIO gets 1 point for placing influence. The card leaves the game after its event.
- **Points:** LIO 5.7 (1.85 + 2 + 1 + 0.85).
- **History:** Russian forces were stopped short of Kyiv in the weeks after 24 February 2022, and a convoy about 60 kilometres long stalled. By early April they had left the whole Kyiv region. A private satellite network, switched on within days, helped Ukraine stay online.
- **Theme:** proxy wars, alliances · **Notion:** create
- **Changed:** acts on Ukraine and the score, and takes in Private Constellation. It no longer makes SAE spend less.

### e3-lio-015 · Revolution of Dignity 2014 · LIO · Ops 2

- **Event:** Months of protest on Kyiv's Maidan end with the president fleeing to Russia.
- **Design:** Ukraine turns west. SAE saves what it can: the east of the country, or Crimea.
- **Playable:** `influence lio +3 in ukraine; spend lio 1; ask sae "Stir unrest in the east?" -> v; if yes v { influence sae +2 in ukraine } else { influence sae +2 in crimea }`
- **Card text:** LIO adds 3 influence in Ukraine and gets 1 point to use. Then SAE chooses whether to stir unrest in the east. Yes: SAE adds 2 influence in Ukraine. No: SAE adds 2 influence in Crimea.
- **The choice (SAE):** both +2. "Yes" wins when those 2 keep LIO from controlling Ukraine; "no" when they take or free Crimea, or when Ukraine is out of reach. Boards: yes 21 to 23%, no 39 to 51%.
- **Points:** LIO 2.5 (3 + 1.5 - 2).
- **History:** Protests began in Kyiv in November 2013, after the government dropped an agreement with the European Union. About 100 people were killed. Parliament removed the president on 22 February 2014. That spring armed groups backed by Russia seized towns in the east.
- **Theme:** populism, alliances · **Notion:** create
- **Changed:** acts on Ukraine and Crimea. SAE's draw is gone: it now picks a place.

### e3-lio-016 · Rise and Fall of the Caliphate 2014-19 · LIO · Ops 2

- **Event:** A self-declared caliphate takes Mosul, and falls nearly five years later.
- **Design:** The rise costs everyone ground, and the coalition wins it back. Arming the Kurdish forces wins Syria too, but offends Turkey.
- **Playable:** `influence lio -1 in iraq; influence sae -1 in iraq; influence lio +2 in iraq; ask lio "Arm the Kurdish forces?" -> v; if yes v { influence lio +3 in syria; influence sae +1 in turkey } else { spend lio 1 }; if has "proxy war" { influence sae +1 in syria }`
- **Card text:** Both sides lose 1 influence in Iraq, then LIO adds 2 there. LIO chooses whether to arm the Kurdish forces. Yes: LIO adds 3 influence in Syria, and SAE adds 1 in Turkey. No: LIO gets 1 point to use. Either way, if Proxy war is lasting, SAE adds 1 influence in Syria.
- **The choice (LIO):** arm +2 (3, less 1); don't +1.5. "Yes" wins when 3 influence take Syria, empty on most of today's boards. "No" wins when SAE is strong in Syria, or when LIO has a good target for the 1 point. Boards: yes 15 to 61%, no 19 to 76%. With Proxy war lasting, much the same.
- **Points:** LIO 3 (1.5 + 1.75 - 0.25).
- **History:** The Islamic State group took Mosul in June 2014 and declared a caliphate. A US-led coalition backed the forces that took back Mosul and Raqqa in 2017 and the group's last village, in Syria, on 23 March 2019. Turkey objected to arming the Kurdish fighters.
- **Theme:** proxy wars, alliances · **Notion:** create
- **Changed:** covers the rise as well as the fall, acts on Iraq, Syria and Turkey, and gives LIO a choice. The words "Either way" were added on 25 Dec 2026 (owner, in chat: "1").

### e3-lio-017 · Libya 2011 · LIO · Ops 2 · new

- **Event:** Seven months of air strikes help topple a dictator; the country then comes apart.
- **Design:** A quick win with a long cost: LIO stays and is blamed for it, or leaves and SAE moves in.
- **Playable:** `influence sae -1 in libya; influence lio +2 in libya; spend lio 1; ask lio "Stay to rebuild?" -> v; if yes v { score sae +1 } else { influence sae +3 in libya }`
- **Card text:** SAE loses 1 influence in Libya, and LIO adds 2 there and gets 1 point to use. Then LIO chooses whether to stay and rebuild. Yes: the score moves 1 towards SAE. No: SAE adds 3 influence in Libya.
- **The choice (LIO):** stay -1; leave -3 on paper, but less where LIO already stands strong in Libya or SAE would only waste influence. "Yes" wins when Libya decides the region. "No" wins when LIO can hold or spare Libya, or when SAE stands near its end of the track. Boards: yes 34 to 51%, no 49 to 66%.
- **Points:** LIO 1.9 (2 + 0.35 + 1.5 - 2).
- **History:** On 17 March 2011 the UN Security Council allowed force to protect Libya's civilians. NATO's air campaign ended on 31 October, days after rebels killed the country's ruler. A second civil war broke out in 2014, with Russia, Turkey and others taking sides.
- **Theme:** proxy wars · **Notion:** create
- **Why it is new:** the only card about the 2011 war. Libya Disarms in Era 2 is the peaceful win that this one follows.

### e3-lio-018 · Iran Nuclear Deal 2015 · LIO · Ops 3 · new

- **Event:** Iran limits its nuclear work and nuclear sanctions end; three years later Washington walks out.
- **Design:** The deal opens Iran and wins respect. LIO keeps to it, which calms the world and pays Iran's friends, or walks away for a quick point and loses its grip.
- **Playable:** `influence lio +3 in iran; if has "programme revealed" { influence lio +1 in iran }; score lio +1; ask lio "Keep the deal?" -> v; if yes v { escalate -1; spend sae 1 place only } else { influence sae +3 in iran; spend lio 1 place only }`
- **Card text:** LIO adds 3 influence in Iran (4 if Programme revealed is lasting), and the score moves 1 towards LIO. LIO chooses whether to keep the deal. Yes: Escalation drops by 1, and SAE gets 1 point for placing influence. No: SAE adds 3 influence in Iran, and LIO gets 1 point for placing.
- **The choice (LIO):** keep -0.85, and Iran stays LIO's; walk -2.15 (0.85, less 3). "Yes" wins when Iran is LIO's way into the region, or when a drop reopens Asia. "No" wins when SAE's 1 point would take a country, or when Iran is safe or lost either way. Boards: yes 30 to 63%, no 27 to 49%.
- **Points:** LIO 2.75 (3.25 + 1 - 1.5).
- **History:** Iran and six world powers agreed the deal on 14 July 2015: limits and inspections in return for an end to nuclear-related sanctions. The United States left it on 8 May 2018 and brought its sanctions back. From July 2019 Iran went past the limits step by step.
- **Theme:** arms, sanctions · **Notion:** create
- **Why it is new:** a second LIO card about Iran, a battleground that stands empty today, and a second reader for Natanz Revealed.

## SAE (12)

### e3-sae-001 · Global Financial Crisis 2008 · SAE · Ops 2

- **Event:** A Wall Street bank fails, and the Western model loses its shine.
- **Design:** The crisis hits Europe's biggest exporter as well as Wall Street, while China spends its way through.
- **Playable:** `score sae +1; influence lio -2 in germany; spend sae 1 place only`
- **Card text:** The score moves 1 towards SAE. LIO loses 2 influence in Germany (or all it has). SAE gets 1 point for placing influence.
- **Points:** SAE 2.85 (1 + 1 + 0.85).
- **History:** Lehman Brothers went bankrupt on 15 September 2008, the largest bankruptcy in US history. World trade shrank in 2009. China announced a spending plan of 4 trillion yuan in November 2008 and kept growing.
- **Theme:** finance · **Notion:** update `3fceb012942f81828b7bf865e8620d00`
- **Changed:** it was too weak: 1 point, and both sides spent 1 less. Now it moves the score and hits Europe.

### e3-sae-002 · Belt and Road 2013 · SAE · Ops 3

- **Event:** China lends the world its roads, ports and railways.
- **Design:** SAE spreads wide, and its loans buy a way in even where LIO is in control.
- **Playable:** `influence sae +1 in kazakhstan; spend sae 2 place only once per country flat cost`
- **Card text:** SAE adds 1 influence in Kazakhstan. Then SAE gets 2 points for placing influence, at most 1 in each country, at no added cost where LIO is in control.
- **Points:** SAE 2.8 (1 + 1.6 + 0.2). On the boards it is SAE's strongest event: 1 influence often breaks LIO's control of a country.
- **History:** China's leader announced the plan's overland half in Kazakhstan in September 2013 and its sea half in Indonesia a month later. In 2017 Sri Lanka leased its Chinese-built port of Hambantota to a Chinese company for 99 years; whether debt forced it to is disputed.
- **Theme:** supply chains, finance · **Notion:** update `3fceb012942f81478758f96150bc0d64` (Sri Lanka/Zambia row folded in)
- **Changed:** the only card that ignores the added cost anywhere on the map. LIO's choice is gone.

### e3-sae-003 · Annexation of Crimea 2014 · SAE · Ops 3

- **Event:** Soldiers without badges, a referendum held in weeks and a redrawn border.
- **Design:** One hard blow in one place, harder if a promise or a precedent from an earlier era can be used, with Ukraine itself next in line.
- **Playable:** `influence lio -1 in crimea; if has "hollow assurance" { influence sae +3 in crimea } else { if has "precedent set" { influence sae +3 in crimea } else { influence sae +2 in crimea } }; spend sae 2 in regions(eastern-europe-central-asia) place only`
- **Card text:** LIO loses 1 influence in Crimea, and SAE adds 2 there (3 if Hollow assurance or Precedent set is lasting). Then SAE gets 2 points for placing influence in Eastern Europe and Central Asia.
- **Points:** SAE 4.55 (0.7 + 2.25 + 1.6). SAE already holds Crimea on more than half the boards, so the 2 free points keep the card useful there.
- **History:** Russian forces took control of Crimea in late February 2014. After a referendum on 16 March Russia annexed it on 18 March. The UN General Assembly declared the referendum invalid, and the United States and the European Union imposed sanctions.
- **Theme:** gray-zone, proxy wars · **Notion:** update `3fceb012942f8126818be1c71b7818e1`
- **Changed:** acts on Crimea and the countries around it. It was 3 points anywhere, less 1 for LIO later. Budapest Memorandum and Kosovo Declares Independence still make it stronger.

### e3-sae-004 · Full-Scale Invasion 2022 · SAE · Ops 4 · once-only

- **Event:** The largest war in Europe since 1945 begins.
- **Design:** SAE breaks LIO's hold on Ukraine and picks where its army goes. LIO arms Ukraine, or strengthens its own side of the border. Best as a lead card.
- **Playable:** `escalate +1; influence lio -3 in ukraine; spend sae 4 in countries(ukraine, belarus, crimea) place only; ask lio "Send weapons?" -> v; if yes v { influence lio +1 in ukraine } else { spend lio 1 in regions(europe) place only }; once-only`
- **Card text:** Escalation rises by 1. LIO loses 3 influence in Ukraine (or all it has). SAE gets 4 points for placing influence in Ukraine, Belarus and Crimea. LIO may send weapons. Yes: LIO adds 1 in Ukraine. No: LIO gets 1 point for placing in Europe. The card leaves the game after its event.
- **The choice (LIO):** weapons +1; Europe +0.8. "Yes" wins when that 1 keeps SAE from controlling Ukraine. "No" wins when Ukraine is lost or safe either way and 1 influence changes a country in Europe. Boards: yes 38%, no 5 to 27%.
- **Points:** SAE 4.7 (2.4 + 3.2 - 0.9). With Escalation at 5 it is a crisis for the side that plays or leads it, so it is best as a lead card. LIO, holding it, can get rid of it in the tech race.
- **History:** Russia invaded Ukraine on 24 February 2022, twenty days after it and China had declared a friendship with "no limits". Western countries answered with sanctions and weapons for Ukraine, and sent more troops to Poland and its neighbours.
- **Theme:** proxy wars, alliances · **Notion:** update `3fceb012942f8135ba48ebf191eafbef`
- **Changed:** acts on Ukraine, Belarus, Crimea and Europe, and LIO has a choice. It was 3 points anywhere.

### e3-sae-005 · The Leaks 2010-13 · SAE · Ops 1

- **Event:** Diplomatic cables, then surveillance programmes, spill onto the internet.
- **Design:** LIO reins in its spies and gives SAE room, or has its files read and loses friends.
- **Playable:** `ask lio "Rein in the surveillance?" -> v; if yes v { spend sae 2 place only } else { show lio; influence lio -1 in germany; influence sae +2 in brazil }`
- **Card text:** LIO chooses whether to rein in its surveillance. Yes: SAE gets 2 points for placing influence. No: SAE sees LIO's hand, LIO loses 1 influence in Germany, and SAE adds 2 in Brazil.
- **The choice (LIO):** yes -1.7; no -3.1 on average, less when LIO has nothing in Germany. "Yes" wins when 2 influence would give SAE Brazil or free it from LIO. "No" wins when Brazil is settled and SAE's 2 points would take a country elsewhere. Boards: yes 39 to 77%, no 6 to 47%.
- **Points:** SAE 2.4 (1.7 or 3.1). High for its Ops on paper; the boards show 1.2 to 1.6.
- **History:** From 28 November 2010 a website published US diplomatic cables. In June 2013 a former contractor exposed large US surveillance programmes. Reports that the leaders of Germany and Brazil had been spied on caused anger, and Brazil's president called off a state visit.
- **Theme:** information warfare · **Notion:** update `3fceb012942f81ad9174c281c38c34e4` (WikiLeaks row folded in)
- **Changed:** its 1 point after every LIO play copied Dot-com Boom. Now LIO has a choice, and Germany and Brazil are at stake.

### e3-sae-008 · Syrian Intervention 2015 · SAE · Ops 3

- **Event:** Russian jets save a client, and Russia returns to the Middle East.
- **Design:** SAE takes Syria from nothing in one move and builds on it. It lasts until someone undoes it: Fall of the Assad Regime can.
- **Playable:** `marker "proxy war" lasting; influence sae +3 in syria; spend sae 1 in regions(middle-east-north-africa) place only`
- **Card text:** SAE adds 3 influence in Syria and gets 1 point for placing influence in the Middle East and North Africa. Lasting: Proxy war.
- **Points:** SAE 3.8 (3 + 0.8).
- **History:** Russia began air strikes in Syria on 30 September 2015 in support of its government. It was Russia's first large military operation outside the former Soviet Union since the Cold War.
- **Theme:** proxy wars · **Notion:** update `3fceb012942f8115abd1c8c2714da8f8`
- **Changed:** acts on Syria and its region. It was 2 points now and 1 later. Three cards still read its tag.

### e3-sae-009 · BRICS 2009 · SAE · Ops 2

- **Event:** Brazil, Russia, India and China hold their first summit, and South Africa soon joins.
- **Design:** SAE deepens the first four's ties, or brings in a fifth member and opens Africa.
- **Playable:** `ask sae "Bring South Africa in?" -> v; if yes v { influence sae +3 in south-africa } else { influence sae +2 in brazil; influence sae +1 in india }`
- **Card text:** SAE chooses whether to bring South Africa in. Yes: SAE adds 3 influence in South Africa. No: SAE adds 2 influence in Brazil and 1 in India.
- **The choice (SAE):** both +3. "Yes" takes South Africa, empty on today's boards, and wins when Africa is close or Brazil is settled. "No" wins when 2 influence take Brazil or free it. Boards: yes 13%, no 38%.
- **Points:** SAE 3.
- **History:** The first summit met in Yekaterinburg, Russia, on 16 June 2009, and South Africa joined at the end of 2010. In 2009 China had also passed the United States as the biggest buyer of Brazil's goods. In 2014 the five agreed to set up their own development bank, based in Shanghai.
- **Theme:** finance · **Notion:** update `3fceb012942f817ca834c5f2284e39bb` (First BRIC Summit row folded in)
- **Changed:** was Parallel Plumbing. Renamed; it acts on the three countries, and SAE has a choice. LIO's choice to join the bank is gone.

### e3-sae-010 · Fall of Kabul 2021 · SAE · Ops 1

- **Event:** The Taliban retake the capital before the last Western plane leaves.
- **Design:** Twenty years undone in days: LIO loses its place in Afghanistan, and SAE uses the moment elsewhere.
- **Playable:** `influence lio -2 in afghanistan; influence sae +2 in afghanistan; spend sae 1 place only`
- **Card text:** LIO loses 2 influence in Afghanistan (or all it has), and SAE adds 2 there. SAE gets 1 point for placing influence.
- **Points:** SAE 3.05 (0.7 + 1.5 + 0.85). High for its Ops on paper; the boards show under 1.
- **History:** Taliban forces entered Kabul on 15 August 2021 as the Afghan government collapsed. An airlift took out more than 120,000 people, and the last US forces left on 30 August.
- **Theme:** proxy wars, alliances · **Notion:** update `3fceb012942f81c9981bdfaca18f95dd`
- **Changed:** it was too weak late in a turn: 1 point, and LIO spent 1 less. Now it acts on Afghanistan, and its point is worth the same all turn.

### e3-sae-011 · Hong Kong Security Law 2020 · SAE · Ops 2

- **Event:** China had promised Hong Kong 50 years of its own system; after 23 comes a security law.
- **Design:** SAE closes the matter. LIO imposes sanctions, which SAE gets around in time, or stands closer to Taiwan.
- **Playable:** `if has "one country, two systems" { spend sae 4 } else { spend sae 3 }; ask lio "Impose sanctions?" -> v; if yes v { score lio +1; on turnEnd { spend sae 1 } } else { influence lio +1 in taiwan }`
- **Card text:** SAE gets 3 points to use on one action (4 if One country, two systems is lasting). LIO chooses whether to impose sanctions. Yes: the score moves 1 towards LIO, and at the end of the turn, SAE gets 1 point for placing influence. No: LIO adds 1 influence in Taiwan.
- **The choice (LIO):** sanctions +0.15 (1, less 0.85); Taiwan +1. "No" wins when 1 influence takes or keeps Taiwan. "Yes" wins when Taiwan is safe or out of reach, or when LIO needs the score. Boards: yes 54 to 77%, no 22 to 45%.
- **Points:** SAE 3.15 (3.5 + 0.25 - 0.6).
- **History:** The law took effect on 30 June 2020. It punishes secession, subversion, terrorism and working with foreign forces, with sentences up to life. The United States put sanctions on Hong Kong and Chinese officials that August.
- **Theme:** gray-zone · **Notion:** create
- **Changed:** LIO's answers now touch the score or Taiwan. The link to Handover of Hong Kong stays.

### e3-sae-013 · Eurozone Crisis 2010 · SAE · Ops 2

- **Event:** Greece needs 110 billion euros, and later sells control of its biggest port's operator to a Chinese company.
- **Design:** SAE gains a foothold in Greece. LIO pays to win it back while SAE moves elsewhere, or lets Greece go and does the same.
- **Playable:** `score sae +1; influence sae +3 in greece; ask lio "Bail Greece out?" -> v; if yes v { influence lio +3 in greece; spend sae 1 place only } else { spend lio 1 }`
- **Card text:** The score moves 1 towards SAE, and SAE adds 3 influence in Greece. Then LIO chooses whether to bail Greece out. Yes: LIO adds 3 influence in Greece, and SAE gets 1 point for placing influence. No: LIO gets 1 point to use.
- **The choice (LIO):** bail out +2.15 (3, less 0.85); don't +1.5. "Yes" levels SAE's 3 in Greece, which decides Europe on many boards. "No" wins when SAE's 1 point would take a country, or when LIO has a better use for its own. Boards: yes 30 to 66%, no 25 to 61%.
- **Points:** SAE 2.2 (1 + 3 - 1.8).
- **History:** Greece agreed its first bailout, of 110 billion euros, with eurozone countries and the IMF in May 2010. In 2016 the Chinese shipping company COSCO agreed to buy, in two steps, 67 per cent of the company that runs the port of Piraeus.
- **Theme:** finance, supply chains · **Notion:** update `3fceb012942f8127a8c5c220856f4724`
- **Changed:** acts on Greece and the score, and LIO has a choice on the map.

### e3-sae-014 · South China Sea Islands 2013-16 · SAE · Ops 2 · new

- **Event:** China turns reefs into islands with runways.
- **Design:** SAE gains ground near Taiwan and Japan. LIO sails past the new islands at a risk, or lets it stand.
- **Playable:** `influence sae +1 in taiwan; influence sae +1 in japan; ask lio "Sail past the islands?" -> v; if yes v { draw lio -> d; if d >= 4 { influence lio +1 in taiwan } else { score sae +1 } }`
- **Card text:** SAE adds 1 influence each in Taiwan and Japan. Then LIO chooses whether to sail past the islands. Yes: draw from LIO's deck. 4 or more: LIO adds 1 influence in Taiwan. Otherwise: the score moves 1 towards SAE. No: nothing more happens.
- **The choice (LIO):** sail 0 (1 or -1); don't 0. "Yes" wins when SAE's 1 in Taiwan broke LIO's control, which 1 more restores. "No" wins when Taiwan is safe or lost, or when SAE stands near its end of the track. Boards: yes 43 to 65%, no 0 to 35%.
- **Points:** SAE 2.
- **History:** From late 2013 China built up seven reefs that its neighbours also claim, three of them with long runways. US warships sailed past from October 2015. On 12 July 2016 a tribunal in The Hague found no legal basis for China's wide claim; China rejected the ruling.
- **Theme:** gray-zone · **Notion:** create
- **Why it is new:** the era had no card about the sea. It takes the place of Hypersonics on Parade, a draw with no map. Australia, on the agreed list for this card, is left out: 1 influence there is too little to change anything.

### e3-sae-015 · Coups in the Sahel 2020-23 · SAE · Ops 2 · new

- **Event:** One army after another takes power in the countries along the Sahara's southern edge.
- **Design:** The coups spread: while LIO is busy with its plays, SAE gains next door. Nigeria stands for the region: it led the pressure on the new rulers. Best as a lead card.
- **Playable:** `influence sae +1 in nigeria; spend sae 1 place only; on cardPlayed by lio (turn) { influence sae +1 in nigeria }`
- **Card text:** SAE adds 1 influence in Nigeria and gets 1 point for placing influence. After each of LIO's later plays this turn (lead cards don't count), SAE adds 1 more in Nigeria.
- **Points:** SAE 2.85 on average: 3.85 as a lead card, 1.85 when LIO has no plays left. It is the one card here that fades during the turn. LIO can win the ground back with those same plays.
- **History:** Soldiers took power in Mali in 2020 and 2021, in Burkina Faso twice in 2022 and in Niger on 26 July 2023. French troops had to leave all three countries, and Russian fighters or trainers arrived. West African states led by Nigeria threatened to step in, but did not.
- **Theme:** gray-zone, proxy wars · **Notion:** create
- **Why it is new:** besides BRICS, the only Era 3 card about Africa south of the Sahara. It takes the place of Rare Earth Squeeze, now part of Tariff Shock.

## Neutral (8)

Neutral cards may draw a Contingency card (allowed since #126; see Owner question 1). One of these draws one,
from the deck of the side that played the card (owner, 21 Oct, R9 option B): Populist Wave. The other
seven do not draw.

### e3-neu-001 · Arab Spring 2011 · neutral · Ops 2

- **Event:** A protest in a Tunisian town brings down four rulers.
- **Design:** A guess. Backing the protesters leads both sides to Libya, where one can cancel the other. Backing the old order is a safe gain elsewhere.
- **Playable:** `ask both "Back the protesters?" -> v; if yes v[lio] { influence lio +3 in libya } else { influence lio +3 in saudi-arabia }; if yes v[sae] { influence sae +3 in libya } else { influence sae +2 in syria }`
- **Card text:** Both sides secretly choose whether to back the protesters. Yes: that side adds 3 influence in Libya. No, it backs the old order: LIO adds 3 influence in Saudi Arabia, and SAE adds 2 in Syria.
- **The choice (both):** protesters +3; the old order about +2 each. If both back them, nobody gains control of Libya. So a side that needs Libya must guess whether the other will come. On about half the boards at least one side's best answer depends on the rival's; on the rest a side already strong in Libya backs them, or one that has lost it backs the old order.
- **Points:** SAE 0.1 at most; the boards lean 0.5 to SAE.
- **History:** Protests that began in Tunisia in December 2010 spread across the Arab world. The rulers of Tunisia, Egypt, Libya and Yemen lost power within about a year. Syria's protests were met with force and grew into a civil war.
- **Theme:** populism, information · **Notion:** update `3fceb012942f816ca3d2cbd72a486695`
- **Changed:** two draws and three delays are gone, and so is a text at the limit. Now it is a short guess on the map.

### e3-neu-002 · COVID-19 2020 · neutral · Ops 3

- **Event:** A virus closes the world, and the race for vaccines begins.
- **Design:** Each side keeps its doses for strength now, or shares them. A side that shares alone wins respect.
- **Playable:** `ask both "Share the vaccines?" -> v; if yes v[lio] { spend lio 2 place only; if yes v[sae] { } else { score lio +1 } } else { spend lio 3 }; if yes v[sae] { spend sae 2 place only; if yes v[lio] { } else { score sae +1 } } else { spend sae 3 }`
- **Card text:** Both sides secretly choose whether to share their vaccines. Share: that side gets 2 points for placing influence. Keep: that side gets 3 points to use on one action. If only one side shares, the score also moves 1 towards it.
- **The choice (both):** share +1.7, or +2.7 if the rival keeps; keep +3.5, less 1 if the rival shares. "Share" wins when 2 points do the job, or when the score matters. "Keep" wins when a country needs 3, or an intervention is open. Boards: both sides share on 35 to 73% and keep on 13 to 49%.
- **Points:** even; the boards lean 0.1 to 0.2 to SAE.
- **History:** The World Health Organization called it a pandemic on 11 March 2020. Millions died. Vaccines came within a year, but rich countries bought most of the early doses, while China, Russia and India sent many of theirs abroad.
- **Theme:** pandemics · **Notion:** update `3fceb012942f8110aa71d0baf95b9275`
- **Changed:** it asked about borders, with two draws. Its question is now the vaccines, so it no longer resembles SARS.

### e3-neu-003 · Paris Agreement 2015 · neutral · Ops 1

- **Event:** Almost every country pledges to limit warming; the biggest economy leaves, returns and leaves again.
- **Design:** LIO keeps the lead on climate and shares the gains, or walks out and helps itself.
- **Playable:** `ask lio "Stay in the agreement?" -> v; if yes v { escalate -1; score lio +1; spend sae 1 place only } else { score sae +1; spend lio 1 }`
- **Card text:** LIO chooses whether to stay in the agreement. Yes: Escalation drops by 1, the score moves 1 towards LIO, and SAE gets 1 point for placing influence. No: the score moves 1 towards SAE, and LIO gets 1 point to use.
- **The choice (LIO):** stay +0.15 (1, less 0.85); walk +0.5 (1.5, less 1). "Yes" wins when LIO has no strong use for 1 point, or needs the calm or the score. "No" wins when an intervention is open to it. Boards: yes 19 to 79%, no 19 to 65%.
- **Points:** LIO 0.3.
- **History:** The agreement was adopted on 12 December 2015. The United States announced in 2017 that it would leave, left in November 2020, rejoined in February 2021 and left again on 27 January 2026.
- **Theme:** climate · **Notion:** create
- **Changed:** staying used to be worth almost nothing. Both answers now move the score.

### e3-neu-004 · Migration Crises 2015-19 · neutral · Ops 1

- **Event:** A million people cross the Mediterranean in one year, and millions more leave Venezuela.
- **Design:** Millions leave Venezuela, and Brazil takes some of them in. Europe opens its borders and is divided over it, or shuts them and leaves its south alone.
- **Playable:** `influence sae -1 in venezuela; influence lio +1 in brazil; if has "proxy war" { influence sae +1 in greece }; ask lio "Open the borders?" -> v; if yes v { influence lio +1 in germany; spend sae 1 place only } else { influence sae +1 in italy; influence sae +1 in greece }`
- **Card text:** SAE loses 1 influence in Venezuela, and LIO adds 1 in Brazil. If Proxy war is lasting, SAE adds 1 in Greece. LIO chooses whether to open the borders. Yes: LIO adds 1 in Germany, and SAE gets 1 point for placing influence. No: SAE adds 1 each in Italy and Greece.
- **The choice (LIO):** open +0.15 (1, less 0.85); close -1.75, though 1 influence each in Italy and Greece takes neither at once. "Yes" wins when that 1 in Germany takes or holds the country. "No" wins when 1 point would take a country for SAE. Boards: yes 0 to 64%, no 27 to 36%.
- **Points:** even (1.1 for LIO, less 0.8 and a little for the tag).
- **History:** In 2015 just over a million refugees and migrants reached Europe by sea, about half of them from Syria, and more than 3,700 died or went missing on the way. By 2019 more than 4 million people had left Venezuela, most of them for other Latin American countries.
- **Theme:** migration · **Notion:** update `3fceb012942f815a99d4d82893c377f3` (side changed from SAE to neutral; renamed from "Migration Crisis 2015" and Venezuela added by the owner, Owner question 21)
- **Changed:** acts on Venezuela, Brazil and Europe, and LIO has a choice. Syrian Intervention still makes it harder.

### e3-neu-005 · Populist Wave 2016-23 · neutral · Ops 2

- **Event:** From the Brexit vote to crowds storming the Capitol and Brazil's seats of power, the establishment is shaken.
- **Design:** LIO's friends turn inward, but its institutions hold in the end. SAE can fan the flames online and risk being caught.
- **Playable:** `influence lio -1 in united-kingdom; influence lio -1 in italy; ask sae "Amplify it online?" -> v; if yes v { draw player -> d; if d >= 4 { score sae +1 } else { spend lio 1 } }; on turnEnd { spend lio 1 }`
- **Card text:** LIO loses 1 influence each in the United Kingdom and Italy. SAE chooses whether to amplify it online. Yes: draw from the playing side's deck. 4 or more: the score moves 1 towards SAE. Otherwise: LIO gets 1 point to use. Either way, LIO gets 1 point for placing at the turn's end.
- **The choice (SAE):** amplify -0.25 (1, or -1.5, at even odds); don't 0. "Yes" wins when LIO has no good use for 1 point, when SAE needs the score, or when the deck still holds its high cards. "No" wins when 1 point would give LIO a country. Boards: yes 0 to 71%, no 3 to 47%.
- **Points:** LIO 0.4.
- **History:** The Brexit vote of 23 June 2016 and Italy's 2018 election were won at the ballot box, though the official Leave campaign was later fined for overspending. The crowds that stormed the US Capitol on 6 January 2021 and Brazil's seats of power on 8 January 2023 broke the law. A US Senate committee found that Russia had tried to influence the 2016 US election through social media.
- **Theme:** populism and elections · **Notion:** update `3fceb012942f81b79b47c9c908c0c373` (was "Brexit", SAE; Jan 6 and 2000 election rows folded in; Italy 2018 and Brasília 2023 added by the owner, Owner question 15)
- **Changed:** acts on the United Kingdom and Italy, and the gamble now moves the score. The card judges no voter. The last sentence was "At the turn's end, LIO gets 1 point for placing influence." until 25 Dec 2026 (owner, in chat: "1").

### e3-neu-007 · AI Compute Race 2022-25 · neutral · Ops 2

- **Event:** A chatbot reaches 100 million users, and a cheap rival model wipes $600 billion off a chip maker in a day.
- **Design:** A bluff over the lead in AI. LIO publishes its models for gain or keeps them closed to stay ahead. SAE copies, which works only if there is something to copy, or builds its own.
- **Playable:** `ask both "LIO: publish the models? SAE: copy them?" -> v; if yes v[lio] { spend lio 2 }; if yes v[sae] { if yes v[lio] { score sae +1; spend sae 1 } else { score lio +1 } } else { spend sae 1 }`
- **Card text:** Both secretly choose: LIO whether to publish its models, SAE whether to copy. Publish: LIO gets 2 points to use on one action. Copy: if LIO published, the score moves 1 towards SAE and SAE gets 1 point to use; if not, it moves 1 towards LIO. No copy: SAE gets 1 point to use.
- **The choice (both):** a guess. Against copying, LIO does better closed (+1, against 0); against building, open (+1, against -1.5). SAE wants to copy when LIO publishes, and to build when it doesn't. Boards: SAE's best answer depends on LIO's on every board, LIO's on SAE's on 42 to 99%; on most of the rest LIO publishes.
- **Points:** LIO 0.1.
- **History:** A chatbot launched in the United States on 30 November 2022 was estimated to have 100 million users two months later. On 27 January 2025, after a Chinese company released a low-cost model, shares in the leading AI chip maker lost nearly $600 billion in value.
- **Theme:** AI and technology · **Notion:** update `3fceb012942f819ea8cbc7011590fa3d`
- **Changed:** it was a point each and a draw. Now both sides decide, and it moves the score. The words "on one action" were added on 25 Dec 2026 (owner, in chat: "1").

### e3-neu-008 · Tariff Shock 2025 · neutral · Ops 2

- **Event:** Washington taxes imports from almost everywhere, and China holds back rare-earth magnets.
- **Design:** LIO gains leverage and strains its own neighbour. SAE hits back with its magnets, or keeps selling and uses the moment.
- **Playable:** `spend lio 2; influence lio -1 in mexico; ask sae "Hold back the magnets?" -> v; if yes v { score sae +1 } else { spend sae 1 }`
- **Card text:** LIO gets 2 points to use on one action and loses 1 influence in Mexico. SAE chooses whether to hold back its magnets. Yes: the score moves 1 towards SAE. No: SAE gets 1 point to use.
- **The choice (SAE):** magnets +1; keep selling +1.5. "Yes" wins when SAE has no good target for 1 point, or when it is near its end of the track. "No" wins when 1 point takes a country. Boards: yes 6 to 65%, no 20 to 83%.
- **Points:** LIO 0.75.
- **History:** On 2 April 2025 the US president announced tariffs of at least 10 per cent on imports from almost all countries, a month after separate tariffs on Mexico. On 4 April China began to require export licences for seven rare earths and magnets made with them. On 20 February 2026 the Supreme Court ruled that the emergency law used did not allow tariffs; other tariffs replaced them.
- **Theme:** supply chains, finance · **Notion:** update `3fceb012942f816887d1e8e9b0bc1aee` (TPP and "Return of Trump" rows folded in)
- **Changed:** takes in Rare Earth Squeeze as the retaliation, touches Mexico and has no draw.

### e3-neu-009 · October 7 and Gaza 2023 · neutral · Ops 2

- **Event:** Hamas-led attacks on Israel are followed by a war in Gaza.
- **Design:** A side's own answer never gains it anything: it only decides what its rival gets. Pressing takes effort that is missed elsewhere; holding back costs friends in the region.
- **Playable:** `ask both "Press for a ceasefire?" -> v; if yes v[lio] { spend sae 1 place only } else { spend sae 2 in regions(middle-east-north-africa) place only once per country }; if yes v[sae] { spend lio 1 place only; if yes v[lio] { escalate -1 } } else { spend lio 2 in regions(middle-east-north-africa) place only once per country }`
- **Card text:** Both sides secretly choose whether to press for a ceasefire. If a side presses, its rival gets 1 point for placing influence. If not, its rival gets 2 points for placing in the Middle East and North Africa, at most 1 in each country. If both press, Escalation drops by 1.
- **The choice (both):** press -0.85; hold back -1.6. "Press" wins when the region is close. "Hold back" wins when 1 influence elsewhere would give the rival a country and the region is settled. Boards: each side presses on 9 to 61% and holds back on 21 to 31%; the rest are close.
- **Points:** even.
- **History:** On 7 October 2023 Hamas-led attacks on Israel killed about 1,200 people, and 251 were taken hostage. The war in Gaza that followed displaced most of its 2.1 million people. A ceasefire took effect on 10 October 2025, but the killing went on: by 14 December 2026 Gaza's health ministry counted nearly 75,000 dead, about 1,800 of them since the ceasefire.
- **Theme:** alliances · **Notion:** `3feeb012942f817ca0a0e37c453e86e2`
- **Changed:** pressing no longer earns a point for the side that does it, holding back costs friends in the region itself, and both pressing calms the world.

## Optional future cards: 2025 to 2027 (6)

Only in the optional scenario in eras.md; roles only. Allied Drone Wall, Shadow Fleet, Cable Cut in the Baltic 2024 and
Open-Weight Model Leak enter on turn 10 (era string `"future-early"`), Raid on Caracas 2026 and Hormuz Closed 2026 on
turn 11 (`"future"`). Three are about dated events: Cable Cut in the Baltic 2024, Raid on Caracas 2026 and Hormuz Closed
2026; the other three are trends. Ops: 2, 1 per side; neutral 2, 1. The approval, the boards and the points tally are in
[overhaul-future.md](overhaul-future.md).

### ef-lio-001 · Allied Drone Wall · LIO · Ops 2

- **Event:** The allies on the eastern border agree to build a line of sensors and drones, and argue where it should end.
- **Design:** LIO holds its own border in strength, or carries the wall to a war zone where less of it goes further.
- **Playable:** `ask lio "Extend the wall to Ukraine?" -> v; if yes v { influence lio +2 in ukraine } else { influence lio +3 in poland }; on turnEnd { spend lio 2 }`
- **Card text:** LIO chooses whether to extend the wall to Ukraine. Yes: LIO adds 2 influence in Ukraine. No: LIO adds 3 influence in Poland. Either way, at the end of the turn, LIO gets 2 points for placing influence.
- **The choice (LIO):** Ukraine +2; Poland +3. "Yes" wins when SAE controls Ukraine: 2 more broke that control on 20 of the 37 boards. "No" wins when Poland has no controller: 3 more took it on 15. Boards: yes 32%, no 30%; on the rest neither changes a country, or both do. Fuller boards: yes 27%, no 35%. Turn 10: yes 13 to 25%, no 49 to 79%.
- **Points:** LIO 4.2. On the boards 2.5 to 2.6; fuller boards 2.2; turn 10 2.8 to 3.
- **History:** In May 2024 six NATO members on the eastern flank agreed to plan a joint line of drones and sensors along their borders with Russia.
- **Theme:** alliances
- **Changed:** acts on Poland or Ukraine, by LIO's choice. It was 1 point now and 1 at the end of the turn. The words "Either way" were added on 25 Dec 2026 (owner, in chat: "1").

### ef-lio-003 · Raid on Caracas 2026 · LIO · Ops 1 · new

- **Event:** American forces strike Caracas at night and fly the country's leader out to face charges.
- **Design:** LIO gains Venezuela and the ground around it. SAE spends its answer on the world's opinion, or on a place of its own while eyes are elsewhere.
- **Playable:** `influence sae -2 in venezuela; influence lio +2 in venezuela; spend lio 2 in regions(americas) place only; ask sae "Condemn the raid?" -> v; if yes v { score sae +1 } else { influence sae +1 in taiwan; if has "precedent set" { influence sae +1 in taiwan } }`
- **Card text:** SAE loses 2 influence in Venezuela (or all it has), and LIO adds 2. LIO gets 2 points for placing influence in the Americas. Then SAE chooses whether to condemn the raid. Yes: the score moves 1 towards SAE. No: SAE adds 1 in Taiwan (2 if Precedent set is lasting).
- **The choice (SAE):** condemn +1; Taiwan +1.25. "Yes" wins in a close game, or when Taiwan is out of reach. "No" wins when 1 more in Taiwan breaks LIO's control, as on 24 of the 37 boards. Boards: yes 27 to 43%, no 35 to 62%. Fuller boards: yes 35%, no 62%. With Precedent set lasting: yes 27 to 38%, no 62%.
- **Points:** LIO 2.5 (3.6, less SAE's answer). On the boards 0.4 to 0.8, as the Americas are often LIO's already; fuller boards 1.4, where it drives SAE out of Venezuela.
- **History:** On 3 January 2026 United States forces struck targets in and around Caracas and captured Venezuela's leader, who was flown to New York to face charges. Venezuelan officials put the dead at about 100. China and Russia were among the governments that called it a breach of international law.
- **Theme:** energy, sovereignty
- **Why it is new:** the owner's pick. It is the only card of the six in the Americas.

### ef-sae-001 · Shadow Fleet · SAE · Ops 2

- **Event:** Old tankers with unknown owners carry sanctioned oil past the price cap.
- **Design:** Many of the old ships come from Greek owners. LIO lets the money flow, or squeezes the trade and pushes the oil, and the influence, towards India.
- **Playable:** `influence sae +2 in greece; ask lio "Enforce the price cap?" -> v; if yes v { influence sae +3 in india; spend sae 1 } else { spend sae 2 }`
- **Card text:** SAE adds 2 influence in Greece. Then LIO chooses whether to enforce the price cap on Russian oil. Yes: SAE adds 3 influence in India and gets 1 point to use. No: SAE gets 2 points to use on one action.
- **The choice (LIO):** enforce -4.5; let it be -2.5. On paper "yes" costs LIO more, but 3 in India change nothing where SAE controls it already or can't take it, and then SAE has only 1 free point instead of 2. "No" wins when India is open to SAE: 3 more took it on 16 of the 37 boards. Boards: yes 32 to 51%, no 22 to 27%. Fuller boards: yes 54 to 57%, no 19 to 24%. Turn 10: yes 14 to 50%, no 26 to 64%.
- **Points:** SAE 5.5. On the boards 1.8 to 2.4; fuller boards 2.1 to 2.3; turn 10 1.8 to 2.5.
- **History:** From 2022 a growing fleet of ageing, obscurely owned tankers carried Russian oil outside Western insurance and price-cap rules. Press investigations found that many of the ships had been bought from Greek owners. India became one of the largest buyers of that oil.
- **Theme:** energy, finance
- **Changed:** acts on Greece and India, and LIO decides instead of a draw. It was 2 points for SAE on 3 or more, or else 1 for LIO.

### ef-sae-002 · Cable Cut in the Baltic 2024 · SAE · Ops 1

- **Event:** A power line and data cables on the sea floor go dead, and a ship nearby has lost its anchor.
- **Design:** The coast feels exposed, and nobody has proved whether it was meant. LIO boards the ship, which provokes, or lets it sail, and its neighbours doubt it.
- **Playable:** `influence lio -2 in germany; ask lio "Board the ship?" -> v; if yes v { spend sae 1 } else { influence lio -1 in poland; influence sae +2 in poland }`
- **Card text:** LIO loses 2 influence in Germany (or all it has). Then LIO chooses whether to board the suspected ship. Yes: SAE gets 1 point to use. No: LIO loses 1 influence in Poland, and SAE adds 2 there.
- **The choice (LIO):** board -1.5; let it sail -2.7. "Yes" wins when Poland is contested. "No" wins when Poland is safe or lost, and 1 point would give SAE a country elsewhere. Boards: yes 32 to 46%, no 32 to 54%. Fuller boards: yes 22 to 24%, no 62%. Turn 10: yes 21 to 30%, no 58 to 74%.
- **Points:** SAE 3. On the boards 0.5 to 0.9; fuller boards 0.7 to 0.8; turn 10 0.6 to 1. LIO had influence in Germany on 18 of the 37 boards.
- **History:** On 25 December 2024 the Estlink 2 power cable and several data cables between Finland and Estonia were damaged, and Finland boarded a tanker suspected of dragging its anchor across them. In November 2024 two other Baltic cables, one between Finland and Germany and one between Sweden and Lithuania, had been damaged as well. In October 2025 a Helsinki court dismissed the case against the ship's officers for lack of jurisdiction, but in August 2026 the Court of Appeal ruled that Finland does have jurisdiction and sent the case back.
- **Theme:** gray-zone
- **Changed:** acts on Germany and Poland, and LIO has a choice, which takes in Undersea Cable Patrols. It was 1 point fewer for LIO each time it spent.

### ef-neu-001 · Open-Weight Model Leak · neutral · Ops 2

- **Event:** The files of a leading AI model turn up on a public forum, free for anyone to run.
- **Design:** Speed against secrecy. Ship the model at once and gain most, though the rival copies it, or lock it down and hope that nothing gets out.
- **Playable:** `if played lio { ask lio "Ship it now?" -> v; if yes v { spend sae 1; spend lio 3 } else { draw lio -> d; if d >= 4 { spend lio 2 } else { spend sae 1; spend lio 2 } } } else { ask sae "Ship it now?" -> v; if yes v { spend lio 1; spend sae 3 } else { draw sae -> d; if d >= 4 { spend sae 2 } else { spend lio 1; spend sae 2 } } }`
- **Card text:** The playing side chooses whether to ship its AI model now. Yes: the rival gets 1 point to use, then the playing side gets 3. No: draw from the playing side's deck. 4 or more: it gets 2 points to use. Otherwise the model leaks: the rival gets 1 point, then the playing side gets 2.
- **The choice (the playing side):** ship +2 (3.5, less 1.5); lock it down +1.75 (2.5, less 1.5 at even odds; +1.9 for LIO, which redraws a 1). "Yes" wins when a country needs all 3 points. "No" wins when 2 will do and 1 would help the rival. Boards: LIO yes 35 to 62%, no 16 to 49%; SAE yes 32 to 35%, no 24 to 41%. Fuller boards: LIO yes 22 to 32%, no 32%; SAE yes 51 to 68%, no 8 to 16%. Turn 10: LIO yes 38 to 42%, no 25 to 38%; SAE yes 22 to 43%, no 30 to 48%.
- **Points:** 1.9 for the side that plays it. On the boards 1.3 to 1.9 for LIO and 1.7 to 1.8 for SAE; turn 10 1.3 to 1.7 and 1.2 to 1.7.
- **History:** Open releases of AI models had come earlier, but they multiplied from 2023, and leaked or open models spread capability far beyond their makers. Weights are the numbers a trained model runs on; once copied, they can't be called back.
- **Theme:** AI and technology
- **Changed:** a choice and a gamble. It was 1 extra point for both sides each time they spent.

### ef-neu-003 · Hormuz Closed 2026 · neutral · Ops 1 · new

- **Event:** War in the Gulf stops the tankers in the strait that carried a fifth of the world's oil.
- **Design:** The importers hurt first. LIO sends its navy to the Gulf, and SAE tests how far it can go near Taiwan, or LIO keeps it free and Iran holds the gate.
- **Playable:** `influence lio -2 in japan; ask lio "Escort the tankers?" -> v; if yes v { influence lio +3 in saudi-arabia; influence sae +2 in taiwan } else { influence sae +3 in iran; spend lio 1 }; if played lio { spend lio 2 place only } else { spend sae 2 place only }`
- **Card text:** LIO loses 2 influence in Japan (or all it has). Then LIO chooses whether to escort the tankers. Yes: LIO adds 3 in Saudi Arabia, and SAE adds 2 in Taiwan. No: SAE adds 3 in Iran, and LIO gets 1 point to use. Last, the playing side gets 2 points for placing influence.
- **The choice (LIO):** escort +0.25 (2.25, less 2); stay away -1.5 (1.5, less 3). "Yes" wins when Taiwan is safe or lost anyway, or when Iran would give SAE the region. "No" wins when 2 more for SAE would free Taiwan, or when SAE is strong in Iran already. Boards: yes 35 to 54%, no 38 to 54%. Fuller boards: yes 8 to 38%, no 49 to 86%.
- **Points:** SAE 1.4, and 1.7 for the side that plays it. On the boards LIO gains 1.2 to 1.4 when it plays the card, and SAE 1.8 to 2 when it does; fuller boards 1.1 to 1.3 and 1.6 to 1.8.
- **History:** On 28 February 2026 the United States and Israel began air strikes on Iran. In early March shipping through the Strait of Hormuz, which had carried about a fifth of the world's oil, almost stopped.
- **Theme:** energy
- **Why it is new:** the owner's pick. The note stops in March 2026 on purpose; it was read again against the news on 25 Dec 2026, before the card was built, and stands. The choice was compared with the built Era 3 cards on Iran and Saudi Arabia: its "No" is close to the "No" of Iran Nuclear Deal 2015.

## Stage 4 build notes

All 31 Era 3 cards (11 LIO, 12 SAE, 8 neutral) are built as `packages/content/cards/era-3/<id>.json` and the 6 future cards as
`packages/content/cards/future/<id>.json`, each with a test that plays it in the real engine and checks every branch.
The JSON follows the "Playable" line of each card one-for-one; no card was built weaker than planned. The rules text
of each file is written from the JSON.

- **Neutral cards (all 8 of Era 3) stay dormant in a real game**, as in Eras 1 and 2 (Owner question 26). Their tests run the
  event as if the card were LIO's. The two future neutral cards behave the same.
  **Since lifted (Owner question 26):** the engine now runs neutral events and lets a neutral card open, and the
  tests play each neutral card as the neutral card it is.
- **Entering the game:** the TEST scenario `base-game` lists the 31 Era 3 cards in its `eras` at turn 5 (the
  plan's placeholder). They
  are shuffled into the draw pile then, and the turn-start refill draws them into hands (question 27).
- **Future cards:** era strings `future-early` (turn 10) and `future` (turn 11), folder `cards/future/`, ids `ef-...` (the
  plan's choice). Roles only; their history notes describe a trend or a dated event, not a named person. Wired in
  `futureFiles.ts`; only the 2025-2027 scenario (`scenarios/2025-2027.json`) brings them in.
- **Ruleset:** the first-deck ruleset now holds 95 cards (Eras 1 to 3 and the future cards).
- **Ops 4 cards:** the five Ops 4 cards (End of the Soviet Union, which took Desert Storm Coalition's place,
  Handover of Hong Kong, Big Bang Enlargement 2004,
  Olympic Summer 2008, Full-Scale Invasion) are now once-only (wish W6, R13): if a card's event happens, it is removed
  from the game afterwards. Sanctions Wall, the other Ops 4 card first planned here, was removed.
  **Since added (Owner questions 51 and 52):** Defence of Kyiv is Era 3's LIO Ops 4 card and once-only too, so there
  are now six; Revolution of Dignity and Fall of the Caliphate join it as Ops 2 cards, built with tests like the rest.
  The overhaul also makes Maastricht Treaty once-only, and Desert Storm Coalition stays once-only at Ops 3 (owner,
  24 Dec 2026).
- **Turn-end spends under a "count more" bonus:** the neutral Ops swings follow question 35: a turn-end spend may
  happen while a "+1" for that side is still in force. (Arab Spring had a turn-end spend too until the card overhaul,
  #1106.)
