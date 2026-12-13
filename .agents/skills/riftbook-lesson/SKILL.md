---
name: riftbook-lesson
description: Generate or refine an interactive guitar lesson in Riftbook from a recording, a timed score, chord changes or a song idea. Use for synchronized guitar tab, film alignment, fretboard playback and loopable practice phrases.
---

# Make a playable guitar lesson

Use the repository root. Read README.md for the version 1 data format. Run `node bin/riftbook.cjs --help`. Set a working path such as `work/night-walk` and create it. Keep media on the user's device. Invoke the CLI directly without an API key.

## Choose the best available input

1. Prefer a user-provided timed chart. Preserve expressive timing. If given a recording of one guitar, run `node bin/riftbook.cjs analyze "input.wav"` and then `node bin/riftbook.cjs transcribe "input.wav" --title "Night Walk" --bpm 96 --key "E major" --chords E,A,B,E -o work/night-walk/lesson.json`. Replace sample values with the user's data. Leave unknown chords as ? and clearly identify a provisional tempo.
2. For a full band, use a supplied isolated part or the optional offline workflow in README.md if available. Review pitch, octave, missing attacks and string choices. Never present a mixed recording's estimates as an exact transcription.
3. If given just a title or video link, make an original study with `node bin/riftbook.cjs new "Night Walk" --bars 8 --bpm 96 --chords E,A,B,E -o work/night-walk/lesson.json`. Adapt the inputs. Write playable notes, or label it as a chord-only exercise. Use verified video IDs and timestamps in sources. Do not invent song details or extract media from web players.
4. For a second file of the same performance run `node bin/riftbook.cjs sync "input.wav" "film.mp4" -o work/night-walk/anchors.json`. Use --anchors with build only for that target. If alignment fails, keep the original clock and explain that limitation. Never reuse anchors for a different take.

## Make it teachable

Ask for missing information only if essential. Use any supplied skill level and practice goal. Break the score into phrases with 0-based starting bars. Give each section a specific cue with a guitar action and a success test. For example, “Land on G♯ as E arrives. Loop it three times at 0.75× without looking.” Check that the pitch, string, fret, chord and timing really agree. Make a useful draft even when only part of a song is supplied.

## Verify and deliver

- Run `node bin/riftbook.cjs validate work/night-walk/lesson.json` then `node bin/riftbook.cjs build work/night-walk/lesson.json --out work/night-walk/web`. Include --anchors when appropriate.
- Open the generated index.html when possible. Check first and last bars, seeking, loop, source links, speed, and the chosen recording. A generated page never embeds a local recording. The learner uses Open local audio or film to pair it.
- Return the playable HTML and editable JSON paths. State which material was measured, inferred, composed or left unchecked. Leave the hosted demo and repository examples unchanged.
