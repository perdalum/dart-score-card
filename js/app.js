import { evaluateTurn, newGameState, defaultConfig, dartValue } from './game.js';
import { saveState, loadState, clearState } from './storage.js';
import {
  showScreen, renderSetup, renderScoreboard,
  renderTurnHeader, renderInputPanel, renderWinner, flashBust
} from './ui.js';

// ── App state ────────────────────────────────────────────────
let state = null;
let setupConfig = null;
let selectedMult = 1;   // currently selected multiplier: 1, 2, or 3

// Undo stack: full state snapshots (in-session only, not persisted)
let undoStack = [];

// ── Boot ─────────────────────────────────────────────────────
function boot() {
  setupConfig = defaultConfig();
  const saved = loadState();
  const hasSavedGame = saved && saved.phase !== 'setup';
  if (hasSavedGame) window._savedState = saved;

  renderSetup(setupConfig, hasSavedGame);
  showScreen('screen-setup');
}

// ── Setup helpers ─────────────────────────────────────────────
function syncNamesFromDOM() {
  for (let i = 0; i < 8; i++) {
    const input = document.getElementById(`name-input-${i}`);
    if (input) setupConfig.playerNames[i] = input.value.trim() || `Player ${i + 1}`;
  }
}

// ── Start / resume game ───────────────────────────────────────
function startGame(fromSaved) {
  if (fromSaved && window._savedState) {
    state = window._savedState;
    window._savedState = null;
  } else {
    syncNamesFromDOM();
    state = newGameState(setupConfig);
    clearState();
    saveState(state);
  }
  undoStack = [];
  selectedMult = 1;
  renderGame();
  showScreen('screen-game');
}

function rematch() {
  const config = state.config;
  state = newGameState(config);
  clearState();
  saveState(state);
  undoStack = [];
  selectedMult = 1;
  renderGame();
  showScreen('screen-game');
}

// ── Render game ───────────────────────────────────────────────
function renderGame() {
  renderScoreboard(state);
  renderTurnHeader(state);
  renderInputPanel(state, selectedMult);
}

// ── Dart entry ────────────────────────────────────────────────
function recordDart(segment, multiplier) {
  if (!state || state.phase !== 'playing') return;
  if (state.currentTurnDarts.length >= 3) return;

  // Snapshot for undo before any mutation
  undoStack.push(JSON.parse(JSON.stringify(state)));

  state.currentTurnDarts.push({ segment, multiplier });

  // Reset multiplier BEFORE rendering so the UI reflects the new state
  selectedMult = 1;

  const player = state.players[state.currentPlayerIndex];
  const runningTotal = state.currentTurnDarts.reduce((s, d) => s + dartValue(d.segment, d.multiplier), 0);
  const newRemaining = player.score - runningTotal;
  const { outMode } = state.config;

  // Commit immediately if all 3 darts thrown OR the turn is already terminal:
  //   - score would go negative (bust)
  //   - score would reach exactly 1 with double-out (unreachable, bust)
  //   - score would reach exactly 0 (win or bust, depending on finish dart)
  const isTerminal = state.currentTurnDarts.length === 3 ||
    newRemaining < 0 ||
    (outMode === 'double' && newRemaining === 1) ||
    newRemaining === 0;

  if (isTerminal) {
    commitTurn();
  } else {
    renderGame();
    saveState(state);
  }
}

// ── Commit a completed 3-dart turn ───────────────────────────
function commitTurn() {
  const player = state.players[state.currentPlayerIndex];
  const { config } = state;
  let darts = [...state.currentTurnDarts];

  // Double-in: zero out any darts thrown before the player opens
  if (config.inMode === 'double' && !player.opened) {
    const openIdx = darts.findIndex(d => d.multiplier === 2);
    if (openIdx >= 0) {
      // Player opened on this dart — pre-open darts score 0
      player.opened = true;
      darts = darts.map((d, i) => i < openIdx ? { segment: 0, multiplier: 1 } : d);
    } else {
      // No double hit this turn — all darts are wasted
      darts = darts.map(() => ({ segment: 0, multiplier: 1 }));
    }
  }

  const result = evaluateTurn(player.score, darts, config.outMode);

  // Record history with original darts (not zeroed) for display
  player.turns.push({
    darts: [...state.currentTurnDarts],
    scored: result.scored,
    busted: result.busted,
  });

  if (result.busted) flashBust();
  player.score = result.newScore;

  if (result.won) {
    state.winner = state.currentPlayerIndex;
    state.phase = 'finished';
    state.currentTurnDarts = [];
    saveState(state);
    setTimeout(() => {
      renderWinner(state);
      showScreen('screen-winner');
    }, 600);
    return;
  }

  // Advance to next player
  state.currentTurnDarts = [];
  state.currentPlayerIndex = (state.currentPlayerIndex + 1) % config.playerCount;
  selectedMult = 1;

  saveState(state);
  renderGame();
}

// ── Undo ──────────────────────────────────────────────────────
function undo() {
  if (undoStack.length === 0) return;
  state = undoStack.pop();
  selectedMult = 1;
  saveState(state);
  renderGame();
}

// ── Event wiring ──────────────────────────────────────────────
function wireSetup() {
  document.getElementById('btn-player-minus').addEventListener('click', () => {
    syncNamesFromDOM();
    if (setupConfig.playerCount > 2) setupConfig.playerCount--;
    renderSetup(setupConfig, !!window._savedState);
  });
  document.getElementById('btn-player-plus').addEventListener('click', () => {
    syncNamesFromDOM();
    if (setupConfig.playerCount < 8) setupConfig.playerCount++;
    renderSetup(setupConfig, !!window._savedState);
  });

  for (let i = 0; i < 8; i++) {
    const input = document.getElementById(`name-input-${i}`);
    if (input) {
      input.addEventListener('change', () => {
        setupConfig.playerNames[i] = input.value.trim() || `Player ${i + 1}`;
      });
    }
  }

  document.querySelectorAll('.format-option').forEach(el => {
    el.addEventListener('click', () => {
      syncNamesFromDOM();
      setupConfig.inMode  = el.dataset.inMode;
      setupConfig.outMode = el.dataset.outMode;
      renderSetup(setupConfig, !!window._savedState);
    });
  });

  document.getElementById('btn-start').addEventListener('click', () => {
    syncNamesFromDOM();
    startGame(false);
  });

  document.getElementById('btn-resume-yes').addEventListener('click', () => startGame(true));
  document.getElementById('btn-resume-no').addEventListener('click', () => {
    clearState();
    window._savedState = null;
    renderSetup(setupConfig, false);
  });
}

function wireGame() {
  document.querySelectorAll('.mult-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedMult = parseInt(btn.dataset.mult);
      renderInputPanel(state, selectedMult);
    });
  });

  document.querySelectorAll('.num-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      recordDart(parseInt(btn.dataset.seg), selectedMult);
    });
  });

  // Bull buttons have fixed multiplier (not affected by selectedMult)
  document.getElementById('btn-bull') .addEventListener('click', () => recordDart(25, 1));
  document.getElementById('btn-dbull').addEventListener('click', () => recordDart(25, 2));
  document.getElementById('btn-miss') .addEventListener('click', () => recordDart(0,  1));
  document.getElementById('btn-undo') .addEventListener('click', undo);

  document.getElementById('btn-new-game').addEventListener('click', () => {
    setupConfig = defaultConfig();
    clearState();
    window._savedState = null;
    renderSetup(setupConfig, false);
    showScreen('screen-setup');
  });
  document.getElementById('btn-rematch').addEventListener('click', rematch);
}

// ── Init ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  wireSetup();
  wireGame();
  boot();
});
