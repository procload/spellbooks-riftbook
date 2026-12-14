# Riftbook by Spellbooks

[Open the songbook](https://riftbook.spellbooks.ai/) · [Deal](https://riftbook.spellbooks.ai/lesson?song=deal) · [Brown-Eyed Women](https://riftbook.spellbooks.ai/lesson?song=brown-eyed-women) · [MIT software](LICENSE)

Riftbook is open-source infrastructure for generative music education. Start with a phrase you want to play. Listen for the note that lands when the chord changes. Find it on your guitar, then try landing on the same note somewhere else on the neck.

The CLI turns a timed score or local recording into a single HTML lesson with playable tab, a synchronized fretboard, a synthesized guide, measure loops and speed controls. The [Codex skill](.agents/skills/riftbook-lesson/SKILL.md) helps you write the exercise, check the fingering and test the result. The CLI runs without an API key, account, network call or npm install.

## Try the full songbook

The noncommercial songbook has two guitar lessons. Start with **Deal**, select a teacher’s chapter in **Watch**, then open **Tab**. Tap a fret number, switch to **Fretboard**, slow the guide down or turn off the lead. In **Practice**, compare two takes and find the target pitch by tapping it on the fretboard. A first visit offers four small steps through the opening phrase. The address keeps your song, view and phrase, so a reload or the back button returns you to where you were. The pages follow your system's light or dark setting.

Open **Brown-Eyed Women** to try the same skill in E major. Your answers in Deal shape a three-phrase plan. Teacher and chapter editing tools live behind **Make a lesson** in the footer. Practice history, saved cues and chapter edits live in this browser on this origin. They do not follow you to another device, a preview or a new hostname.

### Play with the band

Open [the Capitol solo at bar 50](https://riftbook.spellbooks.ai/lesson?song=brown-eyed-women&film=1&bar=50) or [the Buffalo solo](https://riftbook.spellbooks.ai/lesson?song=deal&film=solo). Three views follow the same recording.

- **Play with Jerry** gives you a short guitar exercise. In bar 50 of Brown-Eyed Women, play C♯ on the high E at fret 9. Move to fret 12 for E as C♯ minor arrives. **Hear it** pauses the recording and plays the synthesized example at the selected speed. **Show tab** displays the exercise. Tap a fret to hear one note. **Loop it** repeats those bars of the recording so you can play along.
- **Understand Jerry** gives you a listening question. At the same change, try holding C♯ at fret 9. Listen to it change from the third of A to the root of C♯ minor. Compare that sound with the moving line.
- **Play like Jerry** follows the credited Buffalo reconstruction where available. For passages without concert tab, use the prompts to pick out the guitar by ear. **Study tab** in Brown-Eyed Women opens six separate exercises on simplified changes. The Capitol fingerings remain unverified.

The small dots trace the major scale. Named notes belong to the chord. Orange marks a suggested target. Pick the root, third or fifth in **Play with Jerry** or switch positions to try the same sound elsewhere. Tap the credit below a chart to see who wrote it and which sources informed it.

Choose **Compare the solos** to loop the same change on each pass. Listen for A moving to C♯7 in Buffalo, or the two-beat A bar resolving to E at the Capitol. To link a specific passage, add `&bar=50` to a concert film or [audience recording](https://riftbook.spellbooks.ai/lesson?song=brown-eyed-women&film=audio&bar=50) URL using the number you see in the player.

**Concert film** opens the original YouTube player with an interactive concert chart. Jump to a solo, loop a bar, set A and B around a phrase, slow down to 50% or 75% where supported, or use **Timing** to nudge the chart. **Concert audio** streams the audience tape from Internet Archive. **Local file** accepts your own compatible audio or video. The Capitol Theatre study also matches files by sound, offers manual cues and can listen to eight seconds of speaker audio with microphone permission. The Buffalo study uses its film cue and manual timing. Use the same performance. Another performance will not stay in sync.

The browser analyzes selected files and microphone samples locally. External streams contact YouTube or Internet Archive and depend on their availability, playback policies and regional restrictions. The official Buffalo film can block embedding. Choose **Watch on YouTube** at the selected time, **Play concert audio** for the synchronized audience tape, or **Local file**. The generated [Deal](https://riftbook.spellbooks.ai/engine/deal/) and [Brown-Eyed Women](https://riftbook.spellbooks.ai/engine/brown-eyed-women/) pages run offline once saved. They use the compact CLI player. The full curated experience, teacher chapters and cross-song exercises live in [demo/](demo/).

## Install and play an example

Use Node.js 20 or newer for the standalone CLI. Install FFmpeg on your PATH for local audio analysis, transcription and matching. Use Node 24 for the full development setup.

```sh
git clone https://github.com/procload/spellbooks-riftbook.git
cd spellbooks-riftbook
node bin/riftbook.cjs --help
node bin/riftbook.cjs validate examples/deal.json
node bin/riftbook.cjs build examples/deal.json -o out/deal
node bin/riftbook.cjs build examples/brown-eyed-women.json -o out/brown
node bin/riftbook.cjs serve out/deal
```

Open [localhost:4173](http://127.0.0.1:4173/) or open either generated `index.html` directly. The server listens on loopback and only serves that lesson. Choose a fresh output directory for every study.

## Generate a lesson with Codex

Open the cloned repository root in Codex. Select `$riftbook-lesson` in the skills picker or mention it in your prompt. Codex uses your existing session. Riftbook has no model credentials to configure.

> Use $riftbook-lesson to compose an eight-bar call and response in D major at 92 BPM. Keep it on the top three strings, give me a listening cue for each four-bar loop and check that the last note lands on D. Build and test it under work/answer.

> Use $riftbook-lesson with work/my-take.wav. Run the local CLI to transcribe my single-note lead over E, A, B and E at 96 BPM. Flag uncertain notes. Match work/camera.mp4 from the same take, then validate and build a separate lesson for the film.

The skill drafts and validates JSON, then checks the generated lesson. Review the notes by ear and edit the JSON. Keep recordings, profiles and drafts under `work/`. A standalone page contains the chart, notes, cues, source links and timing points. It does not embed your recording. Review anything you share.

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

For a vocal line, see [reviewing a melody on guitar](docs/vocal-review.md). The concert player can compare a recording with a synthesized guide and collect timestamped corrections in the browser.

## How it fits together

| Path | Responsibility |
| --- | --- |
| [bin/](bin/) and [engine/](engine/) | Local CLI, score validation, pitch estimation, tab layout, audio fingerprints and reversible timing maps |
| [templates/](templates/) and [examples/](examples/) | Self-contained offline player and version 1 lesson inputs |
| [.agents/skills/](.agents/skills/) | Codex instructions for authoring and checking a lesson |
| [demo/](demo/) | Curated songbook, extended concert scores, teacher links, practice logic, artwork and synthesized guides |
| [tools/](tools/) and [tests/](tests/) | Static build, release guard, HTTPS verification, engine tests and browser checks |

The [build](tools/build.mjs) generates each study from the example JSON, compiles both standalone pages, and shares the engine’s chart and clock with the full player. A Web Worker matches fingerprints and an AudioWorklet captures an optional microphone sample. Only an explicit list of web files and [hash-checked assets](demo/assets.json) goes to `dist/`. The demo never calls the CLI or a model server.

## Local development

```sh
npm ci
npm test
npm run build
npm run ci:check
npm run dev
```

Open [127.0.0.1:8787](http://127.0.0.1:8787/). Restart the dev command after changing source files to rebuild. In another terminal, with FFmpeg installed, run the browser checks.

```sh
npx playwright install chromium
npm run test:browser
npm run test:ux
```

The Node suite includes an original melody with known pitches and timing. Its FFmpeg integration test skips when FFmpeg is absent. The browser suite checks both layouts, audio, video, a synthetic reference match, loops, practice history and both generated players. It isolates external providers. Check live chapters, films and archive streams separately before a release.

## Cloudflare releases

[Workers Builds](docs/deployment.md) runs `npm run ci:build` on pushes. Successful `main` builds run `npm run ci:deploy` and compare the published files to the build over HTTPS. Other repository branches use `npx wrangler preview` for a separate public preview. Fork pull requests have a credential-free build and packaging check. Run `npm run check-production` after building the exact release locally to repeat the public check.

The [Worker configuration](wrangler.jsonc) serves Static Assets on `riftbook.spellbooks.ai`. There is no database, sign-in requirement or server-side AI. See the [deployment guide](docs/deployment.md) for domain provisioning, Git settings and rollback.

## Contributing

A public lesson starts with an embeddable concert film, a timed chart for that performance and a personal playing exercise. Verify the intro, both solos and a late cue. Keep automatic estimates and audio-only experiments in local drafts. Credit the source and writer in the study JSON and the [map record](demo/maps.json). A by-ear transcription needs a named player who checked it against the recording and the date they did so. Update the marked block in [attribution](docs/attribution.md) with the output of `node tools/public-lessons.mjs`.

Work on a branch and explain the musical or technical problem in your pull request. For a timing change, include a small original test case with expected notes or seconds. Keep the engine independent from song-specific cues. Run the checks above and exercise both layouts when the UI changes. Never commit learner profiles, local paths, credentials, media from a lesson or model weights. Obtain permission for new examples and document their sources before proposing them.

## License and credits

The [MIT license](LICENSE) covers the software and documentation. Rights to songs, recordings, instructional material, artwork and fonts are separate. The two demonstrations are independent noncommercial studies. Neither the artists nor the teachers endorse the project. Read the [source credits and redistribution notes](docs/attribution.md) before sharing or adapting any study material.
