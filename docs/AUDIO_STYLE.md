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

- Procedural first for sound effects: they are synthesised by scripts in `audio-src/`, without samples or MIDI. Every
  sound can be regenerated and tuned. Music is the exception (2026-12-14): it is played from recorded instruments by
  `audio-src/sampler.py`, still from scripts, still regenerable (see "Recorded instruments" under Music).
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
- **Regular battle: `battle_fiddle_oboe_final` is approved** (2026-12-14): composition, instruments, arrangement
  and mix. "I'm extremely happy with this track." It is a ~34 s piece, not yet looped or wired into Godot. Its
  instruments are the baseline for the Celtic pieces to come (see "The Celtic palette").
- **Kept for later** (the creator likes them, maybe for Ascension scenes): `hearthside`, `caravan_rest`, `starlit_camp`
  (study 3), `tavern_jig`, `caravan_road`, `road_ahead` (study 1). Not for menus.
- Everything is in `audio-src/music_study.py`. `python audio-src/music_study.py <out_dir> [names]` renders sketches by
  their name in `SKETCHES`. Every sketch is seeded, so it renders identically every time.

### The Celtic palette (the baseline for the next tracks, 2026-12-14)

The instruments of the approved battle, from the two Versilian libraries. Later tracks start from this set; one may
be added or dropped per piece, but this is the sound of FloofQuest's Celtic side:

| Role | Instrument (`battle_sampled.CATALOG`) | How it is played |
|---|---|---|
| Lead | oboe (`oboe_sus` + `oboe_stac`) | long notes sustained, short notes staccato; phrase dynamics about 2 dB |
| Answer | alto recorder (`rec_alto`) | answers in the lead's rests; a quiet line under the lead's long notes |
| Accompaniment | folk harp (`folk_harp`) | rolling eighth-note arpeggios; a higher broken pattern in the second section |
| Bass | cello pizzicato (`vc_pizz`) + double bass pizzicato (`cb_pizz`) | root-and-fifth figure, walking quarters in the second section |
| Drums | frame drum (`frame_lo`, `frame_mute`) + tambourine (`tamb`) | low hits on 1, 3 and the "and" of 2, muted taps between; tambourine on 2 and 4 in the second section |

Approved mix (whole-piece levels): lead -3.2 dB, bass -7.3, drums -7.6, harp -9.1, recorder -14.1; the lead at least
3.6 dB clear of everything else in 400 Hz-4 kHz in every bar it plays; peak -1.5 dBFS, peak-to-average 18 dB, no
compression. Tempo 140 bpm, A dorian, two 8-bar sections with different accompaniment patterns.

### Boss battle (in progress)

Brief (2026-12-14): "faster in tempo, more stakes and epicness, you're fighting for your life, not the local slime
anymore". Use what we learned, keep the Celtic palette, but write a different theme, not a remix of the regular one.

`battle_boss_laststand` (was `battle_boss`; "Last Stand", `battle_sampled.boss_mix`), first draft:
- **A new theme:** D minor at 172 bpm, where the regular battle is A dorian at 140. Its own harmony: the falling
  Dm C Bb A, then a heroic Bb C Dm / Gm Bb A in B. A syncopated hook in A, a broad long-note theme in B, and a horn
  call in the intro that announces the hook's head.
- **The Celtic palette plus reinforcements:**
  - The oboe leads, doubled by the violin section for weight. In B the horns carry the theme with the violins an
    octave above, at full weight (the lesson from Skirmish).
  - The recorder answers high on the lead's long notes; the folk harp rolls in A and runs at B's phrase ends.
  - Spiccato violas and cellos drive over a pedal note; plucked double bass; frame drum plus timpani, bass drum,
    rope snare rolls and cymbals.
- **Learnings applied from the start:**
  - small phrase dynamics (about 2 dB);
  - measured timing;
  - `melody(monophonic=True)` on every lead line, so no note rings into a following detached note;
  - the lead checked bar by bar.
- **The mix fix was in the arrangement, not just the levels:**
  - The first draft buried the hook (-4 to -1 dB in every A bar), because the violas and the harp were written in
    the melody's octave. Moving them under the melody (harp at or below A4, violas at or below D4) did most of it.
  - Per-section balance did the rest (the hook +3.5 dB, the B theme -2 dB, the ostinato -1.5 to -2 dB). In B's
    first two bars the violas rest and the cellos keep only the accents, so the heroic theme enters in the open.
