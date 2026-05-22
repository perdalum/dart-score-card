import CHECKOUTS from './checkouts.js';
import { threedartAverage, wouldBust } from './game.js';

// ── Screen switching ────────────────────────────────────────
export function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

// ── Setup screen ─────────────────────────────────────────────
export function renderSetup(config, hasSavedGame) {
  // Player count
  document.getElementById('player-count-value').textContent = config.playerCount;
  document.getElementById('btn-player-minus').disabled = config.playerCount <= 2;
  document.getElementById('btn-player-plus').disabled  = config.playerCount >= 8;

  // Player name inputs — show/hide rows
  for (let i = 0; i < 8; i++) {
    const row = document.getElementById(`player-row-${i}`);
    if (i < config.playerCount) {
      row.classList.remove('hidden');
      const input = row.querySelector('input');
      if (document.activeElement !== input) {
        input.value = config.playerNames[i];
      }
    } else {
      row.classList.add('hidden');
    }
  }

  // Format options
  document.querySelectorAll('.format-option').forEach(el => {
    const inMode  = el.dataset.inMode;
    const outMode = el.dataset.outMode;
    const selected = inMode === config.inMode && outMode === config.outMode;
    el.classList.toggle('selected', selected);
  });

  // Resume banner
  const banner = document.getElementById('resume-banner');
  banner.classList.toggle('visible', hasSavedGame);
}

// ── Scoreboard ───────────────────────────────────────────────
export function renderScoreboard(state) {
  const inner = document.querySelector('.scoreboard-inner');
  inner.innerHTML = '';

  state.players.forEach((p, i) => {
    const avg = threedartAverage(p.turns);
    const isCurrent = i === state.currentPlayerIndex;
    const card = document.createElement('div');
    card.className = 'score-card' + (isCurrent ? ' current' : '');
    card.innerHTML = `
      <div class="score-card-name">${escHtml(p.name)}</div>
      <div class="score-card-score">${p.score}</div>
      <div class="score-card-avg">${avg > 0 ? avg.toFixed(1) + ' avg' : ''}</div>
    `;
    inner.appendChild(card);
  });
}

// ── Turn header ──────────────────────────────────────────────
export function renderTurnHeader(state) {
  const player = state.players[state.currentPlayerIndex];
  const { config, currentTurnDarts } = state;

  document.querySelector('.turn-player-name').textContent = player.name + "'s turn";
  document.querySelector('.turn-remaining').textContent = player.score;

  // Dart dots
  const dotsContainer = document.querySelector('.dart-dots');
  dotsContainer.innerHTML = '';
  for (let i = 0; i < 3; i++) {
    const dot = document.createElement('div');
    dot.className = 'dart-dot';
    const dart = currentTurnDarts[i];
    if (dart) {
      dot.classList.add('filled');
      dot.textContent = formatDart(dart.segment, dart.multiplier);
    } else if (i === currentTurnDarts.length) {
      dot.textContent = i + 1;
    }
    dotsContainer.appendChild(dot);
  }

  // Checkout hint
  const hint = document.getElementById('checkout-hint');
  const outMode = config.outMode;
  if (outMode === 'double' && player.score <= 170 && player.score >= 2) {
    const route = CHECKOUTS[player.score];
    if (route) {
      hint.textContent = 'Checkout: ' + route.join(' → ');
      hint.classList.add('visible');
    } else {
      hint.classList.remove('visible');
    }
  } else {
    hint.classList.remove('visible');
  }

  // Double-in notice
  const notice = document.getElementById('double-in-notice');
  if (config.inMode === 'double' && !player.opened) {
    notice.textContent = 'Hit a double to open!';
    notice.classList.add('visible');
  } else {
    notice.classList.remove('visible');
  }
}

// ── Input panel ──────────────────────────────────────────────
export function renderInputPanel(state, selectedMultiplier) {
  const player = state.players[state.currentPlayerIndex];
  const { currentTurnDarts, config } = state;

  // Update multiplier buttons
  document.querySelectorAll('.mult-btn').forEach(btn => {
    btn.classList.toggle('active', parseInt(btn.dataset.mult) === selectedMultiplier);
  });

  // Disable T if bull is selected (no triple bull)
  // We handle this in the number buttons below

  // Update number buttons — show bust warnings
  document.querySelectorAll('.num-btn').forEach(btn => {
    const seg = parseInt(btn.dataset.seg);
    const mult = selectedMultiplier;
    // Triple not valid for bull (25)
    const isTripleBull = seg === 25 && mult === 3;
    if (isTripleBull) {
      btn.classList.add('triple-disabled');
      btn.disabled = true;
      return;
    }
    btn.classList.remove('triple-disabled');
    btn.disabled = false;

    // Bust indicator (only show if player is opened)
    if (player.opened) {
      const testDart = { segment: seg, multiplier: mult };
      const wouldB = wouldBust(player.score, currentTurnDarts, testDart, config.outMode);
      btn.classList.toggle('would-bust', wouldB);
    } else {
      btn.classList.remove('would-bust');
    }
  });

  // Update special buttons
  const bull25 = document.getElementById('btn-bull');
  const dbull  = document.getElementById('btn-dbull');

  if (bull25 && player.opened) {
    const testBull = { segment: 25, multiplier: 1 };
    bull25.classList.toggle('would-bust', wouldBust(player.score, currentTurnDarts, testBull, config.outMode));
  }
  if (dbull && player.opened) {
    const testDbull = { segment: 25, multiplier: 2 };
    dbull.classList.toggle('would-bust', wouldBust(player.score, currentTurnDarts, testDbull, config.outMode));
  }

  // Undo button — disable if no darts thrown at all and no turns in history
  const undoBtn = document.getElementById('btn-undo');
  if (undoBtn) {
    const canUndo = currentTurnDarts.length > 0 ||
                    state.players.some(p => p.turns.length > 0);
    undoBtn.disabled = !canUndo;
  }
}

// ── Winner screen ────────────────────────────────────────────
export function renderWinner(state) {
  const winner = state.players[state.winner];
  const lastTurn = winner.turns[winner.turns.length - 1];
  const lastDart = lastTurn ? lastTurn.darts[lastTurn.darts.length - 1] : null;
  const avg = threedartAverage(winner.turns);
  const totalDarts = winner.turns.reduce((s, t) => s + t.darts.length, 0);

  document.querySelector('.winner-name').textContent = winner.name;
  document.querySelector('.winner-finish').textContent =
    lastDart ? 'Checked out on ' + formatDart(lastDart.segment, lastDart.multiplier) : '';
  document.getElementById('winner-avg').textContent   = avg.toFixed(1);
  document.getElementById('winner-darts').textContent = totalDarts;
  document.getElementById('winner-turns').textContent = winner.turns.length;
}

// ── Bust animation ───────────────────────────────────────────
export function flashBust() {
  const el = document.querySelector('.turn-remaining');
  el.classList.remove('bust-flash');
  void el.offsetWidth; // reflow to restart animation
  el.classList.add('bust-flash');
  setTimeout(() => el.classList.remove('bust-flash'), 600);
}

// ── Helpers ──────────────────────────────────────────────────
export function formatDart(segment, multiplier) {
  if (segment === 0) return 'Miss';
  if (segment === 25 && multiplier === 1) return 'Bull';
  if (segment === 25 && multiplier === 2) return 'D-Bull';
  const prefix = multiplier === 3 ? 'T' : multiplier === 2 ? 'D' : 'S';
  return prefix + segment;
}

function escHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
