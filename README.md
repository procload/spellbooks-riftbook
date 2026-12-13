# Riftbook

Build an interactive guitar lesson from a local recording or a timed score. Riftbook generates one offline HTML file with synchronized tablature, a fretboard, phrase navigation, looping, speed controls and a synthesized guitar guide.

[Play the two full studies](https://riftbook.procload.chatgpt.site/) · [Deal](examples/deal.json) · [Brown-Eyed Women](examples/brown-eyed-women.json)

## Give it to Codex

Open this repository in Codex. The repository instructions point to [the lesson skill](.agents/skills/riftbook-lesson/SKILL.md). Try this prompt.

> Use $riftbook-lesson to make an interactive study from work/my-take.wav. It's my single-note lead over E, A, B and E at 96 BPM. I struggle to land on chord tones. Give me two four-bar loops with a specific listening goal. Build and check the lesson, then show me how to play along.

No API key, package install or hosted account is needed by Riftbook. The agent runs in your existing environment. Node.js 20+ is required. Install FFmpeg for local audio or video analysis.

## Play an example

```sh
git clone https://github.com/procload/spellbooks-riftbook.git
cd spellbooks-riftbook
node bin/riftbook.cjs build examples/brown-eyed-women.json
node bin/riftbook.cjs serve
```

Open [localhost:4173](http://127.0.0.1:4173/) or open `out/index.html` directly. Click a fret to hear it. Try looping a measure at 0.75×. The same CLI builds `examples/deal.json`. The full hosted songbook also includes instructor chapters, ear checks and concert playback. The generated lessons have a smaller, offline player and link to the teachers on YouTube.

## Build a different song

Create a fresh chart, edit the notes and cues, validate it, and compile it.

```sh
node bin/riftbook.cjs new "Night Walk" --key "A minor" --chords Am,D,C,G --bpm 88 --bars 8 -o work/night/lesson.json
node bin/riftbook.cjs validate work/night/lesson.json
node bin/riftbook.cjs build work/night/lesson.json -o work/night/web
```

For clean single-note lines start with the recording instead. These steps read the first audio channel and estimate pitch, onset, duration and a playable fingering. BPM, key and harmony come from you. The default tempo is 100 BPM. The draft assumes 4/4 and a downbeat at the beginning. Edit bar starts when the band drifts or there is a count-in.

```sh
node bin/riftbook.cjs analyze work/my-take.wav
node bin/riftbook.cjs transcribe work/my-take.wav --title "My take" --bpm 96 --key "E major" --chords E,A,B,E -o work/take.json
node bin/riftbook.cjs validate work/take.json
node bin/riftbook.cjs build work/take.json -o work/take
```

Choose **Open local audio or film** and select the same file. The browser uses the media clock. A different recording of the same performance can run at another speed or start at a different time. Generate a separate build with its own timing points.

```sh
node bin/riftbook.cjs sync work/my-take.wav work/camera.mp4 -o work/camera.json
node bin/riftbook.cjs build work/take.json --anchors work/camera.json -o work/film
```

Choose the camera file in that build. Only use it within the overlapping excerpt. One timing point corrects start time. Several can correct speed changes. Repeated or ambiguous passages may yield no match. Never assume two performances of the same song will align.

## Lesson format v1

```json
{
  "version": 1,
  "title": "Three notes home",
  "key": "E major",
  "bpm": 96,
  "duration": 2.5,
  "bars": [[0, "E"]],
  "notes": [[0, 3, 4], [0.625, 3, 6], [1.25, 2, 5]],
  "sections": [{"bar": 0, "title": "Resolve to E", "cue": "Sing B, C♯, E. Play it twice from memory."}],
  "sources": []
}
```

All times use seconds. Bars are [start, chord, optional second-half chord]. Use common ASCII names such as C#m. Chord-only bars use the built-in shapes in engine/chart.cjs. Unknown shapes display the chord label only. Notes are [onset, string, fret, optional marking, optional target fret, optional release]. String 1 is high E. Use null to skip a field. The marking "check" flags a pitch for review. Other technique names are editorial annotations. Section bar indices start at 0. Sources take title, youtube (11-character ID) and start. Optional anchors are ordered [scoreSeconds, mediaSeconds] pairs. See the examples for complete studies.

## Optional mixed-band workflow

This experimental path uses the demo's Demucs separation, Basic Pitch network and harmonic lead estimator. Run in a dedicated Python environment. Supply your own authorized local media and the [original htdemucs_6s checkpoint](https://dl.fbaipublicfiles.com/demucs/hybrid_transformer/5c90dfd2-34c22ccb.th) at `models/5c90dfd2-34c22ccb.th`. The loader checks its SHA-256. The following example analyzes a 20-second phrase of a recording over a minute long.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r engine/requirements.txt
python -m pip install --no-deps basic-pitch==0.4.0
python engine/separate.py work/band.wav work/stems --seconds 65
python engine/detect.py work/stems
python engine/performance.py work/stems work/notes.json --start 40 --end 60
node bin/riftbook.cjs transcribe work/band.wav --notes work/notes.json --bpm 100 -o work/band.json
node bin/riftbook.cjs build work/band.json -o work/band
```

This keeps recording-relative timestamps. Start at the measured phrase. The Python model focuses on lead notes in MIDI 51–80. Both guitars can be in the stem. Neither the model nor the lightweight detector can verify the performer's fingering. Review by ear. Recordings are limited to 20 minutes for the CLI. Use short excerpts for model work.

## Development and sharing

Run `npm test`. The suite builds both examples, checks timing inversion and validates a synthetic melody against known pitches. The FFmpeg integration test skips if FFmpeg is absent.

The CLI runs locally. It serves only the generated index on loopback. Lesson text, cues, note data, links and timing points are included in the HTML. Check them before sharing. Never commit private material or secrets.

Code is MIT licensed. The two noncommercial study examples are independent teaching material. The code license grants no rights to the underlying songs, videos or recordings. No endorsement is implied. The linked videos stay with their creators.
