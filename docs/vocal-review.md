# Playing a vocal melody on guitar

Choose [Against the Wind](https://riftbook.spellbooks.ai/lesson?song=against-the-wind) from the [songbook](https://riftbook.spellbooks.ai/). The same three lesson modes work across the songbook.

- **Watch** follows five teachers through the accompaniment. The four notes under a chapter are the starting pitches of four vocal lines. Tap one to hear the line or loop all four at 75% speed. Choose **Edit** for more chapter choices, including the chorus and outro. If YouTube cannot play a chapter inline, the direct link opens the original video at the lesson cue.
- **Melody tab** follows the singer in standard tuning. Play the notes as if you were singing. Switch to **Fretboard** to see the same notes on the neck. The speaker menu lets you play with a muted rhythm, just the guitar, or just the rhythm.
- **Practice** pairs six ear exercises with fretboard questions. Your earlier work in Brown-Eyed Women or Deal guides the suggested practice sequence. Progress is saved separately for each song.

## Listening against the performance

Choose **Concert audio** to hear the [Ardmore recording](https://archive.org/details/phoffman2026-04-08.litz.neumannU89i.flac16/phoffman2026-04-08t21.mp3). The concert follows the original timeline. It opens near the first sung note or at the line you were studying. Choose Introduction for the beginning of the tape.

- Select **Concert + tab** to hear a synthesized melody over the recording. **Local file** accepts a matching audio or video, including a full-length isolated vocal. Local files stay on your device.
- Tap a fret to jump to that note. **Loop line** repeats the current vocal phrase. Dotted numbers mark pitches worth a second listen. **Full guitar tab** shows all 48 sung lines.
- **Flag this spot** marks the playhead. Add a comment and use **Copy feedback** to share your list. Copy before navigating away or refreshing.

## Editing the lesson

The [version 1 score](../examples/against-the-wind.json) uses seconds from the start of track 21. Each bar represents a practice line. Unknown chords use `?`. Lines with no notes preserve the introduction, instrumental break and applause. Releases are explicit and the tempo is approximate.

[The guide](../demo/wind-guide.js) removes only those silent lines from the study clock and maps every attack back to its concert time. The [lesson definitions](../demo/wind.js) select phrases and reference pitches from that score. Keep local audio, stems and analysis in the ignored workspace. Review [music attribution and permissions](attribution.md) before sharing an arrangement.

```sh
node bin/riftbook.cjs validate examples/against-the-wind.json
node bin/riftbook.cjs build examples/against-the-wind.json --out work/against-the-wind/tab
npm run ci:build
npm run ci:check
```

Run the browser suite against the dev server as described in the [README](../README.md). Follow the [release process](deployment.md) to publish changes.
