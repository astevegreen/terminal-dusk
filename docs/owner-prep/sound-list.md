# Sound list: the 13 sounds the game can ask for

For the owner. Nothing is downloaded or chosen here: finding each file, checking its licence and approving it is your
job (`docs/workflow.md`, "Sound effects": CC0 libraries, no attribution needed, commercial use allowed).
A sound with no file stays silent, so you can add them one at a time and the game never breaks.

Source of truth: `packages/app/src/audio/cues.ts` (read 10 Dec 2026). Each sound is generic, so one file serves every
event that sounds alike. The descriptions and lengths below are suggestions, not decisions; the sound's feel is
yours to set.

## How a file gets in

1. Put the audio file in `packages/app/public/sounds/` (the browser decodes it, so use a format every browser plays:
   `.ogg` or `.mp3` or `.wav`; short files, mono is fine, 44.1 kHz).
2. Add one entry to `packages/app/public/sounds/manifest.json` (today `{ "sounds": [] }`), shaped by
   `packages/content/schema/soundManifest.ts`: `id` (the id in the first column below), `file`, `source` (library
   or address), `licence` (only `"CC0"` is accepted), `author` (optional), `retrieved` (date), `aiGenerated`
   (true or false; the stores ask), `ownerApproved: true`.
3. Ask Claude to do steps 1 and 2 if you give it the files and the source details; it must not pick sources or
   accept a licence for you.

## The look and feel to fit

From `docs/design/art-direction.md`: each era has a mood, the board's look changes by era, and the **layout and
meaning never change**. Sounds follow the same rule: one set of sounds for the whole game, with a possible tint
per era later. Suggested timbre by era, if you want era flavour:

| Era               | Look                  | A sound tint that would fit                          |
| ----------------- | --------------------- | ---------------------------------------------------- |
| Era 1 (1991–2001) | Green-screen terminal | Dry beeps and clicks, like old computer hardware     |
| Era 2 (2001–2008) | 24-hour news desk     | Clean, glossy chimes and short "broadcast" stings    |
| Era 3 (2008–2025) | Data dashboard        | Soft electronic ticks, a faint hum, thin synth tones |

Today the code has one sound per id, with no per-era variants. Era variants would be a later task.

## The sounds

"How often" is per game, estimated from the code and the event list; a game is about 10 turns of 2 plays a side.
Lengths are suggestions in seconds. Keep the quiet, frequent ones short and soft so they do not tire the ear.

| Id           | What triggers it (event or cue)                                                                                                   | How often                         | Length    | How it should sound                                                                                          |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------ |
| `cardDraw`   | A card is drawn: `cardDrawn` (your own draw) and `cardDrawnHidden` (the rival's draw)                                             | Often: up to 8 at a turn start    | 0.2–0.4   | A light card slide or soft flick, quiet, repeatable without annoying.                                        |
| `cardPlayed` | A card is played (`cardPlayed`) or cards are discarded (`cardsDiscarded`)                                                         | 2–4 a turn, so about 40 a game    | 0.2–0.4   | A firm, short card snap on a table; a little heavier than the draw.                                          |
| `shuffle`    | A deck is reshuffled: `drawPileReshuffled`, `contingencyDeckReshuffled`                                                           | Rare: a few times a game          | 0.8–1.5   | A riffle of cards, quick and papery.                                                                         |
| `influence`  | Influence changes on the map: `influencePlaced`, `realigned`, `intervened`                                                        | Often: several a turn             | 0.3–0.6   | A soft, solid "set down" thud with a faint tone, like a marker placed on a map. Must work when repeated.     |
| `reveal`     | Something hidden is shown: `contingencyDrawn`, `abilityRedraw`, `handRevealed` (and the hidden variant), `techRaceAttempted`      | Occasional: a few a game          | 0.5–1.0   | A rising, curious sweep or a short unveiling shimmer; neutral, not a fanfare.                                |
| `notice`     | A rule takes effect or a new state: `abilityReady`, `abilityBonus`, `modifierStarted`, `triggerSet`, `triggerFired`, `playPassed` | Occasional: 1–3 a turn            | 0.3–0.6   | A single clear soft chime or blip that says "pay attention", softer than `alert`.                            |
| `alert`      | Escalation moves: `escalationChanged`, `escalationCrisis`                                                                         | Occasional; a crisis is rare      | 0.6–1.2   | Tense and low: a warning pulse or dull two-note drone; the crisis should read as more serious than a change. |
| `scored`     | The score track moves: `scoreChanged`                                                                                             | A few times a turn                | 0.4–0.8   | A satisfying, upward two-note tick; points gained. It sounds the same for either side.                       |
| `eraStart`   | A new era begins: `eraStarted`                                                                                                    | 3 times a game                    | 1.5–3.0   | A broader "page turns" transition, with the era's tint if you choose one. The biggest routine sound.         |
| `uiTap`      | UI cue `tap`: a button press                                                                                                      | Constantly, if wired (see below)  | 0.05–0.15 | A tiny, dry click. Very quiet.                                                                               |
| `turnStart`  | UI cue `turnStart`: your turn begins                                                                                              | Once a turn, if wired (see below) | 0.5–1.0   | A short, clear "your move" cue: a low-mid soft bell or tone, friendly, not alarming.                         |
| `victory`    | UI cue `victory`: the game ends with your side winning                                                                            | Once at most, if wired            | 2.0–4.0   | A short warm, resolved sting, a rising phrase that ends open and calm, not a loud fanfare.                   |
| `defeat`     | UI cue `defeat`: the game ends with your side losing                                                                              | Once at most, if wired            | 2.0–4.0   | A short, low, falling sting that settles; sombre, not mocking.                                               |

### Events that are silent on purpose

`marker`, `pointsSpent`, `modifierEnded`, `triggerEnded`, `regionScored` and `openingRevealed` play nothing: they are
bookkeeping or arrive beside an event that already sounds (a region's score comes with the score move, points spent
with the influence they buy, and the lead cards panel plus the turn-start cue already mark the lead cards' reveal).

## Two things to know before you listen

1. **Four sounds are not wired to anything yet.** `cues.ts` defines the UI cues `tap`, `turnStart`, `victory` and
   `defeat`, and the check in `cues.test.ts` proves each maps to a sound id, but no screen calls them at present
   (only game events are played, by `useEventSounds.tsx`). So `uiTap`, `turnStart`, `victory` and `defeat` stay
   silent even with a file, until a task connects the cues to the screens. The nine event sounds work as soon as
   a file is in the manifest. Say the word and Claude can file that wiring as its own task.
2. **Busy moves can stack many sounds at once.** From `docs/follow-ups.md`: at the move speed **Instant**, and with
   reduced motion on, every event that arrives in one frame starts its sound at the same instant (at other speeds
   each sounds as its beat starts). A card play with influence, score and escalation changes could play four or
   five sounds on top of each other. Once files exist, play a busy move at Instant and listen: if it is a wall of
   noise, the fix is to stagger or merge them (a follow-up task for Claude, not something to solve in the audio files).
   This is another reason to keep `cardDraw`, `cardPlayed` and `influence` short and soft.

## Volume, mute and reduced motion

The app has a volume setting and a mute (`soundSettings.ts`, `soundControls.tsx`), and browsers keep sound off until
the player first touches the page. So loudness is the player's to set; just make the files roughly equal in
loudness so no single sound jumps out (a quick pass in any audio editor to a similar level is enough).

## What Claude will not do

Pick a library, download a file, accept a licence, or generate audio. The manifest only accepts files you have
marked `ownerApproved`.
