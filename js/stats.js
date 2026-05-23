// ── Build a compact record from a finished game state ─────────────────────────
// Saves only what's needed for stats; individual dart segments are discarded.
export function buildGameRecord(state) {
  return {
    ts:     Date.now(),
    config: { inMode: state.config.inMode, outMode: state.config.outMode },
    winner: state.players[state.winner].name,
    players: state.players.map(p => ({
      name:  p.name,
      won:   p.score === 0,
      turns: p.turns.map(t => ({
        scored:    t.scored,
        dartCount: t.darts.length,
        busted:    t.busted,
      })),
    })),
  };
}

// ── Aggregate per-player stats across all recorded games ──────────────────────
export function computePlayerStats(history) {
  const acc = {};   // name → running totals

  for (const record of history) {
    for (const p of record.players) {
      if (!acc[p.name]) {
        acc[p.name] = { games: 0, wins: 0, totalDarts: 0, totalScored: 0 };
      }
      const s = acc[p.name];
      s.games++;
      if (p.won) s.wins++;
      for (const t of p.turns) {
        s.totalDarts  += t.dartCount;
        s.totalScored += t.scored;
      }
    }
  }

  return Object.entries(acc)
    .map(([name, s]) => ({
      name,
      games:        s.games,
      wins:         s.wins,
      winPct:       s.games > 0 ? Math.round(s.wins / s.games * 100) : 0,
      totalDarts:   s.totalDarts,
      // 3-dart average: normalise total scored to per-3-darts
      threeDartAvg: s.totalDarts > 0
        ? Math.round(s.totalScored / s.totalDarts * 3 * 10) / 10
        : 0,
    }))
    .sort((a, b) => b.wins - a.wins || b.threeDartAvg - a.threeDartAvg);
}

// ── Export helpers ─────────────────────────────────────────────────────────────
export function exportStatsJSON(history) {
  return JSON.stringify({
    exported: new Date().toISOString(),
    games:    history.length,
    history,
  }, null, 2);
}

export function exportStatsCSV(playerStats) {
  const header = 'Player,Games,Wins,Win %,Darts Thrown,3-Dart Average';
  const rows = playerStats.map(s =>
    [s.name, s.games, s.wins, s.winPct + '%', s.totalDarts,
     s.threeDartAvg.toFixed(1)].join(',')
  );
  return [header, ...rows].join('\r\n');
}
