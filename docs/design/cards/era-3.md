# Era 3 cards: 2008 to 2025 (the crash to today)

Part of the [deck plan](deck-plan.md). Notation, rules-text templates and the wish-list codes (W1-W8) are
defined there. Every card: LIO 11, SAE 12, neutral 8 (the plan had 13, 13 and 8; the owner removed the rest as not well known or significant enough, and their numbers stay unused; the owner then added October 7 and Gaza, Owner question 14, and three LIO cards, Owner question 52; the overhaul took Private Constellation out, whose story Defence of Kyiv takes in, took Ghost Stories out and added Libya 2011 and the Iran Nuclear Deal), plus six optional roles-only "future" cards at the
end. Era string in JSON: `"era-3"` (future cards: `"future"`). Events from 2025 on name roles, not people.

The card overhaul (owner, 24 Dec 2026, #1106) is changing this era's cards, a few at a time; this file describes them as
they play today. A built card has the overhaul's entry and a year in its name. The approved cards still to build are in
[overhaul-era-3.md](overhaul-era-3.md), with the approval, the boards, the yardstick and the points tally; each moves into
this file when it is built. The six new future cards are approved too, in [overhaul-future.md](overhaul-future.md).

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

### e3-lio-009 · Nordic Accession · LIO · Ops 2 · Plain

- **Event:** Finland and Sweden end two centuries of non-alignment.
- **Design:** LIO 2; an "enlargement" tag extended (W1).
- **Playable:** `spend lio 2`
- **History:** Finland and Sweden applied to join NATO in May 2022; Finland joined on 4 April 2023 and Sweden on 7 March 2024.
- **Theme:** alliances · **Notion:** update `3fceb012942f819d8ccbf17370554616`

### e3-lio-010 · AUKUS · LIO · Ops 1 · Hold

- **Event:** Australia, the UK and the US agree on nuclear submarines that arrive decades later.
- **Design:** LIO 1 now and 1 at turn end: a pact that pays slowly (W1).
- **Playable:** `spend lio 1; on turnEnd { spend lio 1 }`
- **History:** Australia, the United Kingdom and the United States announced the AUKUS security partnership on 15 September 2021, including a plan for Australian nuclear-powered submarines; Australia cancelled a French submarine contract the same day.
- **Theme:** alliances · **Notion:** update `3fceb012942f81939790c9643c53ad35`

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

### e3-sae-001 · Global Financial Crisis · SAE · Ops 2 · Swing (both)

- **Event:** Lehman fails and the Western model loses its shine.
- **Design:** Both sides -1 Ops this turn and SAE 1: the crisis is everyone's, the credibility loss is LIO's. Era 3's natural opening card (see Owner questions).
- **Playable:** `mod both -1 min 1 (turn); spend sae 1`
- **History:** Lehman Brothers filed for bankruptcy on 15 September 2008, the largest in US history, and the first G20 leaders' summit met in Washington in November 2008 to coordinate the response.
- **Theme:** finance · **Notion:** update `3fceb012942f81828b7bf865e8620d00`

### e3-sae-002 · Belt and Road · SAE · Ops 3 · Split (LIO)

- **Event:** China lends the world its roads, ports and railways.
- **Design:** SAE 3; LIO may challenge the loan terms: LIO 1 at turn end, but -1 Ops this turn spent on the campaign. If LIO plays it: SAE 2 instead of 3.
- **Playable:** `if played lio { spend sae 2 } else { spend sae 3 }; ask lio "Challenge the loan terms?" -> v; if yes v { mod lio -1 min 1 (turn); on turnEnd { spend lio 1 } }`
- **History:** China's leader announced the "Silk Road Economic Belt" in Astana on 7 September 2013 and a maritime counterpart in Jakarta that October; in December 2017 Sri Lanka handed the Chinese-financed port of Hambantota to a Chinese company on a 99-year lease.
- **Theme:** supply chains, finance · **Notion:** update `3fceb012942f81478758f96150bc0d64` (Sri Lanka/Zambia row folded in)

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

### e3-sae-005 · The Leaks · SAE · Ops 1 · Tempo

- **Event:** Diplomatic cables, then surveillance programmes, spill onto the internet.
- **Design:** SAE sees LIO's hand, then SAE 1 after every later card LIO plays this turn (W2): each new story lands on the last.
- **Playable:** `show lio; on cardPlayed by lio (turn) { spend sae 1 }`
- **History:** WikiLeaks began publishing some 250,000 US diplomatic cables on 28 November 2010; in June 2013 documents leaked by Edward Snowden revealed large-scale US surveillance programmes.
- **Theme:** information warfare · **Notion:** update `3fceb012942f81ad9174c281c38c34e4` (WikiLeaks row folded in)

### e3-sae-007 · Rare Earth Squeeze · SAE · Ops 2 · Split (LIO)

- **Event:** A fishing-boat collision and the magnets stop shipping.
- **Design:** LIO gives way (SAE 2) or holds firm and goes short (LIO -1 Ops this turn, but SAE only 1).
- **Playable:** `ask lio "Give way?" -> v; if yes v { spend sae 2 } else { mod lio -1 min 1 (turn); spend sae 1 }`
- **History:** After a Chinese trawler collided with Japanese coastguard vessels near disputed islands on 7 September 2010, Japanese importers reported a halt in Chinese rare-earth shipments that lasted into late September; China denied an embargo, and later analysts have disputed how complete the halt was.
- **Theme:** supply chains · **Notion:** update `3fceb012942f81f8ad01f236094047b5`

### e3-sae-008 · Syrian Intervention 2015 · SAE · Ops 3

- **Event:** Russian jets save a client, and Russia returns to the Middle East.
- **Design:** SAE takes Syria from nothing in one move and builds on it. It lasts until someone undoes it: Fall of the Assad Regime can.
- **Playable:** `marker "proxy war" lasting; influence sae +3 in syria; spend sae 1 in regions(middle-east-north-africa) place only`
- **Card text:** SAE adds 3 influence in Syria and gets 1 point for placing influence in the Middle East and North Africa. Lasting: Proxy war.
- **Points:** SAE 3.8 (3 + 0.8).
- **History:** Russia began air strikes in Syria on 30 September 2015 in support of its government. It was Russia's first large military operation outside the former Soviet Union since the Cold War.
- **Theme:** proxy wars · **Notion:** update `3fceb012942f8115abd1c8c2714da8f8`
- **Changed:** acts on Syria and its region. It was 2 points now and 1 later. Three cards still read its tag.

### e3-sae-009 · Parallel Plumbing · SAE · Ops 2 · Split (LIO)

- **Event:** The BRICS build their own bank and payment rails.
- **Design:** SAE 2; LIO may join the bank (LIO 1 and SAE 1 more: legitimacy for both) or stay out.
- **Playable:** `spend sae 2; ask lio "Join the bank?" -> v; if yes v { spend lio 1; spend sae 1 }`
- **History:** Brazil, Russia, India and China held their first BRIC summit in Yekaterinburg on 16 June 2009; the China-led Asian Infrastructure Investment Bank opened on 16 January 2016 with 57 founding members, and China has built its own cross-border payment system.
- **Theme:** finance · **Notion:** update `3fceb012942f817ca834c5f2284e39bb` (First BRIC Summit row folded in)

### e3-sae-010 · Fall of Kabul · SAE · Ops 1 · Opener

- **Event:** The Taliban retake the capital before the last Western plane leaves.
- **Design:** SAE 1 and LIO -1 Ops this turn: resolve questioned.
- **Playable:** `spend sae 1; mod lio -1 min 1 (turn)`
- **History:** Taliban forces entered Kabul on 15 August 2021 as the Afghan government collapsed during the withdrawal of US and allied forces.
- **Theme:** proxy wars, alliances · **Notion:** update `3fceb012942f81c9981bdfaca18f95dd`

### e3-sae-011 · Hong Kong Security Law · SAE · Ops 2 · Split (LIO)

- **Event:** The 50-year promise ends after 23.
- **Design:** SAE 2; LIO may sanction (LIO 1 now, SAE 1 at turn end as it shrugs them off) or not. Reads the "one country, two systems" tag (Handover of Hong Kong, W3): if it is recorded, SAE 3 instead of 2. The card only reads the tag; it does not close it (owner, 21 Oct).
- **Playable:** `if has "one country, two systems" { spend sae 3 } else { spend sae 2 }; ask lio "Impose sanctions?" -> v; if yes v { spend lio 1; on turnEnd { spend sae 1 } }`
- **History:** China's national security law for Hong Kong was passed and took effect on 30 June 2020, criminalising secession, subversion, terrorism and collusion with foreign forces.
- **Theme:** gray-zone · **Notion:** create

### e3-sae-012 · Hypersonics on Parade · SAE · Ops 1 · Gamble

- **Event:** New missiles roll through Tiananmen Square.
- **Design:** A three-way draw: the display awes (SAE 2), it is ordinary (SAE 1) or it spurs an answering build-up (LIO 1).
- **Playable:** `draw sae -> d; if d >= 4 { spend sae 2 } else { if d <= 2 { spend lio 1 } else { spend sae 1 } }`
- **History:** China displayed the DF-17 hypersonic glide-vehicle missile for the first time at its 1 October 2019 National Day parade in Beijing.
- **Theme:** arms, technology · **Notion:** update `3fceb012942f81ce8319e9ae416bb1e0`

### e3-sae-013 · Eurozone Crisis · SAE · Ops 2 · Split (LIO)

- **Event:** Greece needs €110 billion and sells its biggest port to China.
- **Design:** LIO bails out (LIO 1 but -1 Ops this turn) or lets the strategic assets go (SAE 2).
- **Playable:** `ask lio "Bail out Greece?" -> v; if yes v { spend lio 1; mod lio -1 min 1 (turn) } else { spend sae 2 }`
- **History:** Greece agreed its first €110 billion bailout from eurozone countries and the IMF on 3 May 2010; in 2016 China's COSCO bought a 67 per cent stake in the Piraeus Port Authority.
- **Theme:** finance, supply chains · **Notion:** update `3fceb012942f8127a8c5c220856f4724`

## Neutral (8)

Neutral cards may draw a Contingency card (allowed since #126; see Owner question 1). Two of these draw one,
from the deck of the side that played the card (owner, 21 Oct, R9 option B): Populist Wave and Tariff Shock. The other
six do not draw.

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

### e3-neu-005 · Populist Wave · neutral · Ops 2 · Split (SAE)

- **Event:** From the Brexit vote and Italy's populist coalition to the storming of the Capitol and of Brasília's seat of power, voters upend the establishment.
- **Design:** SAE may amplify the turmoil online or stand back (LIO 1 as institutions hold). Amplifying draws from the deck of the side that played the card (owner, 21 Oct, R9 option B): on 3 or more, SAE 1 and LIO -1 Ops this turn; otherwise the campaign is exposed: LIO 1. The card judges no voter; see Owner questions.
- **Playable:** `ask sae "Amplify it online?" -> v; if yes v { draw player -> d; if d >= 3 { spend sae 1; mod lio -1 min 1 (turn) } else { spend lio 1 } } else { spend lio 1 }`
- **History:** The United Kingdom voted to leave the European Union on 23 June 2016 by 51.9 per cent to 48.1, and on 1 June 2018 a coalition of the Five Star Movement and the League took office in Italy. On 6 January 2021 a crowd stormed the US Capitol during the certification of the presidential election; on 8 January 2023 supporters of Brazil's defeated former president stormed the country's Congress, Supreme Court and presidential palace.
- **Theme:** populism and elections · **Notion:** update `3fceb012942f81b79b47c9c908c0c373` (was "Brexit", SAE; Jan 6 and 2000 election rows folded in; Italy 2018 and Brasília 2023 added by the owner, Owner question 15)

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

### e3-neu-008 · Tariff Shock · neutral · Ops 2 · Split (SAE)

- **Event:** The U.S. President declares "Liberation Day" and taxes imports from everywhere.
- **Design:** First a draw from the deck of the side that played the card (owner, 21 Oct, R9 option B): on 3 or more, LIO -1 Ops this turn; otherwise the tariffs are paused: no LIO penalty. Then SAE may retaliate (SAE 1 but -1 Ops too) or hold fire and court the rest of the world (SAE 1 at turn end). Roles only: names no person.
- **Playable:** `draw player -> d; if d >= 3 { mod lio -1 min 1 (turn) }; ask sae "Retaliate?" -> v; if yes v { spend sae 1; mod sae -1 min 1 (turn) } else { on turnEnd { spend sae 1 } }`
- **History:** On 2 April 2025 the U.S. President announced a 10 per cent tariff on imports from almost all countries, effective 5 April, with higher rates for many trading partners announced for 9 April; the rates changed repeatedly in the following months.
- **Theme:** supply chains, finance · **Notion:** update `3fceb012942f816887d1e8e9b0bc1aee` (TPP and "Return of Trump" rows folded in)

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

Only in the optional scenario in eras.md. Era string `"future"`; roles only. The history notes were meant to describe
trends, not dated events, but Cable Cut in the Baltic already tells a dated one. The approved new cards
([overhaul-future.md](overhaul-future.md)) have three about dated events: Cable Cut in the Baltic 2024, Raid on Caracas 2026
and Hormuz Closed 2026. Ops: 2, 1 per side; neutral 2, 1.

### ef-lio-001 · Allied Drone Wall · LIO · Ops 2 · Hold

- **Design/Playable:** `spend lio 1; on turnEnd { spend lio 1 }`
- **History:** From 2024 NATO's eastern members announced joint plans for drone and sensor defences along the alliance's eastern frontier.

### ef-lio-002 · Undersea Cable Patrols · LIO · Ops 1 · Opener

- **Design/Playable:** `mod sae -1 min 1 (turn)`
- **History:** After a series of damaged cables in the Baltic Sea in late 2024, NATO states increased naval patrols of undersea infrastructure.

### ef-sae-001 · Shadow Fleet · SAE · Ops 2 · Gamble

- **Design/Playable:** `draw sae -> d; if d >= 3 { spend sae 2 } else { spend lio 1 }`
- **History:** From 2022 a growing fleet of ageing, obscurely owned tankers carried Russian oil outside Western insurance and price-cap rules.

### ef-sae-002 · Cable Cut in the Baltic · SAE · Ops 1 · Opener

- **Design/Playable:** `mod lio -1 min 1 (turn)`
- **History:** On 25 December 2024 the Estlink 2 power cable and several data cables between Finland and Estonia were damaged; Finland boarded a tanker suspected of dragging its anchor across them.

### ef-neu-001 · Open-Weight Model Leak · neutral · Ops 2 · Swing (both)

- **Design/Playable:** `mod both +1 (turn)`
- **History:** From 2023 several leading AI developers released model weights openly, and leaked or open models spread capability far beyond their makers.

### ef-neu-002 · Heat Dome Summer · neutral · Ops 1 · Swing (both)

- **Design/Playable:** `mod both -1 min 1 (turn)`
- **History:** The years 2023 and 2024 were the warmest in the instrumental record, with prolonged heat waves across several continents.

## Stage 4 build notes

All 31 Era 3 cards are built as `packages/content/cards/era-3/<id>.json` and the 6 future cards as
`packages/content/cards/future/<id>.json`, each with a test that plays it in the real engine and checks every branch.
The JSON follows the "Playable" line of each card one-for-one; no card was built weaker than planned. The rules text
of each file is written from the JSON.

- **Neutral cards (all 7) stay dormant in a real game**, as in Eras 1 and 2 (Owner question 26). Their tests run the
  event as if the card were LIO's. The two future neutral cards behave the same.
  **Since lifted (Owner question 26):** the engine now runs neutral events and lets a neutral card open, and the
  tests play each neutral card as the neutral card it is.
- **Entering the game:** the TEST scenario `base-game` lists the 34 Era 3 cards in its `eras` at turn 5 (the
  plan's placeholder) and the 6 future cards at turn 6 (the last turn; the plan gave no turn, Owner question 38). They
  are shuffled into the draw pile then, and the turn-start refill draws them into hands (question 27).
- **Future cards:** era string `future`, folder `cards/future/`, ids `ef-...` (the plan's choice). Roles only; their
  history notes describe a trend or a dated event, not a named person. Wired in `futureFiles.ts`.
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
