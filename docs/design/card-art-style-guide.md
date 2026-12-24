# Card art style guide

How every card picture is made, so 96 pictures look like one set. It works inside `art-direction.md` (the map and the era
themes) and the pipeline in `docs/workflow.md`, "Art and audio pipeline". Issue: #1106.

**The style is Quiet Canvas** (owner, 24 Dec 2026: "C, Quiet Canvas"), picked from 15 pictures: five cards in three
styles. The other two, Night Print and Phosphor Line, are out.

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
picture would be cut away. They are rewritten to this guide (see "What comes next").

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

## The style: Quiet Canvas

A dark, realistic painting of a place or an object, with soft light and visible brush strokes. It feels like a history
book's cover, with a strong sense of real history.

Every prompt carries these words: "a restrained, realistic oil painting. Use broad visible brushwork, muted colours, deep
shadow and one soft light, like a quiet still life or an empty landscape. Keep the background loose and simple. Not a
photograph."

What the five test pictures taught, so every new prompt also deals with it:

- **It goes dark at phone size.** Say what is lighter than what: the subject stands clearly lighter than the background
  behind it, or clearly darker against a light sky.
- **Thin things vanish.** The two flagpoles on Handover of Hong Kong almost disappear at 96 pixels. Make the subject thick
  and close, or choose another one.
- **It can add a painter's signature.** One picture had a smudge like one in a corner. Every prompt rules one out,
  and every picture is checked for one in all four corners.
- **A realistic style drifts easily, and can produce lifelike faces, real flags or stray writing.** Attach the approved
  pictures every time, and expect to throw some away.

## The test pictures

Five cards that test different things: Maastricht Treaty (an abstract idea), Handover of Hong Kong (a place), September
11 (mourning), Stuxnet (a machine) and Full-Scale Invasion (war). They were made in Gemini on 24 December 2026. Their
prompts are in `assets/prompts/bake-off.md`. None shows a person, a flag, writing or damage. They are the reference pictures
for every later prompt: `C1` Maastricht Treaty, `C3` September 11, `C4` Stuxnet and `C5` Full-Scale Invasion. `C2`, Handover of
Hong Kong, joins them once it has been made again with thicker, lighter flagpoles. The files are kept outside the
repository, on the owner's PC, until pictures go into the game.

Check every later picture the same way, phone size first:

1. Can you tell what it is at phone size, without reading the name?
2. Does it look like one set with the approved ones?
3. If its card is about war or killing, is it respectful?
4. Is it free of faces, writing, flags, emblems and signatures?

## What comes next

1. Settle the image tool. `docs/workflow.md` asks for the same five cards in one other tool, because changing tools halfway
   breaks the set. The owner decides whether that is still needed.
2. Rewrite the older prompts with `/art-prompts`, telling it to redo them: 3:4, the picked style, and this guide.
3. Make the full batches only once the new card list is final (`docs/design/cards/overhaul.md`).
4. Check each picture at 96 pixels wide against "Never shown" before it goes in.
