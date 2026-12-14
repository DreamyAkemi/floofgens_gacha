# FloofQuest audio direction

The soundscape is being rebuilt from scratch (creator, 2026-12-14). None of the browser game's sounds carry over.
The browser's sound list (`data/audio-data.js`) is only a checklist of which moments need a sound.

## Direction

Warm, charming, nostalgic handheld JRPG sound, in the spirit of GBA and DS fantasy RPGs (The Minish Cap, Golden Sun,
Pokémon Mystery Dungeon: Explorers of Sky, Final Fantasy Tactics A2). These are references only: never copy their melodies or audio.
The sound should be sample-based handheld, not generic 8-bit chiptune or cinematic orchestra.
Effects describe their material or magic: water splashes and bubbles, fire crackles and bursts, earth rumbles,
air sweeps, light shimmers, dark descends and distorts, cosmic modulates. Not every action should be a musical note.
Interface sounds are short and tactile. Dialogue uses text-scroll blips pitched per character.

## How we work

- Procedural first: sounds are synthesised by scripts in `audio-src/`, without samples or MIDI. Every sound can be regenerated and tuned.
- Small studies first. The creator listens to each study and approves it before anything is made in bulk or wired into Godot.
- Studies are rendered outside the repository and auditioned on a page with play buttons.

## Making a sound and using it in Godot

1. **Recipe.** Write it in `audio-src/fqsound.py`, the agreed style as code: the building blocks, `room()`, the
   DS output stage `ds()` and the approved recipes. Add one line to `SOUNDS` in `audio-src/build.py`: the name, the recipe and
   whether to compress (never for dialogue).
2. **Build.** Run `python audio-src/build.py [name ...]` from the repository root. It writes `godot/assets/audio/sfx/<name>.wav`
   and makes Godot import it as uncompressed PCM, so the sound stays as approved and the dialogue voice can read it.
   Then reimport: `godot --headless --path godot --import`. Each sound has a fixed random seed, so a rebuild gives the same file.
3. **Audition** it with the creator before using it in the game.
4. **Play.** The `FQSound` autoload (`godot/scripts/sound.gd`):
   - `FQSound.play("name")` plays a sound with slight random pitch (+-0.5 semitone) and level, so repeats don't grate.
   - Every button clicks by itself: any `BaseButton`, and any Control with a `pressed` signal (the painted Ascension buttons).
     Set the meta `fq_silent` on a button to keep it quiet.
   - `FQSound.speak(text, hz)` speaks a line, one tick per letter at a character's pitch (330 Hz as rendered). The letters are mixed at exact
     sample positions, so the rhythm stays even at any frame rate. `FQSound.tick(hz)` is one letter, for a typewriter that
     reveals text itself. `speak_time(text)` gives a line's length, `stop_speaking()` cuts it off.
   - Buses "SFX" and "Music"; `FQSound.set_level(bus, 0..1)` (not saved yet).
5. **Check what Godot really plays:** record `res://tests/audio_check.tscn` with the movie writer
   (`--fixed-fps 60 --write-movie <dir>/check.png --quit-after 560`). That saves Godot's own output as `<dir>/check.wav` to compare
   with the approved files. On 2026-12-14 the click matched at 0.99 (with its random pitch) and both dialogue lines matched an exactly timed line at 1.00.
   Logic test: `tests/audio_smoke.gd`.

Not wired yet: the dialogue voice in actual dialogue (speech bubbles, Ascension story text), per-character pitches,
options sliders, music.

## Approved so far

- **Output filter: DS** (study 2). The final sound passes through `console(x, "ds")`: compression, then 10-bit at 32 kHz with interpolation.
  GBA (8-bit, 18 kHz, no interpolation) was too gritty.
