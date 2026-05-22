const STORAGE_KEY = 'dart_scorer_v1';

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
    // Basic version guard
    if (parsed.version !== 1) return null;
    return parsed;
  } catch (e) {
    return null;
  }
}

export function clearState() {
  localStorage.removeItem(STORAGE_KEY);
}
