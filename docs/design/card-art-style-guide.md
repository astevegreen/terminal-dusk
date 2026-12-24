# Card art style guide

How every card picture is made, so 96 pictures look like one set. It works inside `art-direction.md` (the map and the era
themes) and the pipeline in `docs/workflow.md`, "Art and audio pipeline". Issue: #1106.

**Status: draft. The owner has not picked a style yet.** Three are proposed below; the pick is recorded here, and the
other two are then removed.

## What a card picture has to do

- **Read at a glance.** On a phone the picture is 96 pixels wide, about the size of a postage stamp. If the subject isn't
  clear at that size, the picture fails, however good it looks large.
- **Show one subject.** One object or one place, large, with a simple outline. Not a collage and not a crowd scene.
- **Carry its era's mood** through its colours and light.
- **Add to the words, not repeat them.** The card already prints its name, side, era and rules beside the picture.
- **Stay free of text.** No letters, numbers, signs, headlines or readable screens.

## Shape and safe area

Measured on 24 December 2026 on all 96 cards, in the real card face and each era's own theme.

| Screen                | Picture area as the card opens  | Shape (width ÷ height) |
| --------------------- | ------------------------------- | ---------------------- |
| Phone, 844x390        | 96 wide, 133 to 184 tall        | 0.52 to 0.72           |
| Desktop, 1280x800     | 160 wide, 142 to 292 tall       | 0.55 to 1.13           |
| Full rules open, both | 72 to 160 wide, 112 to 309 tall | 0.38 to 1.14           |

The area is upright on a phone and upright to nearly square on a desktop. Its height follows the card's text, so it
differs from card to card and the edges are cropped. The era name, the badges, the points and the buttons sit beside the
picture: **nothing covers it.** Its corners are slightly rounded.

- **Make every picture upright, 3:4,** at least 960x1280 pixels, which is sharp on a 4K screen.
- **Keep the subject in the middle:** the middle 70% of the width and the middle two thirds of the height. That part shows
  whenever a card first opens.
- **Keep the one thing that matters most in the middle half of the width.** With a long card's full rules open, only that
  much is left.
- **Fill the rest with plain background,** so nothing is missed when it is cropped.

The older prompts in `assets/prompts/` ask for 3:2 landscape. That is wrong for this card: on a phone, more than half of such a
picture would be cut away. They are rewritten to this guide after the pick.

## Colour and light in each era

The ground is dark in every era, so a picture sits naturally in the dark game screen. The game may also lay one light
colour treatment over all pictures, in code.

| Era                             | Ground and main colours                   | Light                                                 |
| ------------------------------- | ----------------------------------------- | ----------------------------------------------------- |
| Era 1 (1991–2001)               | Near-black green, moss green, pale green  | One soft pool of light in the dark, like a desk lamp  |
| Era 2 (2001–2008)               | Deep navy, slate blue, cool white         | Clear, cool and even, like a studio or first light    |
| Era 3 (2008–2025) and 2025–2027 | Charcoal, cold grey, thin touches of teal | Low and cold: night, the hour before dawn, a far glow |

The picture borrows the era's colours, not its furniture: no terminal windows, news tickers, charts or card frames
inside a picture.

## Showing a side without real emblems

- **One accent colour, on one thing, in about a tenth of the picture:** light blue for an LIO card, warm red for an SAE
  card. Neutral cards use neither; they may have one small warm or white light.
- **Red and blue mean the sides, so they are never used as decoration.** In Era 2 the ground is navy, so an LIO accent has
  to be clearly lighter than it.
- **The accent is never the only sign.** The card's edge and the words "LIO card" already say the side.
- **A country is shown by its places, weather, buildings and objects,** never by its flag, coat of arms, uniform badges
  or party symbols. The same goes for alliances and unions: no ring of stars, no compass star. The game's own side
  emblems stay out of the pictures too.
- **Neither side is drawn as the villain.** An SAE card has the same dignity, light and care as an LIO card.

## War, terror and mass killing

These cards are about real deaths, and some players will have lost someone.