- **Dry by default.** No reverb or echo on effects. The creator found it odd on every sound.
- **Dialogue: APPROVED (study 7), `voice_wood_soft_tiny` in `audio-src/sfx_study.py`, rendered without the compressor.**
  One soft wooden tick per letter (`wood_tick`): a 330 Hz bar with a 3 ms start, ~32 ms fade, its ~3.93x partial at 8%
  and rounded off at 1.6 kHz. About 16 letters a second (64 ms per letter, 4x pause after punctuation), in the tiny room
  (`room(size=0.15, mix=0.06)`), through DS without compression. Each character gets their own pitch. Demo: `audio-src/approved/dialogue_line_demo.wav`.
- History: **per-letter tick** (study 2, style A, reminiscent of Explorers of Sky). One tick per letter at a steady pitch for each character,
  slow (about 15-16 letters a second). A pulse-wave tick was too rough even when slowed down (study 3). The creator's reference
  recording (study 4) is a nearly pure tone (~315 Hz), with a soft 3 ms start and a gentle ~11 dB fade over its ~55 ms. It is too quiet,
  so ours adds a little 2nd/3rd harmonic (about -20 dB). Waiting for approval.
- **Interface click: APPROVED (study 6), `mallet_grace` in `audio-src/sfx_study.py`.** A wooden mallet (a warm bar at 620 Hz
  with its ~3.93x partial and a soft low thump), with a quiet grace-note tap about 11% lower 40 ms before the main strike, through DS.
  Play it with slight random pitch and volume so repeats don't grate. File: `audio-src/approved/ui_click.wav`.
- History: the creator's reference (study 4) is a short tone in two steps, a quiet lead-in ~11% below the pitch for 40 ms,
  then the main tone for ~110 ms fading about 6 dB, with a soft hiss. The reference pitch (~1810 Hz) is too high; 1250 and 950 Hz are on trial.
  Rejected: a high, fast pluck (1750 Hz), a tonal "tok" that read as a blip, and three transient clicks (wooden tap, switch, pip).

## Rules learned

- Keep the high end tame. Fire crackles, light sparkles and blip harmonics that go too high sound harsh. Check energy above
  about 3 kHz, and do not rely on sparkle for brightness.
- Every layer ends on a fade, never a cut. A hard stop shows up as a click.
- Do not compress dialogue. The compressor lets each letter's first milliseconds through before it clamps, and that
  turns soft ticks into a "woodpecker" hit (study 7). Dialogue should pop like a bubble (a few ms swell, slight rise in pitch), not strike.
- A very small, dark room (close reflections, a short tail, `room()` at mix ~0.06) is welcome on dialogue. Ordinary reverb or echo is not.

## Music

Everything learned on music so far (Opus and the creator, 2026-12-14, studies 1-5). Read it all before writing a piece:
most of it was learned by getting it wrong first.

### Where it stands

- **Menu theme: `home_flow` is the first version the creator called usable** (study 5, 2026-12-14). It is a ~34 s
  sketch, not the final piece: it still needs its full length, a seamless loop and the Godot wiring (see "Next").
- **Kept for later** (the creator likes them, maybe for Ascension scenes): `hearthside`, `caravan_rest`, `starlit_camp`
  (study 3), `tavern_jig`, `caravan_road`, `road_ahead` (study 1). Not for menus.
- Everything is in `audio-src/music_study.py`. `python audio-src/music_study.py <out_dir> [names]` renders sketches by
  their name in `SKETCHES`. Every sketch is seeded, so it renders identically every time.

### Direction

- **Identity: the early-music palette of Final Fantasy Crystal Chronicles**, the creator's favourite soundtrack:
  recorder, crumhorn, lute, harp, psaltery, hurdy-gurdy, bowed viol. Its composer built it on medieval and Renaissance
  instruments. It is a reference for colour and feel only: never copy its melodies or audio. The recorder is
  FloofQuest's main voice. Other warm instruments are allowed when a piece needs them.
- **Menus are a resting place.** One piece for all menus. Slow (84 bpm), few parts, nothing busy. It must be pleasant
  for an hour: if anything makes the creator want to turn it off, that is the bug.