- **Measured:**
  - Lead clearance per bar: +2.6 to +10.5 dB, except +1.9 and +1.1 at the two section downbeats, where a cymbal crash
    lands.
  - Whole-mix levels: lead -3.5, bass -7.1, drums -7.2, harp -12.1, horns -13.2, ostinato -13.2, recorder -20.6.
  - Peak-to-average 16.6 dB, no compression.
- Rule: write accompaniment under the melody's register from the start; fixing it with levels alone fails.

Verdict on the draft: "very very very nice first try, I'm extremely hopeful now for the soundtrack". Notes, and what
was done:
- **"At 0:17 some kind of oboe or flute… a bit at random, not well mixed in."** It was a single violin spiccato note
  (G5): `melody` played every short note with the staccato recording, so one crisp note popped out of the horns'
  broad, legato theme. In B the violins now play everything sustained, like the horns. Rule: inside a broad legato
  theme, do not switch articulation for a lone short note; the doubling instruments must articulate alike.
- **A mixing pass**, by measurement, not by ear alone:
  - The mix was boxy: the 500 Hz octave was strongest, mostly the lead's own body. It was also dull at 2-4 kHz and
    light in the lows. The muted frame drum and the cymbals competed in the lead's range.
  - Changes: the lead's tone gets +2.5 dB presence at 2.5-6 kHz and -1.5 dB at 400-700 Hz (`BOSS_EQ`, applied per
    note by `_shape`), and the lead +1.5 dB. Muted frame drum -3, cymbals -4, snare -1.5; bass drum, timpani and
    double bass +1.5 (`BOSS_KEYS`).
  - Result: the lead at least 4 dB clear in every bar except the two section downbeats (+3.0, +2.5).
  - `boss_mix(mix=False)` still renders the draft's balance.
- **Two more boss options**, each with its own key, tempo, melody, lead and arrangement:
  - `battle_boss_cairn` ("Cairn Breaker", E minor with the phrygian F, 180 bpm), darker and heavier. A: a grim theme
    low in the horns with the cellos an octave below, over a gallop (eighth and two sixteenths) in cellos and low
    violas, toms, timpani and bass drum; the recorder cries out high in the rests. B: oboe and violins soar over the
    folk harp and held horn chords.
  - `battle_boss_hunt` ("The Wild Hunt", A minor, 168 bpm), the most Celtic. Oboe and recorder in unison like
    pipes, a driving folk harp, plucked bass, frame drum and tambourine throughout, soft violin chords under A; in B
    the violins join the tune, the horns punch the accents and the bass walks.
- Lessons from balancing them:
  - **Low leads need their own check.** Measure a lead around E4 in 150 Hz-2 kHz, not 400 Hz-4 kHz, or the
    numbers mislead.
  - **Section-only parts get section-only levels.** A part that plays in only one section, like Cairn's horn
    chords in B, has to be levelled for that section. A whole-piece level target piles its weight onto the bars
    where it does play.
  - **Lead clearance per bar:**
    - "Last Stand" and "The Wild Hunt": 2.5 dB or more in every bar; at least 4 dB everywhere except the section
      downbeats in "Last Stand" and two bars in "The Wild Hunt" (+3.3 and +3.7).
    - "Cairn Breaker": its first bar +0.9 dB (the cymbal swell lands on the theme's lowest phrase) and bar 5 +2.2;
      at least 3.2 dB everywhere else.

**Verdict on the three options (2026-12-14):**
- **Last Stand:** the creator loved its second half, where it gets "slower, like you stopped attacking… a moment of
  tense idleness/analysis. Good battle themes all have that."
- **Cairn Breaker:** preferred, for its two leads, "one more quiet at the start and then the other one on the latter
  half".
- **The Wild Hunt:** preferred for its band groove, "the instruments' beat in the background", but not its lead.
- **Length:** a boss loop should be about 45 s, not 28: "boss fights can take several minutes."

`battle_boss_siege` ("Breaking the Cairn", `siege_mix`, E minor, 172 bpm) puts those together, built to loop:
- **The loop, about 47 s:**
  - intro, 2 bars: the gallop and the drums;
  - A: Cairn's grim theme, low and quiet, in the horns and cellos over the gallop;
  - B: Cairn's soaring oboe and violins over the Hunt groove (driving harp, plucked reel bass, frame drum and
    tambourine, horn stabs);
  - C, "analysis": half-time. A heartbeat in the drums (bass drum, then frame drum half a beat later), the oboe alone
    in long notes against a cello pedal, the phrygian F rubbing against E. The held strings join from the second
    bar. In the last two bars the cello gallop, a timpani roll and a snare crescendo pull back into the fight.
  - D: the climax. The grim theme an octave higher in oboe and violins, the horns below it, the whole band.
  - The loop returns to A: from the climax back to the quiet grim theme.