- **Show before or after, never the moment.** No impact, explosion, shooting, collapse or falling.
- **Show no victims:** no bodies, blood, wounded, grieving faces or people being hurt or running.
- **Let one quiet thing carry it:** a candle, a lit window, an empty chair, a road, a field.
- **No glory and no spectacle.** No heroic weapons, no beautiful fire, no low angles that make a machine look grand.
- **Never name the culprit or take a side in the picture.** Cards about atrocities have no side accent. Nor does a war card where red would look like fire or blame: Full-Scale Invasion has one pale lit window instead.
- **Leave out real memorials, and real personal things** such as missing-person notices.
- **September 11:** no towers, aircraft, smoke or rubble, not even as a reflection or an outline.
- **Full-Scale Invasion:** the quiet hour before it. No damage, fire, missiles or firing.
- **The mass-killing cards** (such as Rwandan Genocide, Srebrenica and Dayton, October 7 and Gaza): a place or an object
  only. The owner sees each of these before it goes in the game.

## Never shown

- Real people, or anyone who could be taken for one, including in statues, portraits, posters and silhouettes. Figures
  are avoided; where a card needs them, they are small, seen from behind and faceless.
- Text, letters, numbers, or anything that looks like writing.
- Logos, brands, product designs, real news graphics, real flags and emblems.
- Anything from Twilight Struggle: its art, card designs, frames, map or wording. Never give it to an image tool as an
  example, by name or as a picture.
- Gore, cruelty or humiliation. Abu Ghraib, for example, is an empty corridor, never a prisoner.
- Copies of a famous photograph, or "in the style of" a named artist.

## Three styles to choose from

All three are dark, use the era colours above and sit beside glowing green text. The sample scenes are the same in each.

### A. Night Print (recommended)

A bold, modern poster print: a few big flat shapes, four or five colours, strong dark shapes against one light. It looks
like a night-time travel poster for a tense world.

- **Strengths:** should be the clearest at phone size, and the easiest to keep alike over 96 cards, because there is
  little detail to drift. A flat shape has no face to recognise.
- **Risks:** it can look too cheerful or too stylish for the grave cards. Pushed too far, it can look like old propaganda.

### B. Phosphor Line

A drawing made of thick glowing lines on black, as if an old computer display had drawn it. Green in Era 1, white in Era 2 and teal in Era 3.

- **Strengths:** the closest match to the game's green terminal. Faces and gore are hard to draw this way, so sober cards
  stay sober.
- **Risks:** thin lines vanish at phone size. Over 96 cards the pictures may all look the same, and image tools tend to add fake computer writing to this look. A side's accent colour is also harder to see when everything is a glowing line.

### C. Quiet Canvas

A dark, realistic painting of a place or an object, with soft light and visible brush strokes. It feels like a history
book's cover.

- **Strengths:** the most feeling and the strongest sense of real history. The best of the three on a big screen.
- **Risks:** the hardest to keep alike over 96 cards, and it can turn to mud at phone size. It is also the likeliest to
  produce lifelike faces, real flags or stray writing, so more pictures get thrown away. The project's own earlier advice (`docs/workflow.md`) was to choose a stylised, flat or illustrated look, which this is not.

**Why A:** the phone picture is tiny and there are 96 of them, and A is built for both. This is a judgement from the
styles' nature: no picture has been made yet, so the bake-off can overturn it.

## The bake-off

Five cards that test different things: Maastricht Treaty (an abstract idea), Handover of Hong Kong (a place), September
11 (mourning), Stuxnet (a machine) and Full-Scale Invasion (war). The 15 prompts are in `assets/prompts/bake-off.md`.

Judge the phone size first:

1. Can you tell what each picture is at phone size, without reading the name?
2. Do the five look like one set?
3. Are September 11 and Full-Scale Invasion respectful?
4. Is every picture free of faces, writing, flags and emblems?
5. Would you still like it after 96 cards?

**The image tool is a second choice.** `docs/workflow.md` asks for the same five cards in Gemini and in one other tool,
because changing tools halfway breaks the set. Pick the style first, with Gemini; then make only the winning style's five
in the other tool.

## After the pick

1. Record the owner's pick here, in their words, with the tool. Keep the five approved pictures as the reference images
   for every later prompt.
2. Rewrite the older prompts with `/art-prompts`, telling it to redo them: 3:4, the picked style, and this guide.
3. Make the full batches only once the new card list is final (`docs/design/cards/overhaul.md`).
4. Check each picture at 96 pixels wide against "Never shown" before it goes in.
