/**
 * LocalStorage Persistence, Schema Versioning & JSON Backup/Import
 */

export const STORAGE_KEY = 'calisflow_state_v1';
export const ACTIVE_WORKOUT_KEY = 'calisflow_active_workout_v1';
export const SCHEMA_VERSION = 1;

export function createDefaultRunningSettings() {
  return {
    enabled: false,
    level: 'starter',       // 'starter' | 'easy' | 'steady'
    daysPerWeek: 2,         // 1 | 2 | 3
    currentStage: 1,        // Auto-increments smoothly as runs are completed
    runsAtCurrentStage: 0
  };
}

export function createDefaultSettings() {
  return {
    level: 'beginner',          // 'beginner' | 'intermediate' | 'advanced'
    daysPerWeek: 3,             // 2..6
    preferredDays: [0, 2, 4],   // Mon=0 .. Sun=6
    durationMin: 30,            // 20 | 30 | 45
    split: 'auto',              // 'auto' | 'full_body' | 'upper_lower' | 'ppl'
    theme: 'dark',              // 'dark' | 'light'
    soundEnabled: true,
    vibrationEnabled: true,
    autoRestTimer: true,
    includeWarmupCooldown: true,
    running: createDefaultRunningSettings()
  };
}

export function createDefaultState() {
  return {
    version: SCHEMA_VERSION,
    onboarded: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    settings: createDefaultSettings(),
    weeks: {},              // { 'YYYY-MM-DD': WeekPlan }
    history: [],            // Completed calisthenics logs
    runningHistory: [],     // Completed jogging logs
    exerciseProgress: {},   // { [exerciseId]: { sessions, bestReps, bestDuration, lastReps, lastDuration, deltaReps, deltaDuration, lastFeedback } }
    rescheduleLog: []       // Adaptive rescheduling history
  };
}

function getStorageBackend() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

/**
 * Migrates older schema payloads forward safely to SCHEMA_VERSION.
 */
export function migrateState(raw) {
  if (!raw || typeof raw !== 'object') {
    return createDefaultState();
  }

  const defaults = createDefaultState();
  const migrated = {
    ...defaults,
    ...raw,
    version: SCHEMA_VERSION,
    settings: {
      ...defaults.settings,
      ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}),
      running: {
        ...createDefaultRunningSettings(),
        ...(raw.settings?.running && typeof raw.settings.running === 'object' ? raw.settings.running : {})
      }
    },
    weeks: raw.weeks && typeof raw.weeks === 'object' ? raw.weeks : {},
    history: Array.isArray(raw.history) ? raw.history : [],
    runningHistory: Array.isArray(raw.runningHistory) ? raw.runningHistory : [],
    exerciseProgress: raw.exerciseProgress && typeof raw.exerciseProgress === 'object' ? raw.exerciseProgress : {},
    rescheduleLog: Array.isArray(raw.rescheduleLog) ? raw.rescheduleLog : []
  };

  // Validate settings constraints
  if (!['beginner', 'intermediate', 'advanced'].includes(migrated.settings.level)) {
    migrated.settings.level = 'beginner';
  }
  if (![20, 30, 45].includes(Number(migrated.settings.durationMin))) {
    migrated.settings.durationMin = 30;
  }
  if (!Array.isArray(migrated.settings.preferredDays) || migrated.settings.preferredDays.length < 2) {
    migrated.settings.preferredDays = [0, 2, 4];
    migrated.settings.daysPerWeek = 3;
  } else {
    const cleanDays = [...new Set(migrated.settings.preferredDays.map(Number).filter((d) => d >= 0 && d <= 6))].sort((a, b) => a - b);
    migrated.settings.preferredDays = cleanDays.length >= 2 ? cleanDays : [0, 2, 4];
    migrated.settings.daysPerWeek = migrated.settings.preferredDays.length;
  }

  return migrated;
}

export function loadState() {
  const storage = getStorageBackend();
  if (!storage) return createDefaultState();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    return migrateState(JSON.parse(raw));
  } catch (err) {
    console.warn('Failed to parse saved state, starting fresh:', err);
    return createDefaultState();
  }
}

export function saveState(state) {
  const storage = getStorageBackend();
  if (!storage) return false;
  try {
    state.version = SCHEMA_VERSION;
    state.updatedAt = new Date().toISOString();
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (err) {
    console.error('Failed to save state:', err);
    return false;
  }
}

export function clearAllState() {
  const storage = getStorageBackend();
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
    storage.removeItem(ACTIVE_WORKOUT_KEY);
  } catch {
    // Ignore
  }
}

export function saveActiveWorkoutDraft(draft) {
  const storage = getStorageBackend();
  if (!storage) return;
  try {
    if (!draft) {
      storage.removeItem(ACTIVE_WORKOUT_KEY);
    } else {
      storage.setItem(ACTIVE_WORKOUT_KEY, JSON.stringify(draft));
    }
  } catch {
    // Ignore
  }
}

export function loadActiveWorkoutDraft() {
  const storage = getStorageBackend();
  if (!storage) return null;
  try {
    const raw = storage.getItem(ACTIVE_WORKOUT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Produces a portable JSON backup string with metadata wrapper.
 */
export function exportStateToJSON(state) {
  const payload = {
    app: 'CalisFlow',
    exportedAt: new Date().toISOString(),
    schemaVersion: SCHEMA_VERSION,
    data: state
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Validates and parses a JSON backup string.
 * Returns { ok: true, state } or { ok: false, error }.
 */
export function parseImportedJSON(jsonText) {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Invalid JSON file format.' };
    }
    // Accept either wrapped export format or raw state object
    const rawState = parsed.app === 'CalisFlow' && parsed.data ? parsed.data : parsed;
    if (
      !rawState ||
      typeof rawState !== 'object' ||
      (!rawState.settings && !rawState.weeks && !rawState.history)
    ) {
      return { ok: false, error: 'File does not look like a valid CalisFlow backup.' };
    }
    const migrated = migrateState(rawState);
    return { ok: true, state: migrated };
  } catch (err) {
    return { ok: false, error: `Could not parse JSON: ${err.message}` };
  }
}
