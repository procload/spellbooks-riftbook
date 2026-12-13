# Riftbook

When asked to create, transcribe, synchronize or improve a guitar lesson, read [.agents/skills/riftbook-lesson/SKILL.md](.agents/skills/riftbook-lesson/SKILL.md) and run the CLI from the repository root. No model credentials belong in this project.

Keep song-specific changes in lesson JSON. Use work/<song>/ for local drafts, media and generated builds. Only publish a lesson or commit new examples on explicit request. Do not include recordings, environment files, weights, local paths or personal profiles.

Use Node 20 or newer. Run npm test after engine changes. FFmpeg enables the recording test. Test the generated HTML and the exact input lesson before reporting success. The public songbook is a separate hosted demo. CLI users need only this checkout.
