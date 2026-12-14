# Updating the songbook CSS

The [v1 pin](../vendor/foundations/manifest.json) is a synthetic fixture using [Riftbook's existing public cream](https://github.com/procload/spellbooks-riftbook/blob/a0c07a16b6ec2124fe9e37ebb94a8fda913293fa/demo/main.css#L5). **Keep this change in draft until the producer verifies compatibility and the owner approves redistribution of a specific export in this public repository and its public previews.**

Riftbook uses `--cream` for light lettering and controls over dark posters, decks and concert panels. Export `--foundation-cream` only if it serves this role. If no source color matches, keep the fixture and revisit the mapping. Paper, ink, clay, themes, fonts, player controls and the 16px desktop and 13px mobile panel radii stay local.

## Verify an export before import

The unpacked v1 directory must contain exactly [manifest.json](../vendor/foundations/manifest.json) and [web/tokens.css](../vendor/foundations/web/tokens.css). The CSS is one flat `:root` rule containing just `--foundation-cream` as a six-digit hex color. Whitespace and a trailing semicolon are optional. Extra properties, comments, imports and theme selectors fail verification.

Run this command on the producer's machine with Node 24. The standalone verifier needs no packages, credentials or network. It checks the supplied lowercase SHA-256 of the raw manifest, the v1 schema, version and source commit format, the exact file set, the CSS byte count and digest, and the cream declaration. It writes nothing and prints only `Verified v1 cream export` on success.

```sh
node tools/tokens.mjs verify "$RELEASE_DIR" "$MANIFEST_SHA256"
```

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

The build rechecks the pin offline and prepends just the cream declaration to `main.css`. The manifest and vendor files stay out of the site. The standalone lesson CLI has no dependency on the pin.
