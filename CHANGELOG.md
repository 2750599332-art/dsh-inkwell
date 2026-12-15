# Changelog

All notable changes to this plugin are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] — 2026-12-15

### Added

- **Conversation context.** The enhancement can now read the recent turns of the
  current session and send them along with the draft, so a rewrite follows what
  the author already said. Three modes — `off`, last N turns, and user messages
  only — with the turn count selectable from 1 to 20. Context is background
  only: what reaches the rewriter is bounded (at most 3 messages / 1 500
  characters, read within an 8 s deadline), and any read failure degrades to
  "no context" rather than failing the enhancement.
- **`sessionId` on the enhance route.** Optional and additive. An absent, empty
  or unknown id means "no context"; a non-string value is the only case that is
  a bad request.

### Changed

- **The revert is now only valid while the enhanced text is untouched.**
  Previously the arrow survived any manual edit and would still restore the
  pre-enhancement text. Editing the result — adding, deleting or changing any
  character, including emptying the box — now withdraws the arrow immediately,
  and a press afterwards starts a fresh enhancement instead of restoring
  anything. A fresh enhancement re-arms the revert against the text it replaced.
- The revert's captured baseline is what the composer will actually *hold* after
  the write, not the raw model reply: the composer strips reference-placeholder
  code points, so comparing against the raw prompt would report an untouched
  draft as edited.
- Settings page holds the model, context mode and turn count as one record, so a
  load or a save echo can adopt all three in a single step and none can drift.

### Internal

- Removed dead code and de-duplicated the three routes' request gate, body
  parsing and registration into shared helpers. No behavioural change.
- Declared `engines.dsh` so the Plugin Manager can check compatibility instead of
  inferring it from peer dependencies.
- Shipped `assets/` and `screenshots.json` in the package `files` list.

## [1.0.0] — 2026-11-12

### Added

- One-click prompt enhancement in the composer tool row, rendered immediately
  before the model picker.
- Four-state glyph: star, morphing, spinner, revert arrow.
- Revert to the exact pre-enhancement draft.
- Style keywords, stored at `<DSH_HOME>/prompt-enhancer/keywords.json`.
- Independent enhancement-model choice, read live from the account's catalog.
- Bilingual UI (English and Chinese) following the Harness locale.