- **The audition file** plays A's first bars again after the loop (`preview=True`), so the loop point can be heard.
- **Balanced per section** (`SIEGE_TRIM`):
  - A's theme +3 dB and its violas -2.5; C's oboe +5.5 and its strings -3; D's theme +2 and its horns -6.
  - Lead clearance per bar: at least 2.1 dB everywhere except A's first bar (+0.6, cymbal swell) and C's last bar
    (the drum build, meant to take over).
  - Most bars 4-14 dB.
- **Approved (2026-12-14): "yes, I like this! We can use this."** Open note from the creator: at 0:23.7 the lead
  plays F#5 twice (beat 67, then held from 68 to close B), which is "anti-climactic". The creator chose the lower
  note: `battle_boss_siege_final` = F#5 then D#5, the leading tone pulling into C's E minor (`SIEGE_SOAR_FINAL`). It
  is made with `splice()`: the approved render's own samples everywhere except 23.69-26.48 s (the new note and its
  echo), bit-identical elsewhere. This is the approved boss track.
- **Rules:**
  - Never repeat the same note into a cadence: the last note of a section should move.
  - Every battle theme needs a moment where the attack stops: half-time, held notes, a heartbeat, then a build back.
  - Boss loops about 45 s or more.
  - A section that strips down should let its lead begin alone and add the support after.

### How we got to the approved battle (what each round taught)

1. Synthesised melodies at 104-116 bpm with a flute-like lead: "far from a JRPG battle theme". Battles are rhythm
   first; a soft wind lead does not fight. Start from references.
2. Five reference battle themes measured: ~150-180 bpm, mostly minor, the full band within seconds, bass eighths
   locked to the drums, strongest energy in the low octaves. The "classic" synthesised sketch followed them; violins
   were preferred over brass, rock guitar and a handheld pulse wave.
3. A performance engine on the synth violins (glides, slides, automatic grace notes and turns, drifting tuning):
   rejected as "performance mistakes". Expression is dynamics, articulation and phrasing, never pitch.
4. Synthesis had reached its ceiling: recorded instruments (CC0), with measured tuning and onsets. Three new pieces;
   the small Celtic band (`battle_fiddle`) was "definitely the vibe".
5. The lead decided the rest: the loud solo violin was too rough and rigid and swamped the band. Softer recordings,
   smaller phrase swells and a lower level helped, but slow-swelling recordings placed with a fixed offset sounded
   "drunk". Timing is now measured per recording.
6. Other leads tried (recorder, oboe, bowed psaltery): the oboe won.
7. Mix refinement only: the oboe lifted 2.5 dB, the harp and the recorder's under-line lowered where they competed.
8. A surgical fix at 0:24.4: a held E6 rang under the staccato notes after it. A wind lead plays one note at a time.

Lessons to carry into every track:
- Change one thing per round once something is liked: the lead, then the mix, then a local fix. Keep each approved
  render reproducible bit for bit, and make refinements separate versions.
- The lead's character decides the piece. Audition leads in the finished arrangement, at matched levels.
- A monophonic lead (any wind, a solo string) must never overlap itself: a sustained note's overlap and release
  tail must end where a following detached note starts. (Fixed locally here; for new pieces, build it into the
  melody so it never happens.)
- Sustained-to-staccato transitions, very high notes and notes shifted far from their recording are where artefacts
  hide: inspect them on the lead part alone.
- Measure what the ear reports (timing, overlaps, burial per bar) before changing anything, and change only what the
  measurement shows.

### Direction

- **Identity: the early-music palette of Final Fantasy Crystal Chronicles**, the creator's favourite soundtrack:
  recorder, crumhorn, lute, harp, psaltery, hurdy-gurdy, bowed viol. Its composer built it on medieval and Renaissance
  instruments. It is a reference for colour and feel only: never copy its melodies or audio. The recorder is
  FloofQuest's main voice. Other warm instruments are allowed when a piece needs them.
- **Menus are a resting place.** One piece for all menus. Slow (84 bpm), few parts, nothing busy. It must be pleasant
  for an hour: if anything makes the creator want to turn it off, that is the bug.
