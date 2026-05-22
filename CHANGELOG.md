# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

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
