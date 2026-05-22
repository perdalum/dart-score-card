# 501 Dart Scorer — Specification, Design & Architecture

## Context
Building a browser-only 501 dart-game scoring app. No backend, no frameworks, no build step. Must work equally well on iPhone, iPad, and desktop. All state lives in `localStorage`.

---

## 1. Requirements Summary

| Dimension | Decision |
|-----------|----------|
| Starting score | 501 only |
| Players | 2–8, custom names |
| Formats | Straight In/Out · Double Out only · Double In / Double Out |
| Input style | Dart-by-dart (multiplier first, then number) |
| Checkout hints | Show optimal route when remaining ≤ 170 |
| Theme | CSS `prefers-color-scheme` auto dark/light |
| Persistence | `localStorage`, resume on reload |

---

## 2. Game Rules

### Turn
- 3 darts per turn; enter each individually
- After all 3 darts (or a bust), move to next player

### Bust conditions
- `remaining − turnTotal < 0` → bust
- **Double Out / Double In+Out**: `remaining − turnTotal === 1` → bust (can never finish on 1)
- **Double Out / Double In+Out**: `remaining − turnTotal === 0` and final dart is not a double → bust
- On bust: score reverts to start of turn, turn ends

### Double In
- Score stays at 501 until the player hits any double segment
- Pre-open darts are tracked in history but score unchanged

### Win
- Exact 0 remaining (with correct out dart for the chosen format)

---

## 3. Dart Input Model

```
Dart = { segment: 0–25, multiplier: 1|2|3, value: segment × multiplier }
  segment 0  = MISS (value 0)
  segment 25 = Bull (single 25, double 50; no triple)
```

**Input flow (2 taps per dart)**:
1. Tap multiplier: `S` / `D` / `T` (default: S on each new dart)
2. Tap number `1–20`, `BULL`, or `MISS`
   → dart is recorded immediately; move to next dart
   → after dart 3, calculate turn result

Undo button: removes last recorded dart (within current turn), wraps back across turns if all 3 slots empty.

---

## 4. Screens

### Setup Screen
- Player count stepper (2–8, +/− buttons)
- Player name fields (tap-to-edit, defaults: Player 1 … Player 8)
- Format selector (radio-style cards): Straight In/Out · Double Out · Double In/Out
- Start Game button

### Game Screen — Portrait (iPhone)
```
┌───────────────────────────────────┐
│ SCOREBOARD (compact, all players) │
│ ★ Player 1   156  [current]       │
│   Player 2   341                  │
├───────────────────────────────────┤
│ Player 1's Turn  •  Remaining: 156│
│ Dart 1 ○  Dart 2 ○  Dart 3 ○     │
│ Checkout: T20 → T16 → D20        │ ← only when ≤170
├───────────────────────────────────┤
│ Multiplier  [S]  [D]  [T]        │
│ ─────────────────────────────────│
│  [ 1][ 2][ 3][ 4][ 5]           │
│  [ 6][ 7][ 8][ 9][10]           │
│  [11][12][13][14][15]            │
│  [16][17][18][19][20]            │
│  [BULL=25]        [DBULL=50]     │
│  [MISS]              [UNDO]      │
└───────────────────────────────────┘
```

### Game Screen — Landscape / iPad / Desktop
Two-column layout: scoreboard on left, input panel on right.

### Winner Screen
- Player name + "Wins!"
- Finishing dart shown (e.g. "D16")
- Stats: 3-dart average, darts thrown, legs won
- Buttons: New Game · Rematch (same players, same format)

---

## 5. Checkout Hint Table
Pre-computed JS object for all finishable scores 2–170 (double out).
Each entry: array of up to 3 dart descriptions (e.g. `"T20"`, `"D20"`, `"Bull"`).
Only shown when: `remaining ≤ 170` AND `outMode` requires double finish.
Source: standard PDC checkout table.

---

## 6. State Shape

```js
{
  version: 1,
  phase: 'setup' | 'playing' | 'finished',
  config: {
    playerCount: 4,
    playerNames: ['Alice', 'Bob', ...],
    startingScore: 501,
    inMode: 'straight' | 'double',
    outMode: 'straight' | 'double',
  },
  players: [
    {
      name: 'Alice',
      score: 501,          // current remaining
      opened: true,        // false until first double (double-in only)
      turns: [             // completed turns
        {
          darts: [{segment:20, multiplier:3}, ...],
          scored: 60,      // 0 if busted or pre-open
          busted: false,
        }
      ]
    }
  ],
  currentPlayerIndex: 0,
  currentTurnDarts: [],    // dart objects for the turn in progress (0–3)
  winner: null,            // player index when finished
}
```

---

## 7. File Structure

```
dart/
├── index.html        HTML shell; all 3 screens in DOM, visibility toggled
├── style.css         CSS custom properties + prefers-color-scheme + media queries
├── js/
│   ├── checkouts.js  Exported CHECKOUTS object (static data, ~300 entries)
│   ├── game.js       Pure functions: scoreDart, applyTurn, isBust, canFinish
│   ├── storage.js    saveState() / loadState() via localStorage
│   ├── ui.js         All DOM-render functions; imports from game.js
│   └── app.js        State singleton; event handlers; wires everything together
```

All files loaded via `<script type="module">` — no bundler needed.

---

## 8. Key Implementation Details

### Input UX
- Selected multiplier highlighted with accent colour; resets to `S` after each dart
- Number buttons disabled for segments that would guarantee a bust (e.g. T7 when remaining=20 in double-out and that would leave 0 without a double) — visual aid
- Bust flash: brief red overlay on score panel before advancing turn

### Scoreboard
- Current player row highlighted
- Scores in large, bold type
- Show darts-per-turn average in smaller text below name
- Compact enough that 8 players fit without scroll on iPhone

### Undo
- Stack of committed darts (across turns) stored in `undoStack`
- Undo pops last dart, recalculates score, re-opens turn if needed
- Only undoes within the current game session (localStorage persists; undo does not survive reload — acceptable)

### Persistence
- `saveState()` called after every dart and turn
- On startup: check for saved state; if `phase !== 'setup'` show resume banner
  ("Game in progress — Resume / New Game")
- New Game clears localStorage

### Responsive CSS Strategy
- Base styles: mobile-first (portrait)
- `@media (min-width: 600px)`: tablet portrait — larger buttons
- `@media (min-width: 900px) and (orientation: landscape)`: two-column layout
- Button minimum tap target: 44×44 px (Apple HIG)
- Input panel pinned to bottom on mobile using `position: sticky / fixed`

---

## 9. Verification Plan

1. Open `index.html` directly in browser (file:// — no server needed)
2. Setup: configure 2-player game, Double Out
3. Enter darts turn-by-turn, verify score decrements correctly
4. Trigger a bust — verify score reverts and turn passes
5. Verify Double In: first darts don't score until a double lands
6. Checkout hint: reduce score to 120, verify hint appears and is correct
7. Finish a game — verify winner screen shows
8. Reload mid-game — verify state resumes
9. Test on iPhone Safari (add to home screen), iPad landscape, desktop Chrome/Firefox
10. Toggle OS dark/light mode — verify theme follows