- **Scenes** (Ascension, story) can be mood pieces, like the study 3 sketches.
- **Regular battles** (the creator's brief): ordinary fights against trash mobs, slimes and the like. Monsters are
  dangerous but easily cleared, so the music is purposeful and light, not epic and not fast. Boss music is separate.
  Each new piece is composed fresh, not adapted from an earlier one.

### Composition rules (the creator's, 2026-12-14, with what the studies taught us)

- **One clear lead melody.** Everything else complements it and never competes with it.
- **A limited palette.** 3-4 instruments for menus and calm scenes (study 4 had 5-6 parts and felt crowded); up to
  5-6 for lively pieces such as battles.
- **A clear volume hierarchy:** melody, then accompaniment, then bass, then percussion. The numbers are in "Mixing targets".
- **A steady rhythmic foundation before any syncopation or variation.** In calm pieces the pulse comes from the bass
  and the accompaniment, not from drums.
- **Intentional silence and breathing room.**
- **Develop a recognisable motif through variation** instead of piling up new melodies.
- **Each instrument has its own purpose and its own frequency range.**
- **No crowds of simultaneous notes, no needless percussion fills.** Keep the accompaniment steady within a section
  (a steady accompaniment is what makes looping music restful) and vary it between sections.
- **Musicality over complexity.**

**Compose in stages, and judge each stage before building on it:**

1. **Melody and chords.** Rendered bare (the melody on a plain voice over a soft held chord), played through twice to
   hear the loop. **The creator signs off the melody before anything is arranged.** Tunes and instruments were judged
   together before this rule, which mixed two questions.
2. **Bass and rhythmic foundation.**
3. **Supporting instruments.** Instruments are chosen here, not before.
4. **Arrangement and melodic development:** sections, entries and exits, variations of the motif.
5. **Mixing, dynamics and the loop.** Measure (`music_measure.py`), then the creator signs off the whole piece.

Stage 1 lessons from the first battle attempt (rejected: "really far from a JRPG battle theme"):
- The placeholder voice is not neutral. A recorder over a soft pad made three battle tunes sound like a pastoral
  piece. Render stage 1 on a voice that already belongs to the genre.
- Some genres are carried by rhythm before melody. A battle theme judged without its groove (driving bass, drums,
  tempo) cannot be judged at all. For battles, stage 1 is the groove, the chords and the melody together, kept small.
- 104-116 bpm with gentle rhythms was too meek. "Not epic, not fast" still means a JRPG battle's energy.
- Start each new genre from reference tracks the creator supplies (they worked best for the menu music).

**What the creator's battle references share** (measured 2026-12-14: Final Fantasy IX "Battle 1", Octopath
Traveler "Battle I", Bravely Default II battle theme, Star Ocean: The Second Story R battle theme, Tales of Crestoria
battle theme; reference only, never their melodies):
- **Tempo:** the beat runs at about 150-180 bpm (FF9 ~159, Octopath ~154, Bravely II ~181, Star Ocean ~178), often
  felt as a half-time 75-90 with constant eighth-note drive. Crestoria is the calmer one at ~126. Our rejected attempt was at 104-116.
- **Mood:** minor in four of five (A minor, D minor).
- **Start:** the full band is in within 0-4.5 s. A short pickup or flourish, then everything.
- **Engine:** a bass that moves in steady repeated eighth notes from the first bar, locked with the drums.
- **Balance:** the strongest octave is 63-125 Hz (kick and bass). From 125 Hz to 2 kHz the energy stays fairly level
  (within ~4 dB). Above that it is much brighter than our menu music: about -8 to -13 dB at 2-4 kHz against -18 to -24.
  Battle music may be bright; the "tame highs" rule is for effects and calm music.
- **Loop:** 60-100 s. **Dynamics:** peak-to-average 12-15 dB. **Stereo:** wide.

**Battle, stage 1 second attempt** (groove + chords + melody, 8 bars twice): `battle_classic` (D minor, 160 bpm,
string ostinato, synth bass in eighths, drum kit) is "really nice": the direction is chosen. `battle_celtic` (fiddle,
bodhran, picked bass) was "too muted and just weird". The brass-like lead (`brass`) is disliked: lead trials next.

**Leads:** the violin section is the creator's pick over brass, rock guitar and a handheld pulse wave. The creator
would also like more Celtic / fantasy colour. `battle_classic` with violins is the baseline: "a MASSIVE improvement…
would genuinely belong in a game".

### Expressive performance (`audio-src/perform.py`)

