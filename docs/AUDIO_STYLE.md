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

## Elements follow the VFX

Element sounds (water, fire, earth, air, thunder, light, dark, cosmic) are **recipes**, not fixed files. Each one is a set
of layers, for example water = splash + bubbles + flow, with settings taken from the skill's VFX: size, intensity,
duration, particle count, and the time of the cast, impact and burst. A skill's sound is assembled from its VFX timeline,
so a big Monsoon wave and a small jab come from the same family but differ naturally. Godot adds slight random pitch
and volume on each play. The study versions in `audio-src/sfx_study.py` only demonstrate the direction. Build the real
ones next to their effects.
