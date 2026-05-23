# 501 Darts Score Keeper

A browser-based score keeper for the 501 dart game. No backend, no build step — open `index.html` and play.

## Features

- **2–8 players** with customisable names
- **Three game formats**
  - Straight In / Straight Out
  - Double Out (most common pub format)
  - Double In / Double Out
- **Dart-by-dart entry** — select Single / Double / Triple, then tap a number
- **Immediate bust / win detection** — turn ends as soon as the score hits 0 or goes below
- **Checkout hints** — optimal finish route shown whenever remaining ≤ 170 (Double Out)
- **Would-bust indicators** — buttons that would cause a bust are faded
- **Undo** — step back one dart at a time, across turns
- **Persistent state** — game survives a browser refresh via `localStorage`; resume banner on reload
- **Auto dark / light theme** — follows the device `prefers-color-scheme` setting
- **Fully responsive** — designed for iPhone, iPad, and desktop

## How to run

```
open index.html          # macOS
start index.html         # Windows
xdg-open index.html      # Linux
```

Or serve with any static file server:

```
npx serve .
```

No build step, no dependencies, no installation required.

## Building and deploying

### Prerequisites

- **make** (standard on macOS / Linux)
- **rsync** (standard on macOS / Linux)
- SSH access to the web server

### Local development

Serve the project from its root directory on port 3000:

```bash
make serve
```

### Build a release tarball

```bash
make dist
```

Produces a versioned tarball and SHA-256 checksum in `dist/`:

```
dist/dart-scorer-1.1.0.tar.gz
dist/dart-scorer-1.1.0.tar.gz.sha256
```

The version is read from the nearest git tag (e.g. `version-1.1.0`).
Files are packed with `644` permissions on files and `755` on directories.
macOS resource-fork `._*` files are suppressed.

### Deploy to a web server

Copy the example config and fill in your values (this file is gitignored
and never committed):

```bash
cp deploy.local.mk.example deploy.local.mk
# edit deploy.local.mk with your SSH username, hostname, and path
```

Then deploy:

```bash
make deploy
```

This rsyncs `index.html`, `style.css`, and the `js/` directory to the
server, sets correct permissions, and removes any stale files.
SSH key authentication is recommended so you are not prompted for a
password on every deploy:

```bash
ssh-copy-id your-username@your-server.example.com
```

### First-time server setup

Create the target directory before the first deploy:

```bash
ssh your-username@your-server.example.com "mkdir -p public_html/dart"
make deploy
```

### Tagging a release

```bash
git tag version-1.2.0
make dist     # builds dist/dart-scorer-1.2.0.tar.gz
make deploy   # pushes to the live server
```

## File structure

```
index.html          HTML shell — three screens toggled by JS
style.css           All styles; CSS custom properties for theming
js/
  app.js            State management, event wiring, game flow
  game.js           Pure scoring logic (no DOM)
  ui.js             DOM rendering functions
  storage.js        localStorage save / load / clear
  checkouts.js      PDC double-out checkout table (scores 2–170)
CHANGELOG.md        Version history
Makefile            Build, dist, and deploy targets
```

## Game rules

Each player starts at 501. Players throw 3 darts per turn; the score of each dart is subtracted from the remaining total. A player wins by reaching exactly 0.

**Bust:** if a throw would take the score below 0, to exactly 1 (Double Out), or to 0 on a non-double dart (Double Out), the entire turn is void and the score reverts.

**Double Out:** the final dart must land on a double segment or the bullseye (50).

**Double In:** a player's score doesn't start decreasing until they land a double. Pre-open darts do not count.

## Checkout hints

Suggested routes are taken from the standard PDC checkout table. They appear as a green banner above the input when the current player's score is 170 or below and the format requires a double finish.

## Licence

MIT © 2026 Per Møldrup-Dalum — see [LICENSE](LICENSE) for the full text.

## Keyboard / touch

The input panel never invokes the device keyboard. All scoring is done through on-screen buttons with a minimum touch target of 44 × 44 px.
