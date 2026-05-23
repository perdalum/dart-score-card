# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [1.3.1] — 2026-05-23

### Added
- MIT licence (`LICENSE` file + notice in `README.md`)

---

## [1.3.0] — 2026-05-23

### Added

#### Statistics
- Every completed game is automatically saved to `localStorage` (up to 200 games)
- New **Statistics screen** accessible via the 📊 button on the setup screen or the
  "📊 Statistics" link on the winner screen
- Per-player lifetime totals across all recorded games:
  - Games played, wins, win percentage
  - Total darts thrown
  - 3-dart average (total points scored ÷ total darts × 3)
- Players ranked by wins descending; top player shown with 🥇
- **Download as JSON** — full raw game history with timestamp and config per game
- **Download as CSV** — aggregated per-player summary table

---

## [1.2.0] — 2026-05-23

### Added
- **Home screen icon** — 180×180 `apple-touch-icon.png` (🎯 on blue `#007aff` background);
  shown when adding the app to the iOS home screen and used as the browser favicon.
  Source in `icon.svg`; regenerate with `make icon` (requires macOS `sips`).

### Changed
- **Makefile — deploy target** (`make deploy`): rsyncs web files directly to the live
  server over SSH, sets `755`/`644` permissions via `--chmod`, removes stale files with
  `--delete`. Trailing-slash bug on the `js` source path fixed (files now land in
  `dart/js/` not flat in `dart/`).
- **Makefile — dist target**: tarball now packs files with `644`/`755` permissions and
  suppresses macOS `._*` resource-fork files (`COPYFILE_DISABLE=1`).
- **Deploy credentials removed from version control** — server hostname and SSH username
  moved to a gitignored `deploy.local.mk` (template: `deploy.local.mk.example`).
- **README** — new *Building and deploying* section covering `make serve`, `make dist`,
  `make deploy`, first-time server setup, SSH key tip, and release tagging workflow.

---

## [1.1.0] — 2026-05-23

### Added

#### End Game button
- New "End Game" button in the turn header; aborts the current game and returns to setup
- Two-tap confirmation required to prevent accidental aborts: first tap arms the button (label changes to "Confirm?", styled in red), second tap within 3 seconds confirms; button resets automatically if not confirmed

#### Remembered players
- Player names are saved to `localStorage` after each game starts (most-recently-used first, up to 20 names)
- "Quick add" section on the setup screen shows chips for all remembered names
- Tap a chip to add that player to the next available roster slot (or extend the roster up to 8)
- Chips are highlighted when the player is already in the current roster
- × button on each chip permanently removes that name from memory

---

## [1.0.0] — 2026-05-22

### Added

#### Game formats
- Straight In / Straight Out
- Double Out (open on any dart, must finish on a double or bull)
- Double In / Double Out (must hit a double to start scoring, must finish on a double)

#### Scoring
- 501 starting score for all players
- 2–8 players with customisable names
- Dart-by-dart entry: select multiplier (Single / Double / Triple) then tap 1–20, Bull (25), D-Bull (50), or Miss
- Multiplier automatically resets to Single after each dart
- Turn commits immediately when the score reaches 0, goes below 0, or reaches 1 in Double Out formats (no need to throw remaining darts after a win or bust)
- Bust detection with visual flash animation; score reverts to start of turn
- Double In: tracks when each player opens and zeroes out pre-open darts

#### UI
- Large, touch-friendly buttons (44 × 44 px minimum) — no native keyboard used for scoring
- Scoreboard showing all players' current scores and 3-dart averages
- Dart progress dots showing the current turn's darts in real time
- Would-bust indicators: buttons whose segment would cause an immediate bust are faded
- Checkout hint banner (green) showing the optimal PDC finish route when remaining ≤ 170 in Double Out
- Double In notice banner indicating a player still needs to open
- Bust flash animation on the remaining score display

#### Undo
- Single undo button steps back one dart at a time
- Undo works across turn boundaries (undoes the last dart of the previous turn)
- Undo stack is in-memory for the current session

#### Persistence
- Full game state auto-saved to `localStorage` after every dart
- Resume banner on page load when a game is in progress
- Rematch button resets scores while keeping players and format

#### Responsive design
- Mobile-first layout (portrait); scoreboard scrolls horizontally
- Two-column layout (scoreboard sidebar + input panel) activates at ≥ 900 px landscape
- Auto dark / light theme via CSS `prefers-color-scheme`
- Safe-area insets for iPhone notch / home bar

#### Checkout table
- Full PDC double-out checkout routes for all achievable scores from 2 to 170
- Includes all maximum checkouts: 170 (T20 → T20 → D-Bull), 167, 164, 161, 160