The creator's brief (2026-12-14): the instruments sounded "rigid, mechanical and obviously sequenced". Each instrument
must perform a phrase, not have a sampler trigger consecutive notes. Expression must be intentional and musical,
never random timing and velocity, and battles keep their rhythmic precision. How the engine answers it:
- **Plan first** (`pf.plan`): phrases split at rests and held notes. Dynamics rise to the phrase's high point and relax
  after it, higher notes a touch louder, downbeats a little stronger and off-beat eighths lighter. Stepwise notes are
  slurred (eighths up to four per bow, quarters in pairs). Leaps, repeated notes, held notes and downbeats take a
  new bow. Notes before a breath are shortened and tapered. Vibrato only on held notes, growing with their length.
  Ornaments where a player would put them: a grace note at the peak of every other phrase, a turn on a long held
  note, a slide on big upward leaps into a long note.
- **Play the line as one sound** (`pf.render`): pitch, loudness and vibrato are breakpoint curves over the whole
  line. Slurred notes glide (35 ms) with no new attack, bow changes dip and re-attack, detached notes start from
  silence, accents start faster with a little overshoot. The tone brightens as the instrument plays louder. Ensemble
  voices drift a few cents independently.
- **Echo that connects phrases:** the last note of each phrase sends about twice as much into the room (`wet_only`
  automation in `Song.put`), the lows stay dry.
- **An accompaniment that listens** (`battle_expressive_mix`): the ostinato swells over each 4-bar phrase, accents
  chord changes, climbs at phrase ends and changes shape on the repeat, and plays louder when the lead holds a note
  and softer when the lead is busy (`_lead_activity`). The bass walks up into each new phrase. The drums accent the
  beat, open the hi-hat in bar 2 of each phrase, and fill at phrase ends (bigger at the end of the 8 bars).
- Voices are recipes (`pf.VIOLINS`, `pf.WHISTLE`): harmonics, ensemble detune, attack times, vibrato, breath, bow bite.

**Verdict on `battle_expressive` (rejected):** "unnatural pitch fluctuations and ornaments that sound like
performance mistakes. I want fluidity, not instability." Rules from it:
- Tuning stays exact. No audible glides between notes, no slides, no per-voice pitch drift. Legato means connected
  loudness and no re-attack, not pitch bending.
- Ornaments only when written into the music, and rarely. Automatic grace notes and turns read as mistakes.
- Vibrato subtle and late, on long notes only.
- Expressiveness lives in dynamics, articulation, note length, phrasing, and how the parts interact, never in pitch.
- `battle_classic` was a step in the process, not an approved piece. Do not use it as a template.

### Recorded instruments (`audio-src/sampler.py`, from 2026-12-14)

Synthesis had reached its ceiling for instrument quality, so music now uses recorded instruments, with the creator's
approval. Sources, both CC0 (public domain, fine in a commercial game; Versilian asks for a credit, so the game's
credits should name "Versilian Studios / Sam Gossner, VS Chamber Orchestra: Community Edition and VCSL"):
- VS Chamber Orchestra 2 Community Edition, `github.com/sgossner/VSCO-2-CE`: string sections and solo strings
  (sustain, spiccato, pizzicato, tremolo), harp, woodwinds, French horn, timpani, glockenspiel.
- Versilian Community Sample Library, `github.com/sgossner/VCSL`: recorders, folk harp, ocarina, psaltery, frame drum,
  rope snare, bass drum, tambourine, suspended cymbal.

The samples live outside the repository, in `D:/Projects/FloofQuest/samples/` (or the folder in `FQ_SAMPLES`), as
sparse git checkouts of only the folders we use. To set up another machine: `git clone --filter=blob:none
--no-checkout --depth 1 --sparse <repo>`, then `git sparse-checkout set <folders>` (the folders are the paths in
`battle_sampled.CATALOG`), then `git checkout`. Only rendered music goes into the game, never the samples.

What the sampler guarantees, and why:
- **Exact tuning.** Every recording's pitch is measured from its harmonics (cached in `samples/_index.json`). The
  libraries name octaves differently, so each instrument gets one octave correction; a recording's few-cents error is
  corrected only when its harmonics agree. Instruments with a weak lowest harmonic read an octave high: pin them with
  `octave_fix` (bassoon and sustained horn: -12). Check: held notes in the renders measure within 2 cents (clarinet)
  and about 6 cents (violins, their natural vibrato).
- **A precise grid.** The silence before each recording is measured and skipped, so notes land on the beat.
  Instruments whose attack swells (sustained strings, horns, winds) start a few hundredths of a second early.
