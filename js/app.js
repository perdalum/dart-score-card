import { evaluateTurn, newGameState, defaultConfig, dartValue } from './game.js';
import { saveState, loadState, clearState,
         loadKnownPlayers, upsertKnownPlayers, removeKnownPlayer,
         saveGameRecord, loadGameHistory } from './storage.js';
import { buildGameRecord, computePlayerStats,
         exportStatsJSON, exportStatsCSV } from './stats.js';
import {
  showScreen, renderSetup, renderKnownPlayers, renderScoreboard,
  renderTurnHeader, renderInputPanel, renderWinner, renderStats,
  triggerDownload, flashBust, setEndGameButtonState
} from './ui.js';

// ── App state ────────────────────────────────────────────────
let state       = null;
let setupConfig = null;
let selectedMult = 1;

// Undo stack — full state snapshots, in-session only (not persisted)
let undoStack = [];

// End-game confirm state
let endGamePending = false;
let endGameTimer   = null;

// ── Boot ─────────────────────────────────────────────────────
function boot() {
  setupConfig = defaultConfig();
  const saved       = loadState();
  const hasSavedGame = saved && saved.phase !== 'setup';
  if (hasSavedGame) window._savedState = saved;

  renderSetup(setupConfig, hasSavedGame, loadKnownPlayers());
  showScreen('screen-setup');
}

// ── Setup helpers ─────────────────────────────────────────────
function syncNamesFromDOM() {
  for (let i = 0; i < 8; i++) {
    const input = document.getElementById(`name-input-${i}`);
    if (input) setupConfig.playerNames[i] = input.value.trim() || `Player ${i + 1}`;
  }
}

// Current roster: names in the active player slots
function rosterNames() {
  return setupConfig.playerNames.slice(0, setupConfig.playerCount);
}

// Add a remembered player name into the next available slot.
// "Available" = slot whose name is blank or still at the default "Player N".
function addKnownPlayerToRoster(name) {
  syncNamesFromDOM();

  // Already in the roster — just highlight (re-render is enough)
  if (rosterNames().includes(name)) {
    renderSetup(setupConfig, !!window._savedState, loadKnownPlayers());
    return;
  }

  // Find first slot that still has a default / blank name
  const isDefault = (n, i) => !n || n === `Player ${i + 1}`;
  let slot = -1;
  for (let i = 0; i < setupConfig.playerCount; i++) {
    if (isDefault(setupConfig.playerNames[i], i)) { slot = i; break; }
  }

  if (slot >= 0) {
    setupConfig.playerNames[slot] = name;
    const input = document.getElementById(`name-input-${slot}`);
    if (input) input.value = name;
  } else if (setupConfig.playerCount < 8) {
    setupConfig.playerCount++;
    const idx = setupConfig.playerCount - 1;
    setupConfig.playerNames[idx] = name;
    // DOM input will be updated by renderSetup below
  }
  // If 8 slots and all non-default: do nothing

  renderSetup(setupConfig, !!window._savedState, loadKnownPlayers());
}

// ── Start / resume game ───────────────────────────────────────
function startGame(fromSaved) {
  if (fromSaved && window._savedState) {
    state = window._savedState;
    window._savedState = null;
  } else {
    syncNamesFromDOM();
    // Promote current player names to the top of the remembered list
    upsertKnownPlayers(rosterNames());
    state = newGameState(setupConfig);
    clearState();
    saveState(state);
  }
  undoStack    = [];
  selectedMult = 1;
  cancelEndGamePending();
  renderGame();
  showScreen('screen-game');
}

