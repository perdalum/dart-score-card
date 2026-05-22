// Pure game logic — no DOM, no side effects

// Dart value: segment (0=miss, 1-20, 25=bull) × multiplier (1,2,3)
// Bull can only be ×1 (25) or ×2 (50); no triple bull
export function dartValue(segment, multiplier) {
  return segment * multiplier;
}

// Is this dart a double? (multiplier 2, including double bull)
export function isDouble(segment, multiplier) {
  return multiplier === 2;
}

// Is this dart a valid finishing dart for the given outMode?
// outMode: 'straight' | 'double'
export function isValidFinish(segment, multiplier, outMode) {
  if (outMode === 'straight') return true;
  if (outMode === 'double')   return isDouble(segment, multiplier);
  return false;
}

// Sum value of an array of dart objects [{segment, multiplier}, ...]
export function turnTotal(darts) {
  return darts.reduce((sum, d) => sum + dartValue(d.segment, d.multiplier), 0);
}

// Determine what happens when a player throws these darts.
// Returns { scored, busted, newScore, won }
// Caller is responsible for zeroing pre-open darts before calling (double-in).
export function evaluateTurn(remaining, darts, outMode) {
  const total = turnTotal(darts);
  const newScore = remaining - total;

  // Bust: went below zero
  if (newScore < 0) {
    return { scored: 0, busted: true, newScore: remaining, won: false };
  }

  // Bust: double-out rules when landing on 1 (can never finish from 1)
  if (outMode === 'double' && newScore === 1) {
    return { scored: 0, busted: true, newScore: remaining, won: false };
  }

  // Win: exactly 0
  if (newScore === 0) {
    const lastDart = darts[darts.length - 1];
    if (!isValidFinish(lastDart.segment, lastDart.multiplier, outMode)) {
      // Didn't finish on required dart type — bust
      return { scored: 0, busted: true, newScore: remaining, won: false };
    }
    return { scored: total, busted: false, newScore: 0, won: true };
  }

  // Normal score
  return { scored: total, busted: false, newScore, won: false };
}

// Check if adding this dart to current turn darts would bust
// Used to highlight/disable impossible inputs
export function wouldBust(remaining, currentDarts, newDart, outMode) {
  const darts = [...currentDarts, newDart];
  const total = turnTotal(darts);
  const newScore = remaining - total;
  if (newScore < 0) return true;
  if (outMode === 'double' && newScore === 1) return true;
  return false;
}

// Check if a player has "opened" based on double-in rule
// Returns true if any dart in the given array is a double
export function checkOpened(darts) {
  return darts.some(d => isDouble(d.segment, d.multiplier));
}

// Compute a player's 3-dart average from their completed turns
export function threedartAverage(turns) {
  if (turns.length === 0) return 0;
  const totalScored = turns.reduce((sum, t) => sum + t.scored, 0);
  const totalDarts  = turns.reduce((sum, t) => sum + t.darts.length, 0);
  if (totalDarts === 0) return 0;
  return (totalScored / totalDarts) * 3;
}

// Build initial player state array from config
export function buildPlayers(config) {
  return config.playerNames.slice(0, config.playerCount).map(name => ({
    name,
    score: config.startingScore,
    opened: config.inMode === 'straight', // straight-in = immediately opened
    turns: [],
  }));
}

// Build fresh game state from config
export function newGameState(config) {
  return {
    version: 1,
    phase: 'playing',
    config,
    players: buildPlayers(config),
    currentPlayerIndex: 0,
    currentTurnDarts: [],
    winner: null,
  };
}

// Default config
export function defaultConfig() {
  return {
    playerCount: 2,
    playerNames: ['Player 1', 'Player 2', 'Player 3', 'Player 4',
                  'Player 5', 'Player 6', 'Player 7', 'Player 8'],
    startingScore: 501,
    inMode: 'straight',   // 'straight' | 'double'
    outMode: 'double',    // 'straight' | 'double'
  };
}