- **Smooth dynamics.** Velocity sets the loudness (18 dB from softest to loudest); the dynamic layer only chooses the
  tone, so crossing from a soft recording to a loud one never jumps.
- **No copy-paste.** Repeated notes rotate through the recorded takes (round-robin).
- **Connected phrases without pitch bending.** Notes that connect enter past the recording's attack with a short
  fade, and the previous note rings a few hundredths of a second under them.
- **Articulation follows the rhythm** (`battle_sampled.melody`): short notes use the staccato recording, long notes the
  sustained one, so short notes are crisp and long notes sing.
- `sampler.phrase` shapes the dynamics: each phrase grows to its highest note and relaxes after it; downbeats lean
  slightly, off-beat eighths are lighter. Nothing random.

**Battle stage 1, third attempt (`battle_sampled.py`):** three new compositions, each with two contrasting sections:
- `battle_skirmish` (G minor, 152 bpm): violins sing over spiccato violas, cellos and basses in a 3+3+2 pulse, horns
  hold soft chords; in B the horns and cellos take a broad answer tune and the violins drop to a light figure; a harp
  sweep and a cymbal swell carry A into B.
- `battle_fiddle` (A dorian, 140 bpm): a solo violin leads, an alto recorder answers in its rests; folk harp, plucked
  cello and bass, frame drum; in B the harp pattern rises, the bass walks, a tambourine joins.
- `battle_slime` (D minor, 148 bpm): clarinet tune with oboe answers over an oom-pah of bassoon, plucked cello and
  plucked violin chords; in B the flute leads and the clarinet plays a soft low arpeggio; glockenspiel touches.
- Mixed to the targets: lead about -3.8 dB, bass about -6.4, drums about -8, accompaniment about -9.8, colours -13 to
  -20. Per-part trims are in each mix (`_TRIM`).

Verdicts (2026-12-14): **`battle_fiddle` is "excellent and definitely the vibe"**: the band (folk harp, plucked cello
and bass, frame drum, tambourine, recorder answers) is right. Its loud solo violin is not: "too rough, too rigid,
overshadowing the other instruments". `battle_skirmish` is nice, but its lead "increases and decreases in volume", and
the handoff from loud violins to quiet horns "doesn't mix well". `battle_slime`'s first half is "awful", the second
half interesting but "meh". Rules from them:
- Phrase dynamics stay small (about 2 dB). A 5 dB swell per phrase sounds like a volume knob, not expression.
- A solo lead must sit inside the band, not on top of it: in a small band, about -5 to -6 dB, not -4.
- The loudest recordings of a solo violin are rough; a lead plays from the softer, sweeter recordings.
- When the melody moves to another instrument, the new one must carry at the same weight.

**The "drunk" violin (2026-12-14):** the soft solo violin "sounds kinda off beat sometimes, like done by a drunk
person". Cause, measured: its recordings take 40-390 ms to swell to half loudness, and the sampler started every
sustained note a fixed 30 ms early, so fresh notes landed up to a third of a second late, by a different amount
each time. Fix: the sampler measures each recording's swell (`rise`, cached) and skips into a slow swell, so every
fresh note reaches half loudness about 10 ms after the beat; connected notes enter past the swell. Rules:
- Never use a fixed timing offset for sampled sustains: measure each recording's swell.
- Check timing on the lead part alone (half-loudness time of each note against the grid), not by ear only.
- Renders must be repeatable: the take rotation restarts at the start of every piece (`battle_sampled._fresh`).

Soft violin was preferred over a soft section and a blend. The creator is unsure a violin fits the Celtic vibe, so
the fiddle piece was also rendered with an alto recorder, an oboe and a bowed psaltery as the lead
(`battle_fiddle_recorder`, `_oboe`, `_psaltery`), each with the timing fix and the lead at about -5 dB.

**`battle_fiddle_oboe` is approved (2026-12-14): "preserve it exactly as it is".** Composition, instruments and
articulation are frozen; it re-renders bit-identical (`fiddle_mix("oboe")`). Only its mix may be refined:
- Creator: "the lead oboe occasionally gets buried beneath the accompaniment and lacks presence."
- Measured per bar, the oboe against everything else in 400 Hz-4 kHz (where a melody is recognised): only 0-4 dB
  clear in bars 1, 5, 10 and 16, the folk harp the main competitor, and the recorder's line under the oboe's long
  notes in B. (Bars 4 and 8 are the recorder's answers in the oboe's rests: handoffs, not burial.)
