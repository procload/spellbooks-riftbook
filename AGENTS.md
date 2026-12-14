# Riftbook

- For lesson creation, transcription, synchronization or editing, use the [riftbook-lesson skill](.agents/skills/riftbook-lesson/SKILL.md) and run the CLI from the repository root. Put drafts, generated pages and local media in `work/<song>/`. Validate the exact input and test the generated HTML.
- Keep `engine/`, `bin/` and `templates/` independent of the songbook. They run locally on Node 20+ without a key or package install. Use Node 24 and `npm ci` for development. Keep models optional and local.
- Edit the study scores in `examples/`. The extended concert charts, practice drills and chapter cues live in `demo/`. Never edit generated `dist/` or publish a new lesson without explicit permission.
- This is a public repository. Never commit or ship private recordings, model files, credentials, learner state or machine paths. Keep third-party media on the original hosts. Review the [asset notes](docs/attribution.md) and every staged file. Never bulk-add ignored media.
- Run `npm run ci:build` and `npm run ci:check`. Use FFmpeg for the transcription test. For UI or timing changes also run `npm run dev`, then `npm run test:browser` and `npm run test:ux` in separate terminals. Check every song and its generated page.
- A merge into `main` is a production release. Work on a topic branch and open a pull request. Keep previews isolated, never put deployment credentials in the repository, and follow [deployment instructions](docs/deployment.md) for a release.