- **Scenes** (Ascension, story) can be mood pieces, like the study 3 sketches.

### Rules (each one was a real mistake)

1. **No output filter on music.** The DS filter (approved for sound effects) is far too harsh on music, and even a
   gentle "warm" stage (saturation plus bus compression) flattened it. Music keeps its dynamics: no compression, no
   saturation, peak normalized to -1.5 dBFS (`stage_natural`). Sound effects keep DS.
2. **No jigs or busy pieces behind menus.** The tavern jig "got on my nerves", even slowed down.
3. **Never mix by matching loudness.** Study 4 levelled every instrument and kept them all playing at one strength and
   one distance. It sounded machine-made: "they're all fighting for the spotlight". A real band takes turns.
4. **Few parts.** Three or four. A melody, something gentle under it, a bass. Each new part has to earn its place.
5. **No busy percussion in calm music.** A shaker on every half-beat and small tapping drums grated, and the beat
   "gave me anxiety". Calm pieces have none. A piece that needs a pulse gets it from the bass or the harp.
6. **The lead is a little in front, not alone on top.** A near-pure tone (recorder, ocarina) sitting on a thin mix,
   in the octave where the ear is most sensitive, reads as piercing and "loud" at a normal level (study 5). Give the
   mix body underneath.
7. **Check the octave balance against references.** Crystal Chronicles spreads its energy fairly evenly from 63 Hz to
   1 kHz. Study 5 had two-thirds of everything in one octave (500-1000 Hz) and sounded harsh.
