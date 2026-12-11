# Card concepts (retired Notion database)

Copied from the Notion database "Card concepts" on 2026-12-11, when it was retired. The repo (`docs/design/cards/`, `packages/content`) is the source of truth and wins any disagreement; this file is a historical record, not a spec.

Rows: 108 (108 active, 0 archived). By status: Promoted 5, Draft 91, Idea 12.

## Era 1 (32)

### Al Jazeera Launches

- **Side:** Neutral · **Ops:** 1 · **Status:** Draft
- **Effect:** e1-neu-006 · Opener. Design: LIO -1 Ops this turn: the information space gets a new voice. Playable: marker "new voice"; mod lio -1 min 1 (turn)
- **History note:** Al Jazeera began broadcasting from Doha, Qatar on 1 November 1996 as the first independent Arabic-language satellite news channel.

### Arrest of Aldrich Ames

- **Side:** LIO · **Ops:** 2 · **Status:** Draft
- **Effect:** e1-lio-010 · Gamble. Side changed SAE -> LIO (the arrest is LIO's win; owner question). Design: LIO 1 for the arrest; then the damage assessment: the network is rebuilt (LIO 1 more) or the losses were fatal (SAE 1). Playable: marker "mole exposed"; spend lio 1; draw lio -> d; if d >= 4 \{ spend lio 1 \} else \{ spend sae 1 \}
- **History note:** Aldrich Ames, a CIA counter-intelligence officer, was arrested on 21 February 1994 after nine years of spying for the Soviet Union and Russia; his betrayal exposed many Western agents.

### Asian Financial Crisis

- **Side:** Neutral · **Ops:** 3 · **Status:** Draft
- **Effect:** e1-neu-002 · Split (both). Design: each side chooses whether to bail out its partners: a bailout scores 2 but costs 1 Ops this turn; standing aside scores nothing and, by contagion, hands the rival 1 at turn end. Playable: marker "contagion"; ask both "Bail out your partners?" -> v; if yes v\[lio\] \{ spend lio 2; mod lio -1 min 1 (turn) \} else \{ on turnEnd \{ spend sae 1 \} \}; if yes v\[sae\] \{ spend sae 2; mod sae -1 min 1 (turn) \} else \{ on turnEnd \{ spend lio 1 \} \}
- **History note:** Thailand floated the baht on 2 July 1997 and the crisis spread to Indonesia, South Korea and beyond; IMF-led rescue packages for the three countries together exceeded \$100 billion.

### Battle of Mogadishu

- **Side:** SAE · **Ops:** 2 · **Status:** Draft
- **Effect:** e1-sae-001 · Hold. Renamed from "Black Hawk Down" (a film title). Design: SAE 1 now and 1 at turn end; "intervention fatigue" tag the Rwanda card would read (W3). Playable: marker "intervention fatigue"; spend sae 1; on turnEnd \{ spend sae 1 \}
- **History note:** On 3-4 October 1993 a US raid in Mogadishu, Somalia turned into a day-long battle in which 18 US soldiers were killed; US forces withdrew from Somalia by March 1994.

### Belgrade Embassy Bombing

- **Side:** SAE · **Ops:** 2 · **Status:** Draft
- **Effect:** e1-sae-009 · Gamble. Design: usually a propaganda windfall (SAE 3); sometimes the apology lands and the anger fades (LIO 1). Playable: marker "embassy hit"; draw sae -> d; if d >= 3 \{ spend sae 3 \} else \{ spend lio 1 \}
- **History note:** On 7 May 1999 NATO aircraft bombed the Chinese embassy in Belgrade, killing three Chinese journalists; the United States called it a targeting error and paid compensation, and large anti-US protests followed in China.

### Budapest Memorandum

- **Side:** LIO · **Ops:** 2 · **Status:** Draft
- **Effect:** e1-lio-002 · Split (SAE). Design: LIO 2; SAE chooses to honour the assurances (SAE 1, "promise kept" tag) or treat them as paper (LIO 1 more; "hollow assurance" tag Crimea would cash in, W3). Playable: marker "assurances given"; spend lio 2; ask sae "Honour the assurances?" -> v; if yes v \{ marker "promise kept"; spend sae 1 \} else \{ marker "hollow assurance"; spend lio 1 \}
- **History note:** On 5 December 1994 Ukraine, Kazakhstan and Belarus received security assurances from the United States, the United Kingdom and Russia in the Budapest Memorandum, in return for giving up Soviet nuclear weapons left on their territory. US Nunn-Lugar funding paid for much of the dismantling.

### Cox Report

- **Side:** SAE · **Ops:** 2 · **Status:** Draft
- **Effect:** e1-sae-013 · Gamble. Design: the designs are copied (SAE 2) or the ring is exposed and security tightens (LIO 1). Playable: marker "designs copied"; draw sae -> d; if d >= 3 \{ spend sae 2 \} else \{ marker "ring exposed"; spend lio 1 \}
- **History note:** The US congressional Cox Report, released on 25 May 1999, alleged that China had obtained design information on US nuclear warheads through espionage over two decades.

### Desert Storm Coalition

- **Side:** LIO · **Ops:** 4 · **Status:** Draft
- **Effect:** e1-lio-006 · Hot. Design: LIO 3 and SAE -1 Ops this turn: the unipolar moment. Hot: an SAE holder wants 4 Ops but hands LIO the event. Playable: marker "coalition victory"; spend lio 3; mod sae -1 min 1 (turn)
- **History note:** Operation Desert Storm began on 17 January 1991 and ended with a ceasefire on 28 February 1991; a coalition of some 34 nations under a UN mandate expelled Iraqi forces from Kuwait.

### Dot-com Boom

- **Side:** LIO · **Ops:** 2 · **Status:** Draft
- **Effect:** e1-lio-011 · Tempo. Design: LIO 1 now and 1 more after every card played this turn, by either side (W2): network effects. Playable: marker "network effect"; spend lio 1; on cardPlayed (turn) \{ spend lio 1 \}
- **History note:** Netscape's initial public offering on 9 August 1995 saw its shares more than double on the first day of trading and is often taken as the start of the dot-com boom.

### End of the Soviet Union

- **Side:** LIO · **Ops:** 3 · **Status:** Promoted · **Promoted:** https://github.com/astevegreen/terminal-dusk/pull/246
- **Effect:** e1-lio-014 · Split (SAE). Design: LIO 2: the rival superpower is gone. SAE chooses: hold the new states together in a commonwealth (SAE 1, but SAE -1 Ops this turn as Moscow props them up) or let them go (LIO 1 at turn end as they look west). The Baltic recognition is folded in here rather than drafted as its own card. Playable: marker "red flag lowered"; spend lio 2; ask sae "Hold the new states in a commonwealth?" -> v; if yes v \{ spend sae 1; mod sae -1 min 1 (turn) \} else \{ on turnEnd \{ spend lio 1 \} \}
- **History note:** The Soviet Union recognised the independence of Estonia, Latvia and Lithuania on 6 September 1991. On 8 December the leaders of Russia, Ukraine and Belarus agreed to dissolve the Union and found the Commonwealth of Independent States; the Soviet president resigned on 25 December 1991 and the Union ended the next day.

### First Crew on the ISS

- **Side:** Neutral · **Ops:** 1 · **Status:** Draft
- **Effect:** e1-neu-007 · Opener. Design: +1 Ops for both this turn: cooperation lifts everyone. Playable: marker "crew aboard"; mod both +1 (turn)
- **History note:** Expedition 1, one American and two Russian crew members, arrived at the International Space Station in November 2000 and began continuous human occupation of the station.

### Golden Shield

- **Side:** SAE · **Ops:** 2 · **Status:** Draft
- **Effect:** e1-sae-003 · Tempo. Design: SAE 1 now and 1 after every card played this turn (both sides' plays; W2): control compounds. Playable: marker "walled network"; spend sae 1; on cardPlayed (turn) \{ spend sae 1 \}
- **History note:** China's Ministry of Public Security launched the Golden Shield project in 1998; the filtering and surveillance system, widely known as the Great Firewall, was operational by 2003.

### Hainan Island Incident

- **Side:** SAE · **Ops:** 1 · **Status:** Draft
- **Effect:** e1-sae-010 · Split (LIO). Design: SAE 1; LIO may say sorry (LIO 1, the crew comes home) or refuse (LIO +1 Ops this turn, but SAE 1 more). Playable: marker "collision"; spend sae 1; ask lio "Say sorry?" -> v; if yes v \{ spend lio 1 \} else \{ mod lio +1 (turn); spend sae 1 \}
- **History note:** On 1 April 2001 a US Navy EP-3 reconnaissance aircraft collided with a Chinese fighter near Hainan Island; the Chinese pilot died and the 24 US crew were held for eleven days until a carefully worded US letter was accepted.

### Handover of Hong Kong

- **Side:** SAE · **Ops:** 4 · **Status:** Draft
- **Effect:** e1-sae-002 · Hot. Design: SAE 3; a "promise made" tag the 2020 security law card closes (W1, W3). Hot: 4 Ops tempts LIO holders. Playable: marker "one country, two systems"; spend sae 3
- **History note:** Britain returned Hong Kong to China on 1 July 1997; under the 1990 Basic Law the territory was promised a high degree of autonomy for fifty years, to 2047.

### Kyoto Protocol

- **Side:** Neutral · **Ops:** 2 · **Status:** Draft
- **Effect:** e1-neu-008 · Split (both). Design: each side: commit (that side 1, but -1 Ops this turn as the costs bite) or stay out (nothing). Playable: marker "targets set"; ask both "Commit to the targets?" -> v; if yes v\[lio\] \{ spend lio 1; mod lio -1 min 1 (turn) \}; if yes v\[sae\] \{ spend sae 1; mod sae -1 min 1 (turn) \}
- **History note:** The Kyoto Protocol was adopted on 11 December 1997 and entered into force on 16 February 2005; the United States signed it in 1998 but never ratified it.

### Maastricht Treaty

- **Side:** LIO · **Ops:** 2 · **Status:** Draft
- **Effect:** e1-lio-001 · Tempo. Design: LIO 1 and +1 Ops this turn; a lasting "union" tag for Euro Cash and Big Bang (wish list W1, W3). Playable: marker "union founded"; spend lio 1; mod lio +1 (turn)
- **History note:** The Treaty on European Union was signed at Maastricht on 7 February 1992 and entered into force on 1 November 1993, creating the European Union and the path to a single currency.

### NATO Enlargement 1999

- **Side:** LIO · **Ops:** 3 · **Status:** Draft
- **Effect:** e1-lio-004 · Split/Gamble (SAE). Renamed from "Visegrád NATO Enlargement" (Slovakia joined only in 2004). Design: LIO 2; SAE may protest: usually it confirms the newcomers' choice (SAE scores 2 on a low draw), sometimes it rattles the alliance (LIO 1 more on a high draw); no protest: LIO 1 more. Playable: marker "enlargement"; spend lio 2; ask sae "Protest the enlargement?" -> v; if yes v \{ draw lio -> d; if d \\<= 3 \{ spend sae 2 \} else \{ spend lio 1 \} \} else \{ spend lio 1 \}
- **History note:** Poland, Hungary and the Czech Republic became NATO members on 12 March 1999 at a ceremony in Independence, Missouri, the first enlargement since the Cold War.

### Oslo Accords

- **Side:** LIO · **Ops:** 1 · **Status:** Draft
- **Effect:** e1-lio-013 · Split (SAE). Design: LIO 1; SAE may back the spoilers (SAE 1 now, LIO 1 at turn end as the broker rallies support) or stay out (LIO 1 more). Playable: marker "handshake"; spend lio 1; ask sae "Back the spoilers?" -> v; if yes v \{ spend sae 1; on turnEnd \{ spend lio 1 \} \} else \{ spend lio 1 \}
- **History note:** Israel and the Palestine Liberation Organization signed the Oslo Declaration of Principles at the White House on 13 September 1993, setting out a framework for Palestinian self-government.

### Partnership for Peace

- **Side:** LIO · **Ops:** 1 · **Status:** Draft
- **Effect:** e1-lio-012 · Split (SAE). Design: LIO 1; SAE may join (SAE 1) or stay out (SAE -1 Ops this turn as it isolates itself). Flavour-only choice; owner question. Playable: marker "partners, not members"; spend lio 1; ask sae "Join the partnership?" -> v; if yes v \{ spend sae 1 \} else \{ mod sae -1 min 1 (turn) \}
- **History note:** NATO launched the Partnership for Peace at its Brussels summit on 10-11 January 1994, open to former Warsaw Pact states and Soviet republics; Russia signed the framework document on 22 June 1994.

### Primakov's U-turn

- **Side:** SAE · **Ops:** 1 · **Status:** Draft
- **Effect:** e1-sae-008 · Opener. Design: LIO -1 Ops this turn: the partnership of the 1990s is over. Playable: marker "turn over the Atlantic"; mod lio -1 min 1 (turn)
- **History note:** On 24 March 1999 Russian prime minister Yevgeny Primakov, flying to Washington, ordered his plane to turn back over the Atlantic when told that NATO's bombing of Yugoslavia was about to begin.

### Pristina Airport Dash

- **Side:** SAE · **Ops:** 1 · **Status:** Draft
- **Effect:** e1-sae-011 · Split/Gamble (LIO). Design: SAE 1; LIO may confront them: a gamble between a backdown (SAE 2) and a face-off LIO wins (LIO 2); or let it pass. Playable: marker "airport seized"; spend sae 1; ask lio "Confront them?" -> v; if yes v \{ draw sae -> d; if d >= 4 \{ spend sae 2 \} else \{ spend lio 2 \} \} else \{ marker "stand-off avoided" \}
- **History note:** On 12 June 1999 around 200 Russian paratroopers drove from Bosnia to occupy Pristina airport in Kosovo ahead of NATO forces; NATO's commander refused an order to block them and the stand-off was resolved by negotiation.

### Radio Télévision Libre des Mille Collines (RTLM)

- **Side:** Neutral · **Ops:** none · **Status:** Idea
- **History note:** 1993–1994 · Disinformation and propaganda. Extremist radio broadcasts incite mass violence during the 1994 Rwandan genocide, leading to landmark international tribunal rulings on media incitement.

### Ruble Default

- **Side:** Neutral · **Ops:** 2 · **Status:** Draft
- **Effect:** e1-neu-003 · Split (SAE). Design: SAE decides: default (SAE 2 but -1 Ops this turn, the state resets) or keep paying (LIO 1 as the lenders are made whole). Playable: marker "default"; ask sae "Default?" -> v; if yes v \{ spend sae 2; mod sae -1 min 1 (turn) \} else \{ spend lio 1 \}
- **History note:** On 17 August 1998 Russia devalued the ruble and defaulted on its domestic debt; the shock led to the \$3.6 billion rescue of the hedge fund Long-Term Capital Management in September 1998.

### Rwandan Genocide

- **Side:** Neutral · **Ops:** 2 · **Status:** Draft
- **Effect:** e1-neu-001 · Swing (both). RTLM row folded in. Design: both sides -1 Ops this turn: nobody comes out of this with credit; would read the "intervention fatigue" tag (W3). Playable: marker "the world looks away"; mod both -1 min 1 (turn)
- **History note:** Between April and July 1994 an estimated 500,000 to 800,000 people, mostly Tutsi, were killed in Rwanda; the radio station RTLM, broadcasting from July 1993, incited the killings.

### Second Chechen War

- **Side:** SAE · **Ops:** 3 · **Status:** Draft
- **Effect:** e1-sae-004 · Hot. Design: SAE 3: power consolidated; "strongman" tag (W1). Playable: marker "consolidation"; spend sae 3
- **History note:** Russia's second war in Chechnya began with fighting in Dagestan in August 1999 and a ground offensive on 1 October 1999; Vladimir Putin, appointed acting prime minister on 9 August 1999 and acting president on 31 December 1999, won the presidential election on 26 March 2000.

### Shanghai Five

- **Side:** SAE · **Ops:** 3 · **Status:** Draft
- **Effect:** e1-sae-006 · Hold. Design: SAE 2 now and 1 at turn end; the entente's founding tag (W1). Playable: marker "entente formed"; spend sae 2; on turnEnd \{ spend sae 1 \}
- **History note:** China, Russia, Kazakhstan, Kyrgyzstan and Tajikistan formed the Shanghai Five at a summit on 26 April 1996; with Uzbekistan they founded the Shanghai Cooperation Organisation on 15 June 2001.

### Shock Therapy Backlash

- **Side:** SAE · **Ops:** 2 · **Status:** Draft
- **Effect:** e1-sae-012 · Split (LIO). Design: SAE 2 as reform curdles into resentment; LIO may fund the reformers (LIO 1, but SAE 1 at turn end as the money is blamed too). Playable: marker "reform backlash"; spend sae 2; ask lio "Fund the reformers?" -> v; if yes v \{ spend lio 1; on turnEnd \{ spend sae 1 \} \} else \{ marker "left to themselves" \}
- **History note:** Russia freed most prices in January 1992 and inflation wiped out savings; the confrontation between president and parliament ended when tanks shelled the parliament building on 4 October 1993.

### Taiwan Strait Crisis

- **Side:** SAE · **Ops:** 3 · **Status:** Draft
- **Effect:** e1-sae-007 · Split (LIO). Design: LIO decides: send the carriers (LIO 2 but -1 Ops this turn, forces stretched) or stay out (SAE 3, intimidation works). Playable: marker "strait crisis"; ask lio "Send the carriers?" -> v; if yes v \{ spend lio 2; mod lio -1 min 1 (turn) \} else \{ spend sae 3 \}
- **History note:** China fired missiles into waters near Taiwan and held exercises from July 1995 to March 1996, ahead of Taiwan's first direct presidential election on 23 March 1996; the United States sent two aircraft-carrier groups to the area in March 1996.

### Test Ban Treaty

- **Side:** Neutral · **Ops:** 2 · **Status:** Draft
- **Effect:** e1-neu-004 · Split (both, stag hunt). Design: both ratify: 2 each. One ratifies alone: the other free-rides for 1. Neither: 1 each and the treaty stalls. Playable: ask both "Ratify?" -> v; if yes v\[lio\] \{ if yes v\[sae\] \{ marker "treaty in force"; spend lio 2; spend sae 2 \} else \{ spend sae 1 \} \} else \{ if yes v\[sae\] \{ spend lio 1 \} else \{ marker "treaty stalled"; spend lio 1; spend sae 1 \} \}
- **History note:** The Comprehensive Nuclear-Test-Ban Treaty opened for signature on 24 September 1996; the US Senate rejected ratification on 13 October 1999 and the treaty has never entered into force.

### The 2000 U.S. Presidential Election (Bush v. Gore)

- **Side:** Neutral · **Ops:** none · **Status:** Idea
- **History note:** 2000 · Domestic polarization. A razor-thin Florida recount decided by the Supreme Court launches an era of hyper-partisan institutional distrust and contested electoral outcomes in the world's leading democracy.

### The Hanssen Leak

- **Side:** SAE · **Ops:** 2 · **Status:** Draft
- **Effect:** e1-sae-005 · Gamble. Design: SAE 2 for the intelligence; a small chance the mole is caught early (LIO 1). Playable: marker "mole inside"; spend sae 2; draw sae -> d; if d \\<= 2 \{ marker "mole caught"; spend lio 1 \}
- **History note:** FBI agent Robert Hanssen was arrested on 18 February 2001 after spying for the Soviet Union and Russia on and off since 1979; he was sentenced to life imprisonment.

### The Oklahoma City Bombing

- **Side:** Neutral · **Ops:** none · **Status:** Idea
- **History note:** 1995 · Domestic extremism. The destruction of the Murrah Federal Building shatters the post-Cold War sense of domestic invulnerability, thrusting anti-government militia movements and domestic terrorism into national security focus.

## Era 2 (30)

### ABM Treaty Withdrawal

- **Side:** LIO · **Ops:** 2 · **Status:** Draft
- **Effect:** e2-lio-004 · Split (LIO). Design: LIO decides: leave (LIO 2, but SAE 1 as Moscow gains a grievance) or stay (LIO 1). Playable: ask lio "Leave the treaty?" -> v; if yes v \{ marker "treaty gone"; spend lio 2; spend sae 1 \} else \{ spend lio 1 \}
- **History note:** The United States gave notice of withdrawal from the 1972 Anti-Ballistic Missile Treaty on 13 December 2001; the withdrawal took effect on 13 June 2002.

### Abu Ghraib

- **Side:** SAE · **Ops:** 2 · **Status:** Draft
- **Effect:** e2-sae-012 · Swing. Design: SAE 1 and LIO -1 Ops this turn; deepens the Iraq credibility tag (W3). Playable: marker "credibility hit"; spend sae 1; mod lio -1 min 1 (turn)
- **History note:** Photographs of US soldiers abusing detainees at Iraq's Abu Ghraib prison were broadcast on 28 April 2004, damaging the standing of the United States.

### Ana Montes Unmasked

- **Side:** LIO · **Ops:** 1 · **Status:** Draft
- **Effect:** e2-lio-009 · Opener. Side changed SAE -> LIO (the arrest is LIO's win; Montes spied for Cuba, not the SAE blocs; owner question). Design: Counter-intelligence win: LIO 1 and SAE -1 Ops this turn. Playable: marker "mole exposed"; spend lio 1; mod sae -1 min 1 (turn)
- **History note:** Ana Montes, a senior analyst at the US Defense Intelligence Agency, was arrested on 21 September 2001 for spying for Cuba; she was sentenced to 25 years and released in January 2023.

### Article 5 Invoked

- **Side:** LIO · **Ops:** 1 · **Status:** Draft
- **Effect:** e2-lio-002 · Opener. Design: Allies rally: LIO 1 and +1 Ops this turn. Playable: marker "allies rally"; spend lio 1; mod lio +1 (turn)
- **History note:** NATO invoked Article 5 of its founding treaty for the first time after the 11 September 2001 attacks, provisionally on 12 September and definitively on 2 October 2001.

### Big Bang Enlargement 2004

- **Side:** LIO · **Ops:** 4 · **Status:** Draft
- **Effect:** e2-lio-007 · Hot. Design: LIO 3 now and 1 at turn end; the permanent eastward shift (W1). Hot: an SAE holder wants the 4 Ops but hates the event. Playable: marker "eastward"; spend lio 3; on turnEnd \{ spend lio 1 \}
- **History note:** Seven countries, including the three Baltic states, joined NATO on 29 March 2004, and ten countries joined the European Union on 1 May 2004.

### Cedar Revolution

- **Side:** LIO · **Ops:** 2 · **Status:** Draft
- **Effect:** e2-lio-011 · Split/Gamble (SAE). Design: SAE may back the old order: a gamble that pays SAE 2 or hands LIO 2; or it steps back and LIO takes 1. Playable: marker "troops out"; ask sae "Back the old order?" -> v; if yes v \{ draw lio -> d; if d >= 4 \{ spend sae 2 \} else \{ spend lio 2 \} \} else \{ spend lio 1 \}
- **History note:** Mass protests in Lebanon after the assassination of former prime minister Rafik Hariri on 14 February 2005 led to the withdrawal of Syrian troops by the end of April 2005.

### China Joins the WTO

- **Side:** Neutral · **Ops:** 3 · **Status:** Draft
- **Effect:** e2-neu-001 · Split (LIO). Design: Both prosper, SAE more (LIO 1, SAE 2); LIO may grant permanent normal trade (LIO 1 and SAE 1 more). Playable: marker "open trade"; spend lio 1; spend sae 2; ask lio "Grant permanent normal trade?" -> v; if yes v \{ spend lio 1; spend sae 1 \}
- **History note:** China became the 143rd member of the World Trade Organization on 11 December 2001.

### Chinese Anti-Satellite Test

- **Side:** SAE · **Ops:** 2 · **Status:** Draft
- **Effect:** e2-sae-013 · Gamble. Design: The demonstration impresses (SAE 2) or the debris angers everyone (SAE 1, LIO 1). Playable: marker "debris field"; draw sae -> d; if d >= 3 \{ spend sae 2 \} else \{ spend sae 1; spend lio 1 \}
- **History note:** On 11 January 2007 China destroyed one of its own defunct weather satellites with a ground-launched missile, creating more than 3,000 pieces of trackable debris; it acknowledged the test on 23 January.

### Curveball

- **Side:** SAE · **Ops:** 2 · **Status:** Draft
- **Effect:** e2-sae-002 · Split/Gamble (LIO). Design: LIO may act on the single source: usually it is discredited (SAE 1, LIO -1 Ops), sometimes it holds (LIO 2); or LIO waits for corroboration and takes 1. Playable: ask lio "Act on the single source?" -> v; if yes v \{ draw sae -> d; if d >= 3 \{ marker "intelligence discredited"; spend sae 1; mod lio -1 min 1 (turn) \} else \{ spend lio 2 \} \} else \{ spend lio 1 \}
- **History note:** Claims that Iraq had mobile biological-weapons laboratories, presented to the UN Security Council on 5 February 2003, rested largely on an informant code-named Curveball whose account was later found to be fabricated.

### Estonian Cyberattacks 2007

- **Side:** SAE · **Ops:** 1 · **Status:** Draft
- **Effect:** e2-sae-004 · Gamble. Design: The attack lands (SAE 2) or hardens the target (LIO 1 and a cyber-defence tag, W3). Playable: draw sae -> d; if d >= 3 \{ marker "sites down"; spend sae 2 \} else \{ marker "cyber defence doctrine"; spend lio 1 \}
- **History note:** From 27 April 2007 Estonian government, bank and media websites were hit by weeks of denial-of-service attacks after a dispute over moving a Soviet war memorial in Tallinn.

### Euro Cash

- **Side:** LIO · **Ops:** 1 · **Status:** Draft
- **Effect:** e2-lio-012 · Hold. Design: LIO 1 now and 1 at turn end; a lasting "single currency" tag (W1). Playable: marker "single currency"; spend lio 1; on turnEnd \{ spend lio 1 \}
- **History note:** Euro notes and coins entered circulation on 1 January 2002 in twelve EU countries with around 300 million people.

### Fall of the Taliban

- **Side:** LIO · **Ops:** 3 · **Status:** Promoted · **Promoted:** https://github.com/astevegreen/terminal-dusk/pull/246
- **Effect:** e2-lio-014 · Gamble. Design: LIO 2; then a draw from LIO's deck: on 3 or more, a new government takes hold (LIO 1 more); otherwise the Taliban regroup across the border and the long war begins (SAE 1). Neptune Spear (e3-lio-002) carries the hunt for al-Qaeda's leader, so this card's gamble is about the new government, not the leaders. Playable: marker "Kabul taken"; spend lio 2; draw lio -> d; if d >= 3 \{ marker "new government"; spend lio 1 \} else \{ marker "insurgency regroups"; spend sae 1 \}
- **History note:** US and British air strikes on Afghanistan began on 7 October 2001. Backed by US special forces and air power, the Northern Alliance took Kabul on 13 November, and the Taliban gave up Kandahar, their last stronghold, in early December 2001.

### India-US Nuclear Deal

- **Side:** LIO · **Ops:** 3 · **Status:** Draft
- **Effect:** e2-lio-013 · Split (SAE). Design: LIO 2; SAE may court India too (SAE 1 but -1 Ops this turn) or concede the partner (LIO 1 more). Playable: marker "new partner"; spend lio 2; ask sae "Court India too?" -> v; if yes v \{ spend sae 1; mod sae -1 min 1 (turn) \} else \{ spend lio 1 \}
- **History note:** The United States and India announced a civil nuclear cooperation initiative on 18 July 2005; the Nuclear Suppliers Group granted India a waiver on 6 September 2008 and the bilateral "123 Agreement" was signed on 10 October 2008.

### Invasion of Iraq

- **Side:** SAE · **Ops:** 3 · **Status:** Draft
- **Effect:** e2-sae-001 · Hot. Design: SAE 2 and LIO -1 Ops this turn; a lasting "credibility" tag that Curveball and Abu Ghraib deepen (W1, W3). Playable: marker "coalition fractures"; spend sae 2; mod lio -1 min 1 (turn)
- **History note:** A US-led coalition invaded Iraq on 20 March 2003 and took Baghdad on 9 April 2003. The stated justification, Iraqi weapons of mass destruction, was not borne out.

### IPCC Report and Nobel 2007

- **Side:** Neutral · **Ops:** 1 · **Status:** Draft
- **Effect:** e2-neu-004 · Hold. Design: Both sides 1 at turn end (the agenda arrives later than the report). Playable: marker "climate consensus"; on turnEnd \{ spend lio 1; spend sae 1 \}
- **History note:** The IPCC's Fourth Assessment Report in 2007 called warming unequivocal and very likely human-caused; the panel shared the 2007 Nobel Peace Prize, announced on 12 October 2007.

### Kosovo Declares Independence

- **Side:** Neutral · **Ops:** 2 · **Status:** Draft
- **Effect:** e2-neu-007 · Plain. Design: Each side 1; the "precedent" tag is cited by Crimea (W3). Playable: marker "precedent set"; spend lio 1; spend sae 1
- **History note:** Kosovo declared independence from Serbia on 17 February 2008. The United States and most EU states recognised it; Serbia and Russia did not.

### Libya Disarms

- **Side:** LIO · **Ops:** 2 · **Status:** Draft
- **Effect:** e2-lio-006 · Plain. Design: LIO 2; sets a "disarmament bargain" tag that a later intervention card would break (W3). Playable: marker "programme surrendered"; spend lio 2
- **History note:** On 19 December 2003 Libya announced it would give up its nuclear, chemical and long-range missile programmes and admit international inspectors.

### Litvinenko Poisoning

- **Side:** SAE · **Ops:** 1 · **Status:** Draft
- **Effect:** e2-sae-005 · Split (LIO). Design: SAE 1; LIO may expel diplomats (LIO 1 now, SAE 1 at turn end as the feud deepens) or let it pass. Playable: marker "polonium"; spend sae 1; ask lio "Expel diplomats?" -> v; if yes v \{ spend lio 1; on turnEnd \{ spend sae 1 \} \} else \{ marker "unanswered" \}
- **History note:** Former Russian officer Alexander Litvinenko fell ill in London on 1 November 2006 and died on 23 November from polonium-210 poisoning; in 2021 the European Court of Human Rights found Russia responsible.

### Munich Speech 2007

- **Side:** SAE · **Ops:** 1 · **Status:** Draft
- **Effect:** e2-sae-011 · Opener. Design: SAE +1 Ops this turn. Playable: marker "unipolar moment over"; mod sae +1 (turn)
- **History note:** At the Munich Security Conference on 10 February 2007 President Putin attacked a "unipolar" world order and US dominance, in a speech widely seen as a turning point in Russia-West relations.

### Natanz Revealed

- **Side:** Neutral · **Ops:** 2 · **Status:** Draft
- **Effect:** e2-neu-006 · Hold. Design: SAE 1 now (a new client); LIO 1 at turn end (inspections and sanctions begin). Sets the Iran tag Stuxnet and the Iran deal build on (W3). Playable: marker "programme revealed"; spend sae 1; on turnEnd \{ spend lio 1 \}
- **History note:** An Iranian opposition group publicised a secret uranium-enrichment site at Natanz in August 2002; Iran acknowledged the facility to the IAEA in February 2003.

### North Korean Nuclear Test

- **Side:** SAE · **Ops:** 2 · **Status:** Draft
- **Effect:** e2-sae-007 · Gamble. Design: A three-way draw: big success (SAE 2), fizzle (SAE 1) or a backlash that unites LIO (LIO 1). Playable: marker "first test"; draw sae -> d; if d >= 4 \{ spend sae 2 \} else \{ if d \\<= 2 \{ spend lio 1 \} else \{ spend sae 1 \} \}
- **History note:** North Korea announced its withdrawal from the Non-Proliferation Treaty in January 2003 and conducted its first nuclear test on 9 October 2006.

### Oil at \$147

- **Side:** Neutral · **Ops:** 2 · **Status:** Draft
- **Effect:** e2-neu-005 · Split (SAE). Design: SAE (the producers) chooses: pump more (SAE 1, LIO 1) or ride the spike (SAE 2 but -1 Ops as the economy overheats). Playable: marker "oil spike"; ask sae "Open the taps?" -> v; if yes v \{ spend sae 1; spend lio 1 \} else \{ spend sae 2; mod sae -1 min 1 (turn) \}
- **History note:** Crude oil first traded above \$100 a barrel on 2 January 2008 and peaked near \$147 on 11 July 2008 before collapsing with the financial crisis.

### Olympic Summer 2008

- **Side:** SAE · **Ops:** 4 · **Status:** Draft
- **Effect:** e2-sae-003 · Hot. Beijing Olympics and Georgia war merged (owner question). Design: SAE 3 and +1 Ops this turn: confidence at its peak. Hot: LIO holders want the 4 Ops. Playable: marker "summer of 2008"; spend sae 3; mod sae +1 (turn)
- **History note:** The Beijing Olympics opened on 8 August 2008; the same week, Russian forces fought a five-day war with Georgia that ended in a ceasefire brokered by France.

### Peace Mission 2005

- **Side:** SAE · **Ops:** 3 · **Status:** Draft
- **Effect:** e2-sae-010 · Tempo. Design: SAE 2 and +1 Ops this turn; the entente becomes military (W1 tag). Playable: marker "joint exercise"; spend sae 2; mod sae +1 (turn)
- **History note:** In August 2005 Russia and China held Peace Mission 2005, their first joint military exercise, with around 10,000 troops in Russia's Far East and on China's Shandong peninsula.

### PEPFAR

- **Side:** LIO · **Ops:** 2 · **Status:** Draft
- **Effect:** e2-lio-010 · Split (SAE). Design: LIO 1; SAE may match it (SAE 1 but -1 Ops, the money has to come from somewhere) or let LIO take the credit (LIO 1 more). Playable: marker "clinics open"; spend lio 1; ask sae "Match it with your own aid?" -> v; if yes v \{ spend sae 1; mod sae -1 min 1 (turn) \} else \{ spend lio 1 \}
- **History note:** The US President's Emergency Plan for AIDS Relief was announced on 28 January 2003 with \$15 billion over five years for treatment and prevention, mainly in Africa.

### Petrocaribe

- **Side:** SAE · **Ops:** 2 · **Status:** Draft
- **Effect:** e2-sae-008 · Hold. Design: SAE 2 now; LIO 1 at turn end as the subsidies bite. Playable: marker "oil diplomacy"; spend sae 2; on turnEnd \{ spend lio 1 \}
- **History note:** Venezuela founded Petrocaribe on 29 June 2005, offering Caribbean states oil on preferential terms; in November 2005 the US-backed Free Trade Area of the Americas stalled at the Mar del Plata summit.

### SARS

- **Side:** Neutral · **Ops:** 1 · **Status:** Draft
- **Effect:** e2-neu-003 · Split (both). Design: Each side: report openly (that side 1) or hide it (+1 Ops now, the rival 1 at turn end when it leaks). Playable: marker "outbreak"; ask both "Report cases openly?" -> v; if yes v\[lio\] \{ spend lio 1 \} else \{ mod lio +1 (turn); on turnEnd \{ spend sae 1 \} \}; if yes v\[sae\] \{ spend sae 1 \} else \{ mod sae +1 (turn); on turnEnd \{ spend lio 1 \} \}
- **History note:** SARS emerged in Guangdong, China, in November 2002; by the time the WHO declared it contained on 5 July 2003, 8,098 cases and 774 deaths had been recorded.

### September 11

- **Side:** Neutral · **Ops:** 1 · **Status:** Draft
- **Effect:** e2-neu-002 · Opener. Design: Shock to both: each side 1. The era's opening card if the owner wants one (owner question). Playable: marker "shock"; spend lio 1; spend sae 1
- **History note:** On 11 September 2001 hijacked airliners were crashed into the World Trade Center in New York and the Pentagon, killing thousands of people.

### Smartphones and Social Networks

- **Side:** LIO · **Ops:** 2 · **Status:** Draft
- **Effect:** e2-lio-008 · Swing (both). Design: LIO 1; everyone's reach grows: +1 Ops for both sides this turn. Later information cards key off a "platforms" tag (W3). Playable: marker "everyone is connected"; spend lio 1; mod both +1 (turn)
- **History note:** Apple's first iPhone went on sale on 29 June 2007, and social networks grew rapidly in the same years, putting always-on communication into ordinary hands.

### Sovereign Wealth Funds

- **Side:** Neutral · **Ops:** 2 · **Status:** Draft
- **Effect:** e2-neu-008 · Split (LIO). Design: LIO may take the money (LIO 2 now, SAE 1 at turn end as leverage) or refuse it (LIO 1). Playable: marker "petro-dollars"; ask lio "Let them buy in?" -> v; if yes v \{ spend lio 2; on turnEnd \{ spend sae 1 \} \} else \{ spend lio 1 \}
- **History note:** As the credit crisis spread in late 2007, state funds bought stakes in Western banks, including Abu Dhabi's \$7.5 billion investment in Citigroup in November 2007 and China Investment Corporation's purchase of a Morgan Stanley stake in December 2007.

## Era 3 (45)

### (Future) Allied Drone Wall

- **Side:** LIO · **Ops:** 2 · **Status:** Draft
- **Effect:** ef-lio-001 · Hold. Optional future card (era "future", roles only). Design/Playable: marker "sensors along the frontier"; spend lio 1; on turnEnd \{ spend lio 1 \}
- **History note:** From 2024 NATO's eastern members announced joint plans for drone and sensor defences along the alliance's eastern frontier.

### (Future) Cable Cut in the Baltic

- **Side:** SAE · **Ops:** 1 · **Status:** Draft
- **Effect:** ef-sae-002 · Opener. Optional future card (era "future", roles only). Design/Playable: marker "anchor dragged"; mod lio -1 min 1 (turn)
- **History note:** On 25 December 2024 the Estlink 2 power cable and several data cables between Finland and Estonia were damaged; Finland boarded a tanker suspected of dragging its anchor across them.

### (Future) Heat Dome Summer

- **Side:** Neutral · **Ops:** 1 · **Status:** Draft
- **Effect:** ef-neu-002 · Swing (both). Optional future card (era "future", roles only). Design/Playable: marker "record heat"; mod both -1 min 1 (turn)
- **History note:** The years 2023 and 2024 were the warmest in the instrumental record, with prolonged heat waves across several continents.

### (Future) Open-Weight Model Leak

- **Side:** Neutral · **Ops:** 2 · **Status:** Draft
- **Effect:** ef-neu-001 · Swing (both). Optional future card (era "future", roles only). Design/Playable: marker "weights everywhere"; mod both +1 (turn)
- **History note:** From 2023 several leading AI developers released model weights openly, and leaked or open models spread capability far beyond their makers.

### (Future) Shadow Fleet

- **Side:** SAE · **Ops:** 2 · **Status:** Draft
- **Effect:** ef-sae-001 · Gamble. Optional future card (era "future", roles only). Design/Playable: draw sae -> d; if d >= 3 \{ marker "sanctions evaded"; spend sae 2 \} else \{ marker "tanker seized"; spend lio 1 \}
- **History note:** From 2022 a growing fleet of ageing, obscurely owned tankers carried Russian oil outside Western insurance and price-cap rules.

### (Future) Undersea Cable Patrols

- **Side:** LIO · **Ops:** 1 · **Status:** Draft
- **Effect:** ef-lio-002 · Opener. Optional future card (era "future", roles only). Design/Playable: marker "cables watched"; mod sae -1 min 1 (turn)
- **History note:** After a series of damaged cables in the Baltic Sea in late 2024, NATO states increased naval patrols of undersea infrastructure.

### AI Compute Race

- **Side:** Neutral · **Ops:** 2 · **Status:** Draft
- **Effect:** e3-neu-007 · Split (LIO). Design: LIO leads (LIO 1); it may tighten the compute controls (LIO 1 more, but SAE 1 as the rival learns to do more with less) or let the market run (SAE 1). Playable: marker "compute race"; spend lio 1; ask lio "Tighten compute controls?" -> v; if yes v \{ spend lio 1; spend sae 1 \} else \{ spend sae 1 \}
- **History note:** ChatGPT launched on 30 November 2022 and was estimated to have reached 100 million monthly users by January 2023; on 27 January 2025, after the Chinese company DeepSeek released a low-cost model, Nvidia's shares fell about 17 per cent, losing nearly \$600 billion in value.

### Annexation of Crimea

- **Side:** SAE · **Ops:** 3 · **Status:** Draft
- **Effect:** e3-sae-003 · Hold. Design: SAE 3; LIO 1 at turn end as sanctions begin. Would cash in the "hollow assurance" and "precedent" tags (W3). Playable: marker "borders redrawn"; spend sae 3; on turnEnd \{ spend lio 1 \}
- **History note:** Russian forces took control of Crimea in late February 2014; after a referendum on 16 March 2014 Russia annexed the peninsula on 18 March, and the UN General Assembly declared the referendum invalid on 27 March 2014.

### Arab Spring

- **Side:** Neutral · **Ops:** 2 · **Status:** Draft
- **Effect:** e3-neu-001 · Split (both). Design: Each side chooses whether to back the protesters: backing them scores 1 but costs 1 Ops this turn; standing by scores nothing. If exactly one side backs them, the other scores 1 at turn end as the old order regroups. Playable: marker "the square"; ask both "Back the protesters?" -> v; if yes v\[lio\] \{ spend lio 1; mod lio -1 min 1 (turn); if yes v\[sae\] \{ spend sae 1; mod sae -1 min 1 (turn) \} else \{ on turnEnd \{ spend sae 1 \} \} \} else \{ if yes v\[sae\] \{ spend sae 1; mod sae -1 min 1 (turn); on turnEnd \{ spend lio 1 \} \} \}
- **History note:** Protests that began in Sidi Bouzid, Tunisia in December 2010 spread across the Arab world; Tunisia's president fled on 14 January 2011, Egypt's resigned on 11 February 2011, and Libya's was killed in October 2011.

### AUKUS

- **Side:** LIO · **Ops:** 1 · **Status:** Draft
- **Effect:** e3-lio-010 · Hold. Design: LIO 1 now and 1 at turn end: a pact that pays slowly (W1). Playable: marker "pact"; spend lio 1; on turnEnd \{ spend lio 1 \}
- **History note:** Australia, the United Kingdom and the United States announced the AUKUS security partnership on 15 September 2021, including a plan for Australian nuclear-powered submarines; Australia cancelled a French submarine contract the same day.

### Belt and Road

- **Side:** SAE · **Ops:** 3 · **Status:** Draft
- **Effect:** e3-sae-002 · Split (LIO). Sri Lanka/Zambia row folded in. Design: SAE 3; LIO may expose the debt traps: LIO 1 at turn end, but -1 Ops this turn spent on the campaign. Playable: marker "corridors"; spend sae 3; ask lio "Expose the debt traps?" -> v; if yes v \{ mod lio -1 min 1 (turn); on turnEnd \{ spend lio 1 \} \} else \{ marker "unanswered" \}
- **History note:** China's leader announced the "Silk Road Economic Belt" in Astana on 7 September 2013 and a maritime counterpart in Jakarta that October; in December 2017 Sri Lanka handed the Chinese-financed port of Hambantota to a Chinese company on a 99-year lease.

### Chip Chokepoint

- **Side:** LIO · **Ops:** 3 · **Status:** Draft
- **Effect:** e3-lio-006 · Split/Gamble (LIO). 5G/Huawei row folded in. Design: LIO may bring the allies in: a gamble between a sealed chokepoint (LIO 3) and leaky controls (LIO 1); or go alone for a sure 2. Playable: ask lio "Bring the allies in?" -> v; if yes v \{ draw lio -> d; if d >= 3 \{ marker "chokepoint sealed"; spend lio 3 \} else \{ marker "controls leak"; spend lio 1 \} \} else \{ spend lio 2 \}
- **History note:** The United States added Huawei to its export-control Entity List on 16 May 2019 and on 7 October 2022 imposed sweeping controls on advanced chips and chip-making tools bound for China, tightened again in October 2023.

### COVID-19

- **Side:** Neutral · **Ops:** 3 · **Status:** Draft
- **Effect:** e3-neu-002 · Split (both). Design: Each side chooses: close the borders (that side 1 and -1 Ops this turn) or keep them open (that side 2 but the rival 1 as the outbreak spreads). Big Ops because the whole world stopped. Playable: marker "pandemic"; ask both "Close the borders?" -> v; if yes v\[lio\] \{ spend lio 1; mod lio -1 min 1 (turn) \} else \{ spend lio 2; spend sae 1 \}; if yes v\[sae\] \{ spend sae 1; mod sae -1 min 1 (turn) \} else \{ spend sae 2; spend lio 1 \}
- **History note:** The World Health Organization declared COVID-19 a pandemic on 11 March 2020, when about 118,000 cases had been reported in 114 countries; millions of deaths followed worldwide.

### Defence of Kyiv

- **Side:** LIO · **Ops:** 4 · **Status:** Promoted · **Promoted:** https://github.com/astevegreen/terminal-dusk/pull/246
- **Effect:** e3-lio-014 · Hot. Design: LIO 2 now and 1 at turn end, and SAE -1 Ops this turn: the quick war fails. Hot: an SAE holder wants the 4 Ops but hands LIO the event. If SAE plays it: no SAE -1 Ops (LIO 2 and 1 at turn end). The mirror of Full-Scale Invasion (SAE 3, LIO -1 Ops, LIO 1 at turn end). Playable: marker "the capital holds"; spend lio 2; if played lio \{ mod sae -1 min 1 (turn) \}; on turnEnd \{ spend lio 1 \}; once-only
- **History note:** Russian forces advancing from the north in the first days of the invasion of 24 February 2022 were stopped short of Kyiv, where a military convoy about 60 kilometres long stalled; by early April 2022 Russia had withdrawn from the whole Kyiv region.

### Eurozone Crisis

- **Side:** SAE · **Ops:** 2 · **Status:** Draft
- **Effect:** e3-sae-013 · Split (LIO). Design: LIO bails out (LIO 1 but -1 Ops this turn) or lets the strategic assets go (SAE 2). Playable: marker "troika"; ask lio "Bail out Greece?" -> v; if yes v \{ spend lio 1; mod lio -1 min 1 (turn) \} else \{ marker "port sold"; spend sae 2 \}
- **History note:** Greece agreed its first €110 billion bailout from eurozone countries and the IMF on 3 May 2010; in 2016 China's COSCO bought a 67 per cent stake in the Piraeus Port Authority.

### Fall of Kabul

- **Side:** SAE · **Ops:** 1 · **Status:** Draft
- **Effect:** e3-sae-010 · Opener. Design: SAE 1 and LIO -1 Ops this turn: resolve questioned. Playable: marker "resolve questioned"; spend sae 1; mod lio -1 min 1 (turn)
- **History note:** Taliban forces entered Kabul on 15 August 2021 as the Afghan government collapsed during the withdrawal of US and allied forces.

### Fall of the Assad Regime

- **Side:** LIO · **Ops:** 2 · **Status:** Draft
- **Effect:** e3-lio-013 · Swing. Design: LIO 2 and SAE -1 Ops this turn: a client lost. Playable: marker "foothold lost"; spend lio 2; mod sae -1 min 1 (turn)
- **History note:** Syrian rebel forces took Damascus on 8 December 2024 and President Bashar al-Assad fled to Russia, ending more than fifty years of his family's rule; the future of Russia's air and naval bases in Syria became uncertain.

### Fall of the Caliphate

- **Side:** LIO · **Ops:** 2 · **Status:** Promoted · **Promoted:** https://github.com/astevegreen/terminal-dusk/pull/246
- **Effect:** e3-lio-016 · Plain. Design: LIO 2. Both sides fought the caliphate, so the card reads the lasting "proxy war" tag (Syrian Intervention, W3): if it is recorded, SAE 1 as Moscow claims a share of the victory. Playable: marker "caliphate falls"; spend lio 2; if has "proxy war" \{ spend sae 1 \}
- **History note:** The Islamic State group took Mosul in June 2014 and declared a caliphate. A US-led coalition formed that September backed the forces that retook Mosul in July 2017 and Raqqa in October 2017; its last territory, Baghuz in Syria, fell on 23 March 2019.

### First BRIC Summit (Yekaterinburg)

- **Side:** SAE · **Ops:** none · **Status:** Idea
- **History note:** 2009 · Economic blocs. In the wake of the 2008 Wall Street crash, Brazil, Russia, India, and China form a diplomatic bloc to challenge G7 dominance over IMF voting shares and reserve currencies.

### Full-Scale Invasion

- **Side:** SAE · **Ops:** 4 · **Status:** Draft
- **Effect:** e3-sae-004 · Hot. Design: SAE 3 and LIO -1 Ops this turn; LIO 1 at turn end as the West rallies. Hot: 4 Ops for LIO holders who can stomach the event. Playable: marker "full-scale war"; spend sae 3; mod lio -1 min 1 (turn); on turnEnd \{ spend lio 1 \}
- **History note:** Russia launched a full-scale invasion of Ukraine on 24 February 2022, twenty days after Russia and China declared a partnership with "no limits" in Beijing on 4 February 2022.

### Ghost Stories

- **Side:** LIO · **Ops:** 2 · **Status:** Draft
- **Effect:** e3-lio-003 · Split (LIO). Design: LIO 2; LIO may trade them for its own people on a Vienna runway (each side 1 at turn end) or jail them. Playable: marker "sleepers exposed"; spend lio 2; ask lio "Trade them?" -> v; if yes v \{ on turnEnd \{ spend lio 1; spend sae 1 \} \} else \{ marker "no exchange" \}
- **History note:** On 27 June 2010 the FBI arrested ten Russian agents who had lived under false identities in the United States; on 9 July 2010 they were exchanged in Vienna for four people held in Russia.

### Global Financial Crisis

- **Side:** SAE · **Ops:** 2 · **Status:** Draft
- **Effect:** e3-sae-001 · Swing (both). Design: Both sides -1 Ops this turn and SAE 1: the crisis is everyone's, the credibility loss is LIO's. Era 3's natural opening card (owner question). Playable: marker "credit crunch"; mod both -1 min 1 (turn); spend sae 1
- **History note:** Lehman Brothers filed for bankruptcy on 15 September 2008, the largest in US history, and the first G20 leaders' summit met in Washington in November 2008 to coordinate the response.

### Hong Kong Security Law

- **Side:** SAE · **Ops:** 2 · **Status:** Draft
- **Effect:** e3-sae-011 · Split (LIO). Design: SAE 2; LIO may sanction (LIO 1 now, SAE 1 at turn end as it shrugs them off) or not. Playable: marker "promise ended"; spend sae 2; ask lio "Impose sanctions?" -> v; if yes v \{ spend lio 1; on turnEnd \{ spend sae 1 \} \} else \{ marker "no sanctions" \}
- **History note:** China's national security law for Hong Kong was passed and took effect on 30 June 2020, criminalising secession, subversion, terrorism and collusion with foreign forces.

### Hypersonics on Parade

- **Side:** SAE · **Ops:** 1 · **Status:** Draft
- **Effect:** e3-sae-012 · Gamble. Design: A three-way draw: the display awes (SAE 2), it is ordinary (SAE 1) or it spurs an answering build-up (LIO 1). Playable: marker "new missiles"; draw sae -> d; if d >= 4 \{ spend sae 2 \} else \{ if d \\<= 2 \{ spend lio 1 \} else \{ spend sae 1 \} \}
- **History note:** China displayed the DF-17 hypersonic glide-vehicle missile for the first time at its 1 October 2019 National Day parade in Beijing.

### January 6th Capitol Riot

- **Side:** SAE · **Ops:** none · **Status:** Idea
- **History note:** 2021 · Domestic polarization. The violent breach of the U.S. Capitol following a contested presidential election provides authoritarian adversaries with powerful propaganda regarding the fragility and polarization of Western democratic models.

### Migration Crises

- **Side:** Neutral · **Ops:** 1 · **Status:** Draft
- **Effect:** e3-neu-004 · Hold. Side changed SAE -> Neutral. Design: LIO -1 Ops this turn under the strain; LIO 1 at turn end as the arrivals are absorbed. Would read a "proxy war" tag (W3). Playable: marker "a million arrivals"; mod lio -1 min 1 (turn); on turnEnd \{ spend lio 1 \}
- **History note:** In 2015 just over one million refugees and migrants reached Europe by sea, more than 800,000 of them via Greece, and about half of them from Syria; at least 3,700 died or went missing at sea. By 2024 more than 7 million people had left Venezuela since its economic collapse began in 2014, most of them for other Latin American countries.

### Neptune Spear

- **Side:** LIO · **Ops:** 1 · **Status:** Draft
- **Effect:** e3-lio-002 · Gamble. Design: A real gamble: the raid succeeds (LIO 2) or fails in public (SAE 1). Playable: draw lio -> d; if d >= 2 \{ marker "raid succeeds"; spend lio 2 \} else \{ marker "raid fails"; spend sae 1 \}
- **History note:** On 2 May 2011 US special forces raided a compound in Abbottabad, Pakistan and killed Osama bin Laden, the leader of al-Qaeda.

### Nord Stream Sabotage & LNG Pivot

- **Side:** Neutral · **Ops:** none · **Status:** Idea
- **History note:** 2022 · Energy and chokepoints. Subsea explosions sever Russia's Baltic gas pipelines to Germany at the peak of the 2022 energy crisis, permanently ending Moscow's pipeline grip on Europe while triggering an industrial cost shock across the EU.

### Nordic Accession

- **Side:** LIO · **Ops:** 2 · **Status:** Draft
- **Effect:** e3-lio-009 · Plain. Design: LIO 2; an "enlargement" tag extended (W1). Playable: marker "Baltic lake"; spend lio 2
- **History note:** Finland and Sweden applied to join NATO in May 2022; Finland joined on 4 April 2023 and Sweden on 7 March 2024.

### October 7 and Gaza

- **Side:** Neutral · **Ops:** 2 · **Status:** Draft
- **Effect:** e3-neu-009 · Neutral. Owner addition ([deck-plan.md](http://deck-plan.md), Owner question 14: "Ceasefire choice"). Design: each side chooses whether to press for a ceasefire. Pressing costs that side 1 point now but its points count 1 less (never below 1) for the rest of the turn; declining lets the other side spend 1 point. Playable: marker "the region on edge"; ask both "Press for a ceasefire?" -> v; for each side: if yes v\[side\] \{ spend side 1; mod side -1 min 1 (turn) \} else \{ spend other side 1 \}
- **History note:** On 7 October 2023 Hamas-led attacks on Israel killed about 1,200 people and took 251 hostages. The war in Gaza that followed killed tens of thousands of people, according to Gaza's health ministry, and displaced most of its 2.1 million people.

### Parallel Plumbing

- **Side:** SAE · **Ops:** 2 · **Status:** Draft
- **Effect:** e3-sae-009 · Split (LIO). First BRIC Summit row folded in. Design: SAE 2; LIO may join the bank (LIO 1 and SAE 1 more: legitimacy for both) or stay out. Playable: marker "parallel plumbing"; spend sae 2; ask lio "Join the bank?" -> v; if yes v \{ spend lio 1; spend sae 1 \} else \{ marker "stayed out" \}
- **History note:** Brazil, Russia, India and China held their first BRIC summit in Yekaterinburg on 16 June 2009; the China-led Asian Infrastructure Investment Bank opened on 16 January 2016 with 57 founding members, and China has built its own cross-border payment system.

### Paris Agreement

- **Side:** Neutral · **Ops:** 1 · **Status:** Draft
- **Effect:** e3-neu-003 · Split (LIO). Design: LIO decides: stay in (LIO 1 but -1 Ops this turn) or walk out (SAE 1 as the leadership passes). Playable: marker "pledges"; ask lio "Stay in the agreement?" -> v; if yes v \{ spend lio 1; mod lio -1 min 1 (turn) \} else \{ spend sae 1 \}
- **History note:** The Paris Agreement on climate change was adopted on 12 December 2015 and entered into force in November 2016; the United States announced its withdrawal in June 2017, rejoined in February 2021 and announced a second withdrawal in 2025.

### Populist Wave

- **Side:** Neutral · **Ops:** 2 · **Status:** Draft
- **Effect:** e3-neu-005 · Split (SAE). Was "Brexit" (SAE); Jan 6 and 2000 election rows folded in. Design: SAE may amplify the turmoil online (SAE 1 and LIO -1 Ops this turn) or stand back (LIO 1 as institutions hold). The card judges no voter (owner question). Playable: marker "ballot shock"; ask sae "Amplify it online?" -> v; if yes v \{ spend sae 1; mod lio -1 min 1 (turn) \} else \{ spend lio 1 \}
- **History note:** The United Kingdom voted to leave the European Union on 23 June 2016 by 51.9 per cent to 48.1, and on 1 June 2018 a coalition of the Five Star Movement and the League took office in Italy. On 6 January 2021 a crowd stormed the US Capitol during the certification of the presidential election; on 8 January 2023 supporters of Brazil's defeated former president stormed the country's Congress, Supreme Court and presidential palace.

### Private Constellation

- **Side:** LIO · **Ops:** 2 · **Status:** Draft
- **Effect:** e3-lio-011 · Hold. Design: LIO 1 now and 1 at turn end; a "private space" tag (W3). The dependence on one company is the design-layer sting (owner question on company names). Playable: marker "constellation"; spend lio 1; on turnEnd \{ spend lio 1 \}
- **History note:** SpaceX launched the first 60 Starlink satellites on 23 May 2019; within days of Russia's February 2022 invasion the service was activated in Ukraine and became an important part of its communications.

### Rare Earth Squeeze

- **Side:** SAE · **Ops:** 2 · **Status:** Draft
- **Effect:** e3-sae-007 · Split (LIO). Design: LIO gives way (SAE 2) or holds firm and goes short (LIO -1 Ops this turn, but SAE only 1). Playable: marker "supply squeezed"; ask lio "Give way?" -> v; if yes v \{ spend sae 2 \} else \{ mod lio -1 min 1 (turn); spend sae 1 \}
- **History note:** After a Chinese trawler collided with Japanese coastguard vessels near disputed islands on 7 September 2010, Japanese importers reported a halt in Chinese rare-earth shipments that lasted into late September; China denied an embargo, and later analysts have disputed how complete the halt was.

### Revolution of Dignity

- **Side:** LIO · **Ops:** 2 · **Status:** Promoted · **Promoted:** https://github.com/astevegreen/terminal-dusk/pull/246
- **Effect:** e3-lio-015 · Split/Gamble (SAE). Design: LIO 2: Ukraine turns west. SAE may stir unrest in the east, a gamble on SAE's own deck: on 4 or more, SAE 1 as the east breaks away; otherwise LIO 1 as the country unites against it. Annexation of Crimea (e3-sae-003) is SAE's answer and stays unchanged. Playable: marker "turned west"; spend lio 2; ask sae "Stir unrest in the east?" -> v; if yes v \{ draw sae -> d; if d >= 4 \{ spend sae 1 \} else \{ spend lio 1 \} \}
- **History note:** Protests began on Kyiv's Maidan square on 21 November 2013, after Ukraine's government dropped plans to sign an association agreement with the European Union. After more than 100 people were killed in February 2014, the president fled to Russia and parliament removed him on 22 February; Ukraine signed the agreement that year.

### Sochi Winter Olympics & Doping Scandal

- **Side:** Neutral · **Ops:** none · **Status:** Idea
- **History note:** 2014 · Mega-event prestige. Intended as Putin's \$50 billion prestige triumph, the Games are immediately followed by the seizure of Crimea and later tarnished by revelations of a state-sponsored doping apparatus that gets Russia banned from competing under its flag.

### Stuxnet

- **Side:** LIO · **Ops:** 2 · **Status:** Draft
- **Effect:** e3-lio-001 · Gamble. Design: The sabotage works (LIO 2) or the weapon escapes and everyone learns from it (SAE 1, a "cyberweapon loose" tag W3). Playable: draw lio -> d; if d >= 3 \{ marker "centrifuges spin apart"; spend lio 2 \} else \{ marker "cyberweapon loose"; spend sae 1 \}
- **History note:** The Stuxnet worm, discovered in June 2010, damaged uranium-enrichment centrifuges at Iran's Natanz plant; no government has officially acknowledged creating it.

### Syrian Intervention

- **Side:** SAE · **Ops:** 3 · **Status:** Draft
- **Effect:** e3-sae-008 · Hold. Design: SAE 2 now and 1 at turn end; a "foothold" tag that Assad's fall removes (W1, W3). Playable: marker "proxy war"; spend sae 2; on turnEnd \{ spend sae 1 \}
- **History note:** Russia began air strikes in Syria on 30 September 2015 in support of the Assad government, its first major military operation outside the former Soviet Union since the Cold War.

### Tariff Shock

- **Side:** Neutral · **Ops:** 2 · **Status:** Draft
- **Effect:** e3-neu-008 · Split (SAE). TPP and "Return of Trump" rows folded in. Roles only: names no person. Design: LIO -1 Ops this turn; SAE may retaliate (SAE 1 but -1 Ops too) or hold fire and court the rest of the world (SAE 1 at turn end). Playable: marker "tariff wall"; mod lio -1 min 1 (turn); ask sae "Retaliate?" -> v; if yes v \{ spend sae 1; mod sae -1 min 1 (turn) \} else \{ on turnEnd \{ spend sae 1 \} \}
- **History note:** On 2 April 2025 the U.S. President announced a 10 per cent tariff on imports from almost all countries, effective 5 April, with higher rates for many trading partners announced for 9 April; the rates changed repeatedly in the following months.

### The Fukushima Daiichi Nuclear Disaster

- **Side:** Neutral · **Ops:** none · **Status:** Idea
- **History note:** 2011 · Systemic shock. A massive earthquake and tsunami trigger a triple meltdown in Japan, prompting Germany and other industrial powers to abruptly abandon or phase out nuclear energy and altering global liquefied natural gas (LNG) markets.

### The Leaks

- **Side:** SAE · **Ops:** 1 · **Status:** Draft
- **Effect:** e3-sae-005 · Tempo. WikiLeaks row folded in. Design: SAE 1 after every card played this turn, by either side (W2): each new story lands on the last. Playable: marker "surveillance exposed"; on cardPlayed (turn) \{ spend sae 1 \}
- **History note:** WikiLeaks began publishing some 250,000 US diplomatic cables on 28 November 2010; in June 2013 documents leaked by Edward Snowden revealed large-scale US surveillance programmes.

### The October 7th Attacks & Gaza War

- **Side:** SAE · **Ops:** none · **Status:** Idea
- **History note:** 2023 · Regional war. Hamas's unprecedented cross-border attack shatters Israel's security paradigm, igniting a devastating multi-front war across the Middle East involving Hezbollah, the Houthis, and direct missile exchanges with Iran.

### The Return of Donald Trump / "America First" Realignment

- **Side:** Neutral · **Ops:** none · **Status:** Idea
- **History note:** 2017 / 2025 · Grand strategy. Sweeping protectionist tariffs, open skepticism of traditional alliances like NATO, and a transactional approach to foreign policy fundamentally disrupt decades of bipartisan U.S. internationalism.

### WikiLeaks & "Cablegate"

- **Side:** SAE · **Ops:** none · **Status:** Idea
- **History note:** 2010 · Information warfare and leaks. The mass publication of classified U.S. diplomatic cables and military logs disrupts sensitive foreign relations and inaugurates the era of weaponized digital leaks.

## No era (1)

### Hallyu Wave

- **Side:** LIO · **Ops:** none · **Status:** Idea
