const STORAGE_KEY  = 'dart_scorer_v1';
const PLAYERS_KEY  = 'dart_scorer_players_v1';
const MAX_KNOWN    = 20;

// ── Game state ────────────────────────────────────────────────
export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    // Storage full or unavailable — silently ignore
  }
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed.version !== 1) return null;
    return parsed;
  } catch (e) {
    return null;
  }
}

export function clearState() {
  localStorage.removeItem(STORAGE_KEY);
}

// ── Known players ─────────────────────────────────────────────
// Stored as a JSON array of strings, most-recently-used first.
export function loadKnownPlayers() {
  try {
    const raw = localStorage.getItem(PLAYERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

// Merge newNames into the front of the list; deduplicate; cap at MAX_KNOWN.
export function upsertKnownPlayers(newNames) {
  const existing = loadKnownPlayers();
  const incoming = newNames.filter(n => n && n.trim());
  const rest     = existing.filter(n => !incoming.includes(n));
  const merged   = [...new Set(incoming), ...rest].slice(0, MAX_KNOWN);
  try {
    localStorage.setItem(PLAYERS_KEY, JSON.stringify(merged));
  } catch (e) { /* ignore */ }
  return merged;
}

// Remove one name from the remembered list and return the updated list.
export function removeKnownPlayer(name) {
  const updated = loadKnownPlayers().filter(n => n !== name);
  try {
    localStorage.setItem(PLAYERS_KEY, JSON.stringify(updated));
  } catch (e) { /* ignore */ }
  return updated;
}
