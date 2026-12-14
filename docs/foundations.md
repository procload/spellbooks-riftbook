# Updating the songbook CSS

The [v1 pin](../vendor/foundations/manifest.json) is a synthetic fixture. Its source commit points to [Riftbook's existing public values](https://github.com/procload/spellbooks-riftbook/blob/a0c07a16b6ec2124fe9e37ebb94a8fda913293fa/demo/main.css#L5). **Keep this change in draft until the owner approves redistribution of a specific release in this public repository and its public previews.** Confirm the property names and meanings against that release.

| Local role | Fixture property | Where it applies |
| --- | --- | --- |
| `--cream` | `--foundation-cream` | Light lettering and controls on posters, decks and concert panels |
| `--r` | `--foundation-radius-lg` | Panel corners above 620px. Smaller screens keep 13px. |

Paper, ink, clay, dark mode, fonts and player controls stay local. The static build selects those two values from a single `:root` block and prepends them to `main.css`. The manifest and other properties stay out of the site. The standalone CLI has no dependency on this pin.

## One update per pull request

1. Start a topic branch from current `main`. With Node 24 and FFmpeg installed, run `npm ci`, `npx playwright install chromium` and `npm run dev`. In another terminal run `SCREENSHOTS=test-results/before npm run test:browser`, then stop the dev server.
2. Obtain the approved export as an unpacked directory and the SHA-256 of its manifest from a trusted release record. Record the owner-approved source commit, content version, permitted destination and any required attribution. Never point the updater at a private source tree. A checksum alone cannot establish approval.
3. Run the following with the release path and the independently recorded lowercase digest.

```sh
node tools/tokens.mjs update "$RELEASE_DIR" "$MANIFEST_SHA256"
node tools/tokens.mjs check
git diff -- vendor/foundations
npm run ci:build
npm run ci:check
npm run dev
```

4. In a second terminal run `SCREENSHOTS=test-results/after npm run test:browser` and `npm run test:ux`. Compare both widths (1366 and 390), including the songbook, maker, Watch, Tab and concert for both songs. Check dark mode and control contrast. Playback positions can vary between captures.
5. Review the complete diff. A routine pin update changes only `web/tokens.css` and `manifest.json` under `vendor/foundations/`. Open a draft PR with the old and new versions, source, digest, checks and before/after evidence. Use the existing [branch preview](deployment.md) and verify both songs there. The preview is public. Keep screenshots of private activity, credentials and unrelated files out of the PR. Revert the pin commit on a review branch to roll back.

The updater runs locally without credentials or network access. Version 1 accepts exactly `manifest.json` and `web/tokens.css`. Builds recheck the schema, content version, full source commit format, byte count and lowercase SHA-256 of the CSS offline. If the release changes names, types or semantics, review the mapping separately.