8. **The bass supports, never leads, and never lingers.** The plucked bass lute (`theorbo`) rang and boomed over
   everything: "vibrating in my brain". It measured almost as loud as the whole mix. Bass sits well under the mix,
   stays dry (no echo), and lets go before the next chord. The bass the creator chose is `pluck_bow_bass`: a soft muted pluck
   that flows into a bowed tone (the creator's idea). Avoid long-ringing low plucks.
9. **One part per register.** In study 5b three instruments shared one low note. They drifted against each other and
   throbbed. One instrument owns the bottom. Low strings get almost no detune or vibrato (`string_pad(spread=, vib=)`).
10. **Keep the echo off the lows.** `Song.render(verb_hp=300)`: below 300 Hz stays dry and tight.
11. **Give the beat something to hang on.** A harp that rolled four quick notes and then went quiet for most of the
    bar made the next roll sound early. Nothing marked the beat in the opening. One note per beat fixed it (`even_harp`).
12. **Phrases breathe.** Every note at one strength sounds machine-made. `phrased()` swells each phrase towards its
    middle and relaxes at its end.
13. **Depth.** Lead in front. Accompaniment a few steps back: duller (`distant(inst, cutoff)`) and with more echo.
    The bass dry and further back.
14. **Parts enter and leave.** Start small, let something join for the second half (the faint high strings in
    `home_flow`), leave room.
15. **Plucked instruments are simulated strings** (`string()`, Karplus-Strong). Stacked sine harmonics (`pluck()`, the
    first lute) sounded like a piano.

### Mixing targets (from `home_flow`, the first mix the creator called usable)

Measure every piece before the creator hears it: `python audio-src/music_measure.py <sketch> [reference.wav ...]`.
Tag each part in the piece (`part="lead"` on `Song.put` / `Song.line`) so the tool can report it. Levels are dry,
against the whole dry mix:

| Part | `home_flow` | Aim |
|------|-------------|-----|
| Lead (recorder) | -2.6 dB | the loudest part, by a little |
| Harp (one note per beat) | -6.9 dB | 4-6 dB under the lead |
| Bass (`pluck_bow_bass`, dry) | -7.5 dB | never above the harp |
| Strings (held chord, middle register) | -11.1 dB | felt more than heard |
| High strings (second half only) | -18.3 dB | a whisper |

Octave balance of `home_flow` (dB of total, 63/125/250/500/1k/2k Hz): -10.1 / -11.2 / -8.4 / -2.6 / -9.5 / -18.4.
Crystal Chronicles' Departure: -6.5 / -7.9 / -7.1 / -4.2 / -15.7 / -22.9. No octave should hold most of the energy.
Peak-to-average: about 15 dB (`home_flow` 14.7; the references 14-17). Less means it is squashed.

### Toolkit (`audio-src/music_study.py`)

| Instrument | Character | Use |
|------------|-----------|-----|
| `recorder` | round, breathy, little vibrato; measured close to the references' lead | **the main voice** |
| `harp` | one gut string plucked mid-length, rings a while | gentle accompaniment, one note per beat |
| `pluck_bow_bass` | muted pluck flowing into a bowed tone, lets go before the next chord | **the bass** |
| `bowed_bass`, `muted_bass` | its two halves on their own | alternatives |
| `string_pad` | three bowed voices, slow swell; `spread`, `vib` scale detune and vibrato | held chords, low with little spread |
| `crumhorn` | buzzy capped reed, odd harmonics, no vibrato | the Crystal Chronicles colour; harmony lines |
| `lute` | two strings per note, hollow body | was "too prominent" in study 3; use sparingly |
| `psaltery` | bright metal strings, long ring | an occasional chime only |
| `hurdy_gurdy`, `drone` | drone with a buzz / soft reed drone | scenes, not menus |
| `whistle`, `fiddle`, `ocarina` | tin whistle, bowed fiddle, vessel flute | other leads |
| `organ`, `marimba`, `pizz` | portative organ, wooden marimba, plucked double bass | tried in study 4, not judged on their own |
| `theorbo` | plucked bass lute, long low ring | **avoid in calm music** (rule 8) |
| `bodhran`, `tapan`, `hand_drum`, `tambourine`, `shaker` | percussion | scenes and lively pieces only (rule 5) |
| `pluck` | stacked sines | **do not use**: sounds like a piano |

Helpers: `Song` (`put`, `line`, `render(reverb, verb_mix, verb_hp)`, tagged `parts`), `chord`, `phrased`, `distant`,
`third_below`, `matched` (levels one instrument against another so gains are comparable; a tool for building parts,
never a way to mix: rule 3), `stage_natural`.

### How we work on music

- **Small sketches**, about 30 s, a few at a time. The creator listens to WAV files sent directly. A page with the
  audio embedded is too big for the browser pane.
- **Change one thing at a time** and say what changed, so the creator can compare.
- **When the creator can't name what bothers them, test by removal**: render the piece once without each part. That
  found the bass lute in one round after two rounds of guessing.
- **Analyse references the creator supplies** (tone, balance, space, tempo), never their melodies. Keep them out of the repo.
- **Listen to the creator's words literally.** "Loud" meant harsh, not too high a level. "Vibrating" meant a throb. "Early" meant no pulse to measure the gap against.

### Next

1. Grow `home_flow` into the full menu theme: about 60-90 s, an A part and a gentle B part, a seamless loop.
2. Wire it into Godot on the existing "Music" bus: keep playing across menu screens without restarting, fade out into
   battles. Decide the file format (a looping WAV is simplest; check the size).
3. Battle, Ascension and scene music later, each one through sketches with the creator.

## Elements follow the VFX

Element sounds (water, fire, earth, air, thunder, light, dark, cosmic) are **recipes**, not fixed files. Each one is a set
of layers, for example water = splash + bubbles + flow, with settings taken from the skill's VFX: size, intensity,
duration, particle count, and the time of the cast, impact and burst. A skill's sound is assembled from its VFX timeline,
so a big Monsoon wave and a small jab come from the same family but differ naturally. Godot adds slight random pitch
and volume on each play. The study versions in `audio-src/sfx_study.py` only demonstrate the direction. Build the real
ones next to their effects.