function rematch() {
  const config = state.config;
  state = newGameState(config);
  clearState();
  saveState(state);
  undoStack    = [];
  selectedMult = 1;
  cancelEndGamePending();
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

  undoStack.push(JSON.parse(JSON.stringify(state)));

  state.currentTurnDarts.push({ segment, multiplier });
  selectedMult = 1;   // reset before render

  const player      = state.players[state.currentPlayerIndex];
  const runningTotal = state.currentTurnDarts.reduce(
    (s, d) => s + dartValue(d.segment, d.multiplier), 0);
  const newRemaining = player.score - runningTotal;
  const { outMode }  = state.config;

  // Commit as soon as the turn is terminal (win, bust, or 3 darts thrown)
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

// ── Commit a completed turn ───────────────────────────────────
function commitTurn() {
  const player = state.players[state.currentPlayerIndex];
  const { config } = state;
  let darts = [...state.currentTurnDarts];

  // Double-in: zero out pre-open darts
  if (config.inMode === 'double' && !player.opened) {
    const openIdx = darts.findIndex(d => d.multiplier === 2);
    if (openIdx >= 0) {
      player.opened = true;
      darts = darts.map((d, i) => i < openIdx ? { segment: 0, multiplier: 1 } : d);
    } else {
      darts = darts.map(() => ({ segment: 0, multiplier: 1 }));
    }
  }

  const result = evaluateTurn(player.score, darts, config.outMode);

  player.turns.push({
    darts:  [...state.currentTurnDarts],   // original darts for history display
    scored: result.scored,
    busted: result.busted,
  });

  if (result.busted) flashBust();
  player.score = result.newScore;

  if (result.won) {
    state.winner          = state.currentPlayerIndex;
    state.phase           = 'finished';
    state.currentTurnDarts = [];
    saveState(state);
    saveGameRecord(buildGameRecord(state));   // persist to history
    setTimeout(() => {
      renderWinner(state);
      showScreen('screen-winner');
    }, 600);
    return;
  }

  state.currentTurnDarts  = [];
  state.currentPlayerIndex = (state.currentPlayerIndex + 1) % config.playerCount;
  selectedMult = 1;

  saveState(state);
  renderGame();
}

// ── Undo ──────────────────────────────────────────────────────
function undo() {
  if (undoStack.length === 0) return;
  state        = undoStack.pop();
  selectedMult = 1;
  saveState(state);
  renderGame();
}

// ── End Game ──────────────────────────────────────────────────
function handleEndGame() {
  if (!endGamePending) {
    // First tap — arm the confirmation
    endGamePending = true;
    setEndGameButtonState(true);
    endGameTimer = setTimeout(cancelEndGamePending, 3000);
  } else {
    // Second tap — confirmed, abort game
    cancelEndGamePending();
    clearState();
    state        = null;
    setupConfig  = defaultConfig();
    renderSetup(setupConfig, false, loadKnownPlayers());
    showScreen('screen-setup');
  }
}

function cancelEndGamePending() {
  if (endGameTimer) { clearTimeout(endGameTimer); endGameTimer = null; }
  endGamePending = false;
  setEndGameButtonState(false);
}

// ── Statistics screen ─────────────────────────────────────────
function showStatsScreen() {
  const history    = loadGameHistory();
  const playerStats = computePlayerStats(history);
  renderStats(playerStats, history.length);
  showScreen('screen-stats');
}

// ── Event wiring ──────────────────────────────────────────────
function wireSetup() {
  document.getElementById('btn-player-minus').addEventListener('click', () => {
    syncNamesFromDOM();
    if (setupConfig.playerCount > 2) setupConfig.playerCount--;
    renderSetup(setupConfig, !!window._savedState, loadKnownPlayers());
  });
  document.getElementById('btn-player-plus').addEventListener('click', () => {
    syncNamesFromDOM();
    if (setupConfig.playerCount < 8) setupConfig.playerCount++;
    renderSetup(setupConfig, !!window._savedState, loadKnownPlayers());
  });

  for (let i = 0; i < 8; i++) {
    const input = document.getElementById(`name-input-${i}`);
    if (input) {
      input.addEventListener('change', () => {
        setupConfig.playerNames[i] = input.value.trim() || `Player ${i + 1}`;
        // Re-render chips so "in-roster" highlight stays accurate
        renderKnownPlayers(loadKnownPlayers(), rosterNames());
      });
    }
  }

  document.querySelectorAll('.format-option').forEach(el => {
    el.addEventListener('click', () => {
      syncNamesFromDOM();
      setupConfig.inMode  = el.dataset.inMode;
      setupConfig.outMode = el.dataset.outMode;
      renderSetup(setupConfig, !!window._savedState, loadKnownPlayers());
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
    renderSetup(setupConfig, false, loadKnownPlayers());
  });

  // Known-players chip interactions (event delegation on the list container)
  document.getElementById('known-players-list').addEventListener('click', e => {
    const addBtn    = e.target.closest('.known-add');
    const removeBtn = e.target.closest('.known-remove');
    if (addBtn)    addKnownPlayerToRoster(addBtn.dataset.name);
    if (removeBtn) {
      syncNamesFromDOM();
      const updated = removeKnownPlayer(removeBtn.dataset.name);
      renderKnownPlayers(updated, rosterNames());
    }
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

  document.getElementById('btn-bull') .addEventListener('click', () => recordDart(25, 1));
  document.getElementById('btn-dbull').addEventListener('click', () => recordDart(25, 2));
  document.getElementById('btn-miss') .addEventListener('click', () => recordDart(0,  1));
  document.getElementById('btn-undo') .addEventListener('click', undo);
  document.getElementById('btn-end-game').addEventListener('click', handleEndGame);

  document.getElementById('btn-new-game').addEventListener('click', () => {
    setupConfig = defaultConfig();
    clearState();
    window._savedState = null;
    renderSetup(setupConfig, false, loadKnownPlayers());
    showScreen('screen-setup');
  });
  document.getElementById('btn-rematch').addEventListener('click', rematch);
}

function wireStats() {
  document.getElementById('btn-stats').addEventListener('click', showStatsScreen);
  document.getElementById('btn-stats-winner').addEventListener('click', showStatsScreen);

  document.getElementById('btn-stats-back').addEventListener('click', () => {
    showScreen('screen-setup');
  });

  document.getElementById('btn-download-json').addEventListener('click', () => {
    const history = loadGameHistory();
    triggerDownload(exportStatsJSON(history), 'dart-stats.json', 'application/json');
  });

  document.getElementById('btn-download-csv').addEventListener('click', () => {
    const history     = loadGameHistory();
    const playerStats = computePlayerStats(history);
    triggerDownload(exportStatsCSV(playerStats), 'dart-stats.csv', 'text/csv');
  });
}

// ── Init ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  wireSetup();
  wireGame();
  wireStats();
  boot();
});