- `battle_fiddle_oboe_mix2` (`FIDDLE_OBOE_MIX2`): oboe +2.5 dB, harp -1.5 dB, recorder under the oboe in B -2 dB;
  answers untouched. The oboe is now at least 3.6 dB clear in every bar it plays (median 8 dB, was 4.7). Lead
  -3.2 dB in the whole mix (was -4.9). Same peak (-1.5 dBFS), RMS and peak-to-average (18.1 dB); stereo width
  unchanged; no compression, no limiting.
- `battle_fiddle_oboe_final`: mix2 with a surgical fix at 0:24.4-0:24.8. Inspected per part: no tuning error (all
  recordings within 6 cents, no pitch movement); the held E6 (beat 56) rang 0.3 s into the staccato D6 and C6, which
  sounded together within 3 dB, and each staccato tail ran into the next note. Only those three notes now end where
  the next begins (`FIDDLE_OBOE_MONO`). The render uses mix2's exact scaling and mix2's own samples outside the
  changed stretch (24.42-26.44 s, the passage plus its echo), so everything else is bit-identical.
- Rule: a lead needs to stay about 4 dB or more clear of everything else in its own range, in every bar it plays.
  Check it bar by bar; whole-piece averages hide the bars where it gets buried.

Never generate a whole arrangement in one pass without evaluating its layers. When something is wrong but hard to
name, render the piece once without each layer.

### Sound and mix rules (each one was a real mistake)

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

### Menu music, second round (in progress, 2026-12-14)

The creator asked to redo the menu music from scratch with the recorded instruments, without reusing `home_flow`,
and for three options. `audio-src/menu_sampled.py`, each piece with its own key, metre, lead and texture, all
following the menu brief (slow, three or four parts, no percussion, parts entering and leaving):
- `menu_hearth` "Hearthside": a 3/4 waltz in G, 76 bpm, about 72 s. Alto recorder over a folk harp waltz (one note
  per beat) and a soft dry cello; soft strings join for the second eight bars; the oboe sings the middle section.
- `menu_lantern` "Lantern Road": a slow 4/4 in D, 70 bpm, about 73 s. Ocarina over concert harp arpeggios and the
  cello; a high whisper of strings, then a slow clarinet line under the second half.
- `menu_willow` "Willow Green": a lilting 4/4 in F, 88 bpm, about 59 s. Flute over folk harp and plucked cello; the
  clarinet sings the middle section with soft strings under it, the flute answers once and closes.

Levels hit the `home_flow` targets (lead about -2.5, harp about -7, bass about -8, strings -13 to -18). The lead is
at least 4 dB clear in every bar of all three (300 Hz-3 kHz), except one bar in each of the last two where a second
voice answers on purpose.

Lessons:
- **Some recordings are uneven from note to note.** The alto recorder's D5 was recorded 12 dB quieter than its E5,
  and the bowed psaltery is as uneven, so melodies dipped under the harp on particular notes. `Inst(even=0.8)`
  levels each recording 80 % of the way to its layer's median. The menu pieces use levelled copies (`m_recorder`,
  `m_oboe`, `m_ocarina`, `m_flute`, `m_clarinet`, `m_folk_harp`, `m_harp`). `even` is off by default, so the
  approved battle tracks render bit-identically (checked).
- **The bowed psaltery stays too uneven** even levelled; it was replaced by the oboe in "Hearthside".
- **Keep the harp under the melody's register** (here its notes stop at G4-B4) so the accompaniment never sits in
  the lead's octave.

Verdict on round two, and what was done:
- "Willow is great but it badly needs mixing, at 0:40 and some other times there's some spikes of the leading
  instrument that really pierce my ears." Measured: the clarinet's upper notes (E5-G5, 0:30 and 0:39-0:44) were
  5-7 dB brighter at 2-6 kHz than the rest of the melody, the flute's C6/D6 about 4 dB. Fix (`soft=True`): softer
  copies of the leads (`*_soft`: levelled 90 %, a gentle lowpass, 10 dB dynamic range instead of 18), phrase
  peaks capped lower (`high` 0.68), the clarinet 1.5 dB down, the flute's answer 2 dB down. The loudest 2-6 kHz
  moments fell from -3.7 to -6.6 dB against the whole mix. "Hearthside"'s oboe had the same peaks and got the same
  treatment (-3.4 to -5.6).
- "A bit faster… not too sleepy, and give me lullaby vibes while I'm browsing": Willow 88 -> 94 bpm, Hearthside
  76 -> 82, Lantern Road 70 -> 76.
