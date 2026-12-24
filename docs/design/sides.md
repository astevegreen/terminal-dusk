# Sides

Promoted on 2026-10-16 from the Decided section of the Notion page "Sides". From now on this file is the source
of truth; edit it here. The special abilities were decided on 2026-11-21 (owner, in chat:
"Take all recommendations"; docs/proposals/special-abilities.md).

## The two sides

- **LIO** (Liberal International Order): the US-led bloc of real states.
- **SAE** (Strategic Authoritarian Entente): Russia and China as one unified side. One player, one pool of
  influence, and no built-in friction between the two partners.

## Asymmetry

- Both sides play by the same core rules.
- Each side has exactly **one special ability** of its own (owner, 21 Nov 2026):
  - **LIO: Resilient institutions.** The first time in a turn that a draw from LIO's own Contingency deck shows a 1,
    that card is set aside and LIO draws again. In a card's event it follows whose card play it is (owner,
    26 Nov 2026; docs/design/contingency-deck.md, "Whose bonuses apply"): it works only on a draw from LIO's own deck in
    the event of a card LIO played. It never works on a draw from SAE's deck or the World deck, even in a card LIO
    played (for example the SAE draw that settles SAE's choice in e1-lio-004, or an SAE card's draw that LIO's play
    sends to the World deck), and never in the event of a card SAE played, even on a draw from LIO's own deck.
    Nor does it work on a draw from LIO's own deck made for SAE, settling SAE's result or choice in a neutral card
    LIO played (e1-neu-003, e2-neu-003, e2-neu-005, e3-neu-001, e3-neu-002, e3-neu-005). When
    an event makes both sides draw, only LIO's own draw can redraw (owner, 26 Nov 2026, in chat: "LIO's own draw
    only"; "No redraw", three times). Draws outside card events (interventions, realignments, the tech race)
    are unchanged: LIO's own deck only. It does not apply to a crisis draw (where a 1 is LIO's best
    result), and a crisis draw does not use up the once-per-turn redraw (owner, 21 Nov 2026, in chat: "Take all").
    In the same way, in a card's event it does not apply to a draw whose 1 is at least as good for LIO as any other
    number the deck could show: nothing a higher number brings helps LIO, and nothing a 1 brings hurts LIO. Then the
    1 stands, and the draw does not use up the once-per-turn redraw (owner, 12 Dec 2026, plan decision 8: "I approve
    all recommendations"; #1201). So a 1 stands in Tariff Shock (3 or more is LIO's penalty), in SARS when LIO
    hides (3 or more gives SAE a point), in Kyoto Protocol when LIO does not commit, and in the Asian Financial
    Crisis when SAE bails out. When a higher number also helps LIO (Kyoto Protocol when LIO commits, the Asian
    Financial Crisis when SAE refuses), LIO still redraws its 1, even when it helps SAE too. The engine weighs only
    what it can tell for certain (points spent, a spend worth more or less, a turn-end spend); when a number brings
    anything else, or the same kind of result in a different amount, it cannot tell, and LIO redraws as before.
  - **SAE: Unified command.** After SAE plays one of its own cards for its event, the next card SAE plays for its
    action points in the same turn counts 1 more. Only card plays after the lead cards count: an SAE lead
    card does not set it up (owner, 21 Nov 2026, in chat).
  - The numbers in them (SAE's 1 more, LIO's once per turn) stand (owner, 27 Nov 2026, in chat: "Keep both").
    The Medium-against-Medium run on the six-region map, with the AI playing for Unified command (#628), gave LIO
    94, SAE 102, 4 draws (LIO 47%, 200 games); both abilities off, before that fix (26 Nov, ae2a917), it was 53%. Hard against Hard gave LIO 60%
    (60-38, 2 draws, 100 games, seeds hh6r-1 and hh6r-2 at b9af85e), read as the Hard AI playing SAE less well
    than LIO, an AI task rather than a rules change.
- Both abilities are automatic: the player never chooses to use them. They are deliberately different in kind.
- Both players can always see each side's ability, and whether it was used this turn.
- The abilities are "fixed per scenario" (owner): the same two in every scenario for now. The scenario data names
  them, so a later scenario can change them (owner, 21 Nov 2026, in chat).
- Beyond that, the sides differ only through the cards, the starting map and the eras.

## For the engine

- There are exactly two sides. Code should name them by a side ID (`lio` and `sae`), never by "player 1" and
  "player 2".
- Turn order between the sides is in docs/design/core-loop.md (LIO plays first; a tie on lead cards goes to the
  side behind on the score track, else by turn).

## Not decided yet

- Card wording that names real states needs care for store approval; the legal review before the first store
  submission covers it. Future-era cards name roles, not people.
