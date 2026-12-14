# Reviewing a melody on guitar

Open the complete review link. Press **Play** to start just before the first sung note. **Concert** follows the Live Music Archive stream. **Concert + tab** adds a synthesized pluck at each attack. **Tab only** plays the guide independently and skips the long instrumental gaps. On a phone, tap the section name to jump to another verse.

- Use **Open local vocal** with the full-length stem from the same performance. Switch to **Vocal + tab** to compare the guide against the singer at half speed. An edited file or another performance will have different timing.
- Each line is a practice window. Repeated numbers mark separate attacks, horizontal bars show duration and dotted numbers deserve a second listen. The fretboard previews the next pitch in cream and lights the sounding note in orange.
- Tap a fret to hear it. **Loop line** returns to the start of the current phrase. **Full guitar tab** opens all sung lines.
- **Flag this spot** marks the playhead. Add a comment, then use **Copy feedback** to share your list. Local files are read through the browser. Flags disappear when you reload or close the page.

## Maintaining the Ardmore draft

Keep the version 1 lesson in `work/against-the-wind/lesson.json`. Use seconds from the start of track 21, including the introduction. A bar represents a practice line. Use `?` for unknown chords and a bar without notes for an instrumental break. Supply an explicit end for each note. Keep the melody monophonic in frets 0–5. Leave local audio and analysis in the ignored workspace.

```sh
node bin/riftbook.cjs validate work/against-the-wind/lesson.json
node bin/riftbook.cjs build work/against-the-wind/lesson.json --out work/against-the-wind/tab
node tools/seal-study.mjs
```

The last command replaces `demo/hoffman.review.json` with an authenticated, encrypted score. It reads or creates a random key locally in the ignored private directory. Keep that key for revisions so existing links still work. The local `review.url` contains the complete URL. Anyone with the link can read and copy the chart. Only send it to reviewers. The fragment stays in the browser and the static host receives no key. Treat the link like a private document. Keep it out of commits, tickets, screenshots and build logs.

A clean checkout builds the site and runs tests using an original exercise without the local score or link. Before publishing a revision, play the updated link against the preview origin and follow the [release process](deployment.md). Review [music attribution and permissions](attribution.md) separately before wider distribution.