- "Willow with the leading instrument of Hearth": `menu_willow_recorder`, the alto recorder in place of the flute.
- Rule: **check every lead for bright spikes** (`harsh.py`-style: the loudest 50 ms moments at 2-6 kHz against the
  whole mix). A wind's upper register is much brighter than its middle; give menu leads the soft copies.

**Chosen (2026-12-14): `menu_willow_recorder`**, "my favorite by far". "Willow Green" at 94 bpm with the alto
recorder lead (`willow_mix("m_recorder_soft", 94, soft=True)`); the clarinet keeps the middle section. The creator
on the others: Hearthside and Lantern Road, even sped up, are "too slow, it's kinda depressing"; the flute is not to
their taste. Menu music should be gently moving (about 94 bpm here), never sleepy; the recorder is the menu's voice.

### The final tracks: seamless loops with generic names (2026-12-14)

The creator asked for the three approved pieces as seamless loops, renamed to generic names the game can keep
using. Godot was left alone (Astra was working in it). `python audio-src/loops.py <out_dir>` renders them; copies are
kept in `D:/Projects/FloofQuest/music/`, outside the repo.

| File | Approved piece | Loop |
|------|----------------|------|
| `battle_regular.wav` | `battle_fiddle_oboe_final` (Celtic oboe battle) | 29.14 s, 68 beats at 140 bpm |
| `battle_boss.wav` | `battle_boss_siege_final` ("Breaking the Cairn") | 47.44 s, 136 beats at 172 bpm |
| `home_screen.wav` | `menu_willow_recorder` ("Willow Green", recorder) | 45.96 s, 72 beats at 94 bpm |

- Each file loops as a whole, intro included: the intro becomes a short breath between rounds. The ending is left
  out; whatever rings past the loop point (releases, echo) is folded back onto the start, exactly as if the piece
  went on. The join measured smaller than the piece's ordinary sample-to-sample movement, and the music matches the
  approved render (correlation 1.000).
- Each WAV has a `smpl` chunk marking the whole file as a forward loop, so Godot's import can detect it
  (`edit/loop_mode` "Detect from WAV"), or set the loop by hand: begin 0, end the last sample.
- Level as every approved track: peak -1.5 dBFS, no compression, no fade.
- The mix functions take `loop=True` (`loop_render=True` for the boss) for this; the default renders are unchanged
  and the three approved study files still render bit-identically (checked).
- The draft boss sketch `battle_boss` ("Last Stand") is now `battle_boss_laststand`.

### Editing music by hand (an idea for later)

The creator would like to edit notes themselves ("a studio or something where I can actually edit these things"),
maybe built with Astra later. Godot can't do it: it plays, loops, fades and mixes audio, but doesn't edit notes.
Possible routes:
- **A free studio app with our instruments:** Waveform Free or Reaper, with the free sfizz plugin loading the
  Versilian libraries' own SFZ instruments. Our scripts would export each part as a MIDI track; the creator edits
  notes there, and the edited MIDI comes back to `audio-src` for rendering with our tuning, timing and mix checks.
- **Stems:** each part as its own audio file, for level and mix changes in Audacity. No note changes.
- **A small FloofQuest editor of our own,** for example a piano roll over the scripts' note lists. That is a project
  for Astra and Opus together.
Until then, the creator describes an edit (time, instrument, what is wrong) and it is applied with `splice()`.

### Next

1. Wire `home_screen`, `battle_regular` and `battle_boss` into Godot once Astra is done there and the creator says
   go: the existing "Music" bus; the menu music keeps playing across menu screens without restarting and fades out
   into battles. Ship the rendered audio only (no samples at runtime). The WAVs are 5-8 MB each; decide whether to
   convert to Ogg Vorbis (Godot keeps the loop with `loop` and `loop_offset` 0).
2. For new Celtic pieces, start from the Celtic palette, and build the "one note at a time" rule into `melody` for
   monophonic leads.
3. Ascension and scene music later, each one through sketches with the creator.

## Elements follow the VFX

Element sounds (water, fire, earth, air, thunder, light, dark, cosmic) are **recipes**, not fixed files. Each one is a set
of layers, for example water = splash + bubbles + flow, with settings taken from the skill's VFX: size, intensity,
duration, particle count, and the time of the cast, impact and burst. A skill's sound is assembled from its VFX timeline,
so a big Monsoon wave and a small jab come from the same family but differ naturally. Godot adds slight random pitch
and volume on each play. The study versions in `audio-src/sfx_study.py` only demonstrate the direction. Build the real
ones next to their effects.
