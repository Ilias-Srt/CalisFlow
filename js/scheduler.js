/**
 * Deterministic Workout Planner, Recovery Rule Engine, Adaptive Rescheduler
 * & Post-Workout Auto-Progression Engine.
 */

import { getExerciseById, getExercisesByCategory } from './exercises.js';
import { attachRunningToWeek, recordCompletedRun } from './running.js';

export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const DAY_NAMES_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const STATUS_META = {
  planned: { id: 'planned', label: 'Planned', tone: 'info' },
  completed: { id: 'completed', label: 'Completed', tone: 'success' },
  rest: { id: 'rest', label: 'Rest Day', tone: 'neutral' },
  active_recovery: { id: 'active_recovery', label: 'Active Recovery', tone: 'amber' },
  missed: { id: 'missed', label: 'Missed', tone: 'coral' },
  rescheduled: { id: 'rescheduled', label: 'Rescheduled', tone: 'purple' }
};

export const SPLIT_LABELS = {
  auto: 'Auto (Recommended)',
  full_body: 'Full Body',
  upper_lower: 'Upper / Lower',
  ppl: 'Push / Pull / Legs'
};

const HEAVY_MUSCLE_GROUPS = new Set(['push', 'pull', 'legs']);

// ===================== DATE UTILITIES =====================

export function toDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateString(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDays(dateStr, offset) {
  const dt = parseDateString(dateStr);
  dt.setDate(dt.getDate() + offset);
  return toDateString(dt);
}

export function diffDays(dateStrA, dateStrB) {
  const a = parseDateString(dateStrA);
  const b = parseDateString(dateStrB);
  return Math.round((a - b) / 86400000);
}

/** Mon = 0 .. Sun = 6 */
export function getDayIndex(dateStr) {
  const jsDay = parseDateString(dateStr).getDay();
  return (jsDay + 6) % 7;
}

export function getMondayOfWeek(dateStr) {
  return addDays(dateStr, -getDayIndex(dateStr));
}

export function formatShortDate(dateStr) {
  const dt = parseDateString(dateStr);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatFullDate(dateStr) {
  const dt = parseDateString(dateStr);
  return dt.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
}

export function formatWeekRange(mondayStr) {
  const sundayStr = addDays(mondayStr, 6);
  return `${formatShortDate(mondayStr)} – ${formatShortDate(sundayStr)}`;
}

// ===================== SPLIT & RECOVERY RULES =====================

export function resolveSplit(daysPerWeek, splitSetting = 'auto') {
  if (splitSetting && splitSetting !== 'auto') {
    return splitSetting;
  }
  if (daysPerWeek <= 3) return 'full_body';
  if (daysPerWeek === 4) return 'upper_lower';
  return 'ppl';
}

export function getHeavyGroups(session) {
  if (!session || !Array.isArray(session.muscleGroups)) return [];
  return session.muscleGroups.filter((g) => HEAVY_MUSCLE_GROUPS.has(g));
}

export function getSharedHeavyGroups(sessionA, sessionB) {
  const groupsA = new Set(getHeavyGroups(sessionA));
  if (groupsA.size === 0) return [];
  return getHeavyGroups(sessionB).filter((g) => groupsA.has(g));
}

export function hasMuscleConflict(sessionA, sessionB) {
  return getSharedHeavyGroups(sessionA, sessionB).length > 0;
}

export function validateWeekRecovery(week) {
  if (!week || !Array.isArray(week.days)) {
    return { healthy: true, conflicts: [] };
  }
  const conflicts = [];
  for (let i = 0; i < week.days.length - 1; i++) {
    const a = week.days[i];
    const b = week.days[i + 1];
    const activeA = (a.status === 'planned' || a.status === 'completed') && a.session;
    const activeB = (b.status === 'planned' || b.status === 'completed') && b.session;
    if (activeA && activeB) {
      const shared = getSharedHeavyGroups(a.session, b.session);
      if (shared.length > 0) {
        conflicts.push({
          dayIndexA: i,
          dayIndexB: i + 1,
          dayA: DAY_NAMES[i],
          dayB: DAY_NAMES[i + 1],
          sharedGroups: shared
        });
      }
    }
  }
  return { healthy: conflicts.length === 0, conflicts };
}

export function getRecommendedDaysForCount(count) {
  const presets = {
    2: [0, 3],
    3: [0, 2, 4],
    4: [0, 1, 3, 4],
    5: [0, 1, 2, 4, 5],
    6: [0, 1, 2, 3, 4, 5]
  };
  return presets[count] || presets[3];
}

// ===================== SESSION BUILDER =====================

const FOCUS_TEMPLATES = {
  full_body_a: {
    title: 'Full Body Foundation A',
    focus: 'full_body',
    muscleGroups: ['push', 'pull', 'legs', 'core'],
    pattern: ['push', 'legs', 'pull', 'core', 'push', 'legs', 'pull']
  },
  full_body_b: {
    title: 'Full Body Strength B',
    focus: 'full_body',
    muscleGroups: ['push', 'pull', 'legs', 'core'],
    pattern: ['legs', 'push', 'pull', 'core', 'legs', 'pull', 'core']
  },
  full_body_c: {
    title: 'Full Body Control C',
    focus: 'full_body',
    muscleGroups: ['push', 'pull', 'legs', 'core'],
    pattern: ['pull', 'legs', 'push', 'core', 'push', 'legs', 'core']
  },
  upper: {
    title: 'Upper Body Push & Floor Pull',
    focus: 'upper',
    muscleGroups: ['push', 'pull', 'core'],
    pattern: ['push', 'pull', 'push', 'pull', 'push', 'pull', 'core']
  },
  lower: {
    title: 'Lower Body & Core Power',
    focus: 'lower',
    muscleGroups: ['legs', 'core'],
    pattern: ['legs', 'legs', 'core', 'legs', 'core', 'legs', 'core']
  },
  push: {
    title: 'Push Strength & Stability',
    focus: 'push',
    muscleGroups: ['push', 'core'],
    pattern: ['push', 'push', 'push', 'core', 'push', 'core', 'push']
  },
  pull: {
    title: 'Floor Pull & Posterior Chain',
    focus: 'pull',
    muscleGroups: ['pull', 'core'],
    pattern: ['pull', 'pull', 'pull', 'core', 'pull', 'core', 'pull']
  },
  legs: {
    title: 'Legs, Glutes & Core',
    focus: 'legs',
    muscleGroups: ['legs', 'core'],
    pattern: ['legs', 'legs', 'legs', 'core', 'legs', 'core', 'legs']
  },
  active_recovery: {
    title: 'Active Recovery & Mobility Flow',
    focus: 'active_recovery',
    muscleGroups: ['mobility'],
    pattern: ['warmup', 'cooldown', 'warmup', 'cooldown']
  }
};

function getExercisesForLevel(category, level) {
  const all = getExercisesByCategory(category);
  const rankMap = { beginner: 1, intermediate: 2, advanced: 3 };
  const targetRank = rankMap[level] || 1;

  return [...all].sort((a, b) => {
    const rA = rankMap[a.difficulty] || 1;
    const rB = rankMap[b.difficulty] || 1;
    const dA = Math.abs(rA - targetRank);
    const dB = Math.abs(rB - targetRank);
    if (dA !== dB) return dA - dB;
    return targetRank === 1 ? rA - rB : rB - rA;
  });
}

function buildPrescription(exercise, { durationMin, weekCycleIndex = 0, volumeScale = 1, exerciseProgress = null }) {
  const baseSets = durationMin === 20 ? Math.max(2, exercise.defaultSets - 1)
    : durationMin === 45 ? Math.min(4, exercise.defaultSets + 1)
      : exercise.defaultSets;

  const deload = weekCycleIndex === 3;
  const sets = Math.max(1, Math.round((deload ? Math.max(2, baseSets - 1) : baseSets) * volumeScale));
  const saved = exerciseProgress?.[exercise.id] || null;

  if (exercise.type === 'timer') {
    const bonusSec = weekCycleIndex === 1 ? 5 : weekCycleIndex === 2 ? 10 : 0;
    const delta = saved?.deltaDuration || 0;
    const duration = Math.max(15, Math.round((exercise.defaultDuration + bonusSec + delta) * volumeScale / 5) * 5);
    return {
      exerciseId: exercise.id,
      sets,
      reps: null,
      duration,
      restSeconds: exercise.restSeconds
    };
  }

  const bonusReps = weekCycleIndex === 1 ? 1 : weekCycleIndex === 2 ? 2 : 0;
  const delta = saved?.deltaReps || 0;
  const reps = Math.max(4, Math.round((exercise.defaultReps + bonusReps + delta) * volumeScale));
  return {
    exerciseId: exercise.id,
    sets,
    reps,
    duration: null,
    restSeconds: exercise.restSeconds
  };
}

export function buildWorkoutSession(templateKey, settings, options = {}) {
  const template = FOCUS_TEMPLATES[templateKey] || FOCUS_TEMPLATES.full_body_a;
  const durationMin = Number(settings.durationMin) || 30;
  const level = settings.level || 'beginner';
  const weekCycleIndex = options.weekCycleIndex ?? 0;
  const volumeScale = options.volumeScale ?? 1;
  const variantOffset = options.variantOffset ?? 0;
  const exerciseProgress = options.exerciseProgress || null;

  if (templateKey === 'active_recovery') {
    const warmups = getExercisesByCategory('warmup');
    const cooldowns = getExercisesByCategory('cooldown');
    const flow = [warmups[1], warmups[3], cooldowns[0], cooldowns[3], cooldowns[2]]
      .filter(Boolean)
      .map((ex) => ({
        exerciseId: ex.id,
        sets: 1,
        reps: ex.type === 'reps' ? ex.defaultReps : null,
        duration: ex.type === 'timer' ? ex.defaultDuration : null,
        restSeconds: 15
      }));
    return {
      id: `ar-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      templateKey: 'active_recovery',
      title: 'Active Recovery & Mobility Flow',
      focus: 'active_recovery',
      muscleGroups: ['mobility'],
      estimatedMinutes: 10,
      warmup: [],
      exercises: flow,
      cooldown: [],
      adaptedNote: options.adaptedNote || null
    };
  }

  const exerciseCount = durationMin === 20 ? 4 : durationMin === 45 ? 7 : 5;
  const usedIds = new Set();
  const categoryCursor = {};
  const exercises = [];

  for (let i = 0; i < exerciseCount; i++) {
    const cat = template.pattern[i % template.pattern.length];
    const pool = getExercisesForLevel(cat, level);
    if (!pool.length) continue;

    const cursor = (categoryCursor[cat] || 0) + variantOffset;
    let chosen = null;
    for (let attempt = 0; attempt < pool.length; attempt++) {
      const candidate = pool[(cursor + attempt) % pool.length];
      if (!usedIds.has(candidate.id)) {
        chosen = candidate;
        categoryCursor[cat] = (categoryCursor[cat] || 0) + 1;
        break;
      }
    }
    if (!chosen) chosen = pool[0];
    usedIds.add(chosen.id);
    exercises.push(buildPrescription(chosen, { durationMin, weekCycleIndex, volumeScale, exerciseProgress }));
  }

  const warmupCount = durationMin === 20 ? 2 : durationMin === 45 ? 4 : 3;
  const cooldownCount = durationMin === 20 ? 2 : durationMin === 45 ? 4 : 3;

  const warmupPool = getExercisesByCategory('warmup');
  const cooldownPool = getExercisesByCategory('cooldown');

  const warmup = warmupPool.slice(0, warmupCount).map((ex) => ({
    exerciseId: ex.id,
    sets: 1,
    reps: ex.type === 'reps' ? ex.defaultReps : null,
    duration: ex.type === 'timer' ? ex.defaultDuration : null,
    restSeconds: ex.restSeconds
  }));

  const cooldown = cooldownPool.slice(0, cooldownCount).map((ex) => ({
    exerciseId: ex.id,
    sets: 1,
    reps: ex.type === 'reps' ? ex.defaultReps : null,
    duration: ex.type === 'timer' ? ex.defaultDuration : null,
    restSeconds: ex.restSeconds
  }));

  const estimatedMinutes = Math.max(10, Math.round(durationMin * volumeScale));

  return {
    id: `sess-${templateKey}-${variantOffset}-${Math.random().toString(36).slice(2, 6)}`,
    templateKey,
    title: options.customTitle || template.title,
    focus: template.focus,
    muscleGroups: [...template.muscleGroups],
    estimatedMinutes,
    warmup,
    exercises,
    cooldown,
    adaptedNote: options.adaptedNote || null,
    rescheduledFrom: options.rescheduledFrom || null
  };
}

/**
 * Generates a compact 10–12 min "Minimum Viable Workout" (Quick Session)
 * from any existing workout session (2 sets of the top 3–4 key exercises).
 */
export function generateQuickSession(sourceSession, settings = {}) {
  const base = sourceSession && Array.isArray(sourceSession.exercises) && sourceSession.exercises.length > 0
    ? sourceSession
    : buildWorkoutSession('full_body_a', settings);

  const keyExercises = base.exercises.slice(0, Math.min(4, Math.max(3, base.exercises.length))).map((item) => ({
    ...item,
    sets: 2,
    restSeconds: Math.min(45, item.restSeconds || 45)
  }));

  const shortWarmup = (base.warmup || []).slice(0, 1);
  const shortCooldown = (base.cooldown || []).slice(0, 1);
  const cleanTitle = (base.title || 'Workout').replace(/\s*\(Quick 10–12m\)$/i, '');

  return {
    ...cloneSession(base),
    id: `quick-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: `${cleanTitle} (Quick 10–12m)`,
    isQuickSession: true,
    estimatedMinutes: keyExercises.length >= 4 ? 12 : 10,
    warmup: shortWarmup,
    exercises: keyExercises,
    cooldown: shortCooldown,
    adaptedNote: 'Quick Session (Minimum Viable Workout) — keeps your routine alive in ~10–12 min.'
  };
}

function assignTemplatesForDays(preferredDays, effectiveSplit) {
  const sorted = [...preferredDays].sort((a, b) => a - b);
  const assignments = new Map();

  if (effectiveSplit === 'upper_lower') {
    sorted.forEach((dayIdx, i) => {
      assignments.set(dayIdx, i % 2 === 0 ? 'upper' : 'lower');
    });
    return assignments;
  }

  if (effectiveSplit === 'ppl') {
    const cycle = ['push', 'pull', 'legs'];
    sorted.forEach((dayIdx, i) => {
      assignments.set(dayIdx, cycle[i % 3]);
    });
    return assignments;
  }

  const fbCycle = ['full_body_a', 'full_body_b', 'full_body_c'];
  let fbCounter = 0;

  for (let i = 0; i < sorted.length; i++) {
    const dayIdx = sorted[i];
    const prevDay = i > 0 ? sorted[i - 1] : null;
    const nextDay = i < sorted.length - 1 ? sorted[i + 1] : null;
    const touchesPrev = prevDay !== null && dayIdx - prevDay === 1;
    const touchesNext = nextDay !== null && nextDay - dayIdx === 1;

    if (touchesPrev) {
      const prevTemplate = assignments.get(prevDay);
      assignments.set(dayIdx, prevTemplate === 'upper' ? 'lower' : 'upper');
    } else if (touchesNext) {
      assignments.set(dayIdx, 'upper');
    } else {
      assignments.set(dayIdx, fbCycle[fbCounter % fbCycle.length]);
      fbCounter++;
    }
  }
  return assignments;
}

export function generateWeekPlan(mondayStr, settings, weekNumber = 1, exerciseProgress = null) {
  const preferredDays = [...new Set(settings.preferredDays || [0, 2, 4])].sort((a, b) => a - b);
  const effectiveSplit = resolveSplit(preferredDays.length, settings.split);
  const templateMap = assignTemplatesForDays(preferredDays, effectiveSplit);
  const weekCycleIndex = ((weekNumber - 1) % 4 + 4) % 4;

  const nonTrainingDays = [0, 1, 2, 3, 4, 5, 6].filter((d) => !templateMap.has(d));
  const activeRecoverySet = new Set();
  if (nonTrainingDays.length >= 2) {
    activeRecoverySet.add(nonTrainingDays[Math.floor(nonTrainingDays.length / 2)]);
    if (nonTrainingDays.length >= 4) {
      activeRecoverySet.add(nonTrainingDays[0]);
    }
  } else if (nonTrainingDays.length === 1) {
    activeRecoverySet.add(nonTrainingDays[0]);
  }

  const days = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(mondayStr, i);
    if (templateMap.has(i)) {
      const tplKey = templateMap.get(i);
      days.push({
        date,
        dayIndex: i,
        status: 'planned',
        session: buildWorkoutSession(tplKey, settings, {
          weekCycleIndex,
          variantOffset: i % 2,
          exerciseProgress
        }),
        completedAt: null,
        completionSummary: null
      });
    } else if (activeRecoverySet.has(i)) {
      days.push({
        date,
        dayIndex: i,
        status: 'active_recovery',
        session: buildWorkoutSession('active_recovery', settings),
        completedAt: null,
        completionSummary: null
      });
    } else {
      days.push({
        date,
        dayIndex: i,
        status: 'rest',
        session: null,
        completedAt: null,
        completionSummary: null
      });
    }
  }

  const cycleNames = ['Foundation Week', 'Progressive Build', 'Peak Focus', 'Recovery & Consolidate'];

  const weekObj = {
    weekStart: mondayStr,
    weekNumber,
    cycleLabel: cycleNames[weekCycleIndex],
    split: effectiveSplit,
    days
  };

  if (settings.running?.enabled) {
    attachRunningToWeek(weekObj, settings.running, Math.max(0, weekNumber - 1));
  }

  return weekObj;
}

export function ensureWeeksExist(state, todayStr = toDateString(), weeksAhead = 3) {
  const currentMonday = getMondayOfWeek(todayStr);
  const existingKeys = Object.keys(state.weeks).sort();
  const baseMonday = existingKeys.length > 0 ? existingKeys[0] : currentMonday;

  for (let offset = 0; offset <= weeksAhead; offset++) {
    const monday = addDays(currentMonday, offset * 7);
    if (!state.weeks[monday]) {
      const weekNum = Math.max(1, Math.round(diffDays(monday, baseMonday) / 7) + 1);
      state.weeks[monday] = generateWeekPlan(monday, state.settings, weekNum, state.exerciseProgress);
      if (state.settings.running?.enabled) {
        attachRunningToWeek(state.weeks[monday], state.settings.running, offset, todayStr);
      }
    }
  }
  return state.weeks[currentMonday];
}

export function syncRunningSchedule(state, todayStr = toDateString()) {
  const currentMonday = getMondayOfWeek(todayStr);
  ensureWeeksExist(state, todayStr, 3);

  const weekKeys = Object.keys(state.weeks).sort();
  for (const key of weekKeys) {
    if (key < currentMonday) continue;
    const offset = Math.max(0, Math.round(diffDays(key, currentMonday) / 7));
    attachRunningToWeek(state.weeks[key], state.settings.running, offset, todayStr);
  }
  return state;
}

export function completeScheduledRun(state, dateStr, summary = {}, todayStr = toDateString()) {
  const weekKey = getMondayOfWeek(dateStr);
  const week = state.weeks[weekKey];
  const dayIdx = getDayIndex(dateStr);
  const day = week?.days?.[dayIdx];

  const prescription = day?.run?.prescription || null;
  const result = recordCompletedRun(state, dateStr, {
    stage: prescription?.stage || state.settings.running.currentStage,
    title: summary.title || prescription?.title || 'Guided Jog',
    durationSec: summary.durationSec || (prescription ? prescription.totalMinutes * 60 : 1200),
    estimatedKm: summary.estimatedKm ?? prescription?.estimatedKm ?? 0,
    rpe: summary.rpe || 3,
    notes: summary.notes || ''
  });

  if (day) {
    day.run = {
      status: 'completed',
      prescription: prescription || day.run?.prescription || null,
      completedAt: result.entry.completedAt,
      completionSummary: result.entry
    };
  }

  syncRunningSchedule(state, todayStr);
  return result;
}

export function regenerateFuturePlan(state, todayStr = toDateString()) {
  const currentMonday = getMondayOfWeek(todayStr);

  for (const key of Object.keys(state.weeks)) {
    if (key > currentMonday) {
      delete state.weeks[key];
    }
  }

  const freshCurrent = generateWeekPlan(currentMonday, state.settings, 1, state.exerciseProgress);
  const oldCurrent = state.weeks[currentMonday];

  if (oldCurrent && Array.isArray(oldCurrent.days)) {
    freshCurrent.days = freshCurrent.days.map((newDay, idx) => {
      const oldDay = oldCurrent.days[idx];
      if (!oldDay) return newDay;
      if (oldDay.status === 'completed' || oldDay.date < todayStr) {
        return oldDay;
      }
      return newDay;
    });
  }

  state.weeks[currentMonday] = freshCurrent;
  ensureWeeksExist(state, todayStr, 3);
  syncRunningSchedule(state, todayStr);
  return state;
}

// ===================== ADAPTIVE RESCHEDULING ENGINE =====================

function cloneSession(session) {
  return session ? JSON.parse(JSON.stringify(session)) : null;
}

function getDayObjByDate(state, dateStr) {
  const monday = getMondayOfWeek(dateStr);
  const week = state.weeks[monday];
  if (!week) return null;
  return week.days[getDayIndex(dateStr)] || null;
}

/**
 * Scans all weeks up to todayStr and marks past uncompleted 'planned' days as 'missed'.
 */
export function syncMissedWorkouts(state, todayStr = toDateString()) {
  const currentMonday = getMondayOfWeek(todayStr);
  let currentWeekMissed = 0;

  for (const [weekKey, week] of Object.entries(state.weeks)) {
    if (!week || !Array.isArray(week.days)) continue;
    for (const day of week.days) {
      if (day.date < todayStr && day.status === 'planned' && day.session) {
        day.status = 'missed';
        if (weekKey === currentMonday) {
          currentWeekMissed++;
        }
      }
      if (day.date < todayStr && day.run && day.run.status === 'planned') {
        day.run.status = 'missed';
      }
    }
  }
  return currentWeekMissed;
}

function wouldConflictOnDate(state, targetDateStr, candidateSession, ignoreDates = new Set()) {
  for (const offset of [-1, 1]) {
    const neighborDate = addDays(targetDateStr, offset);
    if (ignoreDates.has(neighborDate)) continue;
    const neighbor = getDayObjByDate(state, neighborDate);
    if (neighbor && (neighbor.status === 'planned' || neighbor.status === 'completed') && neighbor.session) {
      if (hasMuscleConflict(candidateSession, neighbor.session)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Finds the nearest upcoming rest / active_recovery day (from `startDateStr`
 * through Sunday of the same week) where `candidateSession` has zero muscle conflict.
 */
function findSafeRestDateInWeek(state, startDateStr, candidateSession, sourceDateStr) {
  const monday = getMondayOfWeek(startDateStr);
  const week = state.weeks[monday];
  if (!week) return null;

  const ignore = new Set([sourceDateStr]);
  const candidates = [];
  for (const d of week.days) {
    if (d.date < startDateStr) continue;
    if (d.status === 'rest' || d.status === 'active_recovery') {
      if (!wouldConflictOnDate(state, d.date, candidateSession, ignore)) {
        const score = (d.status === 'rest' ? 0 : 1) * 10 + d.dayIndex;
        candidates.push({ date: d.date, dayIndex: d.dayIndex, score });
      }
    }
  }
  candidates.sort((a, b) => a.score - b.score);
  return candidates.length > 0 ? candidates[0] : null;
}

/**
 * Builds a proportional Cascade Shift starting from `shiftStartDateStr`:
 * Takes `sourceDay.session` plus all planned sessions in the current week from `shiftStartDateStr` onward,
 * preserving the original rest gaps between them, and rolls cleanly into next week if Sunday overflows.
 */
function computeCascadeTimeline(state, sourceDateStr, shiftStartDateStr) {
  ensureWeeksExist(state, shiftStartDateStr, 2);
  const sourceDay = getDayObjByDate(state, sourceDateStr);
  if (!sourceDay?.session) return null;

  const monday = getMondayOfWeek(shiftStartDateStr);
  const week = state.weeks[monday];
  if (!week) return null;

  // Collect sessions to cascade: source session + remaining planned workouts from shiftStartDateStr..Sunday
  const upcoming = week.days
    .filter((d) => d.date >= shiftStartDateStr && d.date !== sourceDateStr && d.status === 'planned' && d.session)
    .map((d) => ({ origDate: d.date, session: d.session }));

  const sequence = [
    { origDate: sourceDateStr, session: sourceDay.session },
    ...upcoming
  ];

  // Preserve original inter-workout spacing (days between consecutive workouts)
  const placements = [];
  let cursorDate = shiftStartDateStr;

  for (let i = 0; i < sequence.length; i++) {
    const item = sequence[i];
    if (i > 0) {
      const prevOrig = sequence[i - 1].origDate;
      const origGap = Math.max(1, diffDays(item.origDate, prevOrig));
      cursorDate = addDays(placements[i - 1].targetDate, origGap);
    }

    // Advance if slot is already completed or creates a back-to-back muscle conflict
    let guard = 0;
    while (guard < 7) {
      const slot = getDayObjByDate(state, cursorDate);
      const isCompleted = slot?.status === 'completed';
      const prevPlaced = placements[i - 1];
      const prevConflict = prevPlaced && diffDays(cursorDate, prevPlaced.targetDate) === 1
        && hasMuscleConflict(prevPlaced.session, item.session);

      // Check fixed yesterday completed workout for i === 0
      const fixedPrevDay = i === 0 ? getDayObjByDate(state, addDays(cursorDate, -1)) : null;
      const fixedPrevConflict = fixedPrevDay?.status === 'completed' && fixedPrevDay.session
        && hasMuscleConflict(fixedPrevDay.session, item.session);

      if (!isCompleted && !prevConflict && !fixedPrevConflict) {
        break;
      }
      cursorDate = addDays(cursorDate, 1);
      guard++;
    }

    placements.push({
      origDate: item.origDate,
      targetDate: cursorDate,
      session: item.session
    });
  }

  return placements;
}

/**
 * Counts unresolved missed workouts in the recent window (last 10 days up to yesterday)
 * so 3+ missed days across a week boundary also trigger the Clean Restart flow!
 */
function getRecentMissedDays(state, todayStr) {
  const missed = [];
  for (let offset = 10; offset >= 1; offset--) {
    const dStr = addDays(todayStr, -offset);
    const day = getDayObjByDate(state, dStr);
    if (day && day.status === 'missed' && day.session) {
      missed.push(day);
    }
  }
  return missed;
}

/**
 * Rebalances next week so a skipped muscle group/focus is prioritized early next week.
 */
function prioritizeFocusInNextWeek(state, skippedSession, currentDateStr) {
  if (!skippedSession) return false;
  const nextMonday = addDays(getMondayOfWeek(currentDateStr), 7);
  ensureWeeksExist(state, currentDateStr, 2);
  const nextWeek = state.weeks[nextMonday];
  if (!nextWeek) return false;

  const skippedTemplate = skippedSession.templateKey;
  if (!skippedTemplate || skippedTemplate.startsWith('full_body')) {
    // Full body already covers all muscle groups on the very next session
    return false;
  }

  const firstPlannedIdx = nextWeek.days.findIndex((d) => d.status === 'planned' && d.session);
  if (firstPlannedIdx === -1) return false;
  if (nextWeek.days[firstPlannedIdx].session.templateKey === skippedTemplate) {
    return true;
  }

  // Find if next week already contains that template later and swap them cleanly
  const matchingIdx = nextWeek.days.findIndex(
    (d, idx) => idx > firstPlannedIdx && d.status === 'planned' && d.session?.templateKey === skippedTemplate
  );
  if (matchingIdx !== -1) {
    const tmp = nextWeek.days[firstPlannedIdx].session;
    nextWeek.days[firstPlannedIdx].session = nextWeek.days[matchingIdx].session;
    nextWeek.days[matchingIdx].session = tmp;
    nextWeek.days[firstPlannedIdx].session.adaptedNote = `Prioritized early next week after skipping ${skippedSession.title}`;
    return true;
  }

  // Otherwise replace opening session with the skipped focus
  nextWeek.days[firstPlannedIdx].session = buildWorkoutSession(skippedTemplate, state.settings, {
    exerciseProgress: state.exerciseProgress,
    adaptedNote: `Rebalanced to cover ${skippedSession.title} early next week`
  });
  return true;
}

/**
 * Analyzes missed workouts (or a specific day like TODAY when user taps
 * "Can't train today / Reschedule") and returns deterministic, guilt-free options.
 */
export function analyzeAdaptiveOptions(state, todayStr = toDateString(), { forDateStr = null } = {}) {
  ensureWeeksExist(state, todayStr, 2);

  // MODE A: User clicked "Can't train today / Reschedule" for a specific planned day (usually todayStr)
  if (forDateStr) {
    const targetDay = getDayObjByDate(state, forDateStr);
    if (!targetDay || targetDay.status !== 'planned' || !targetDay.session) {
      return null;
    }

    const tomorrowStr = addDays(forDateStr, 1);
    const safeRest = findSafeRestDateInWeek(state, tomorrowStr, targetDay.session, forDateStr);
    const cascade = computeCascadeTimeline(state, forDateStr, tomorrowStr);
    const quickPreview = generateQuickSession(targetDay.session, state.settings);
    const options = [];

    // 1. Swap with next rest day (Keep Rhythm)
    if (safeRest) {
      options.push({
        id: 'shift_to_rest',
        title: `Swap with ${DAY_NAMES_FULL[safeRest.dayIndex]} (Keep Rhythm)`,
        badge: 'Recommended',
        recommended: true,
        description: `Moves ${targetDay.session.title} to your open ${DAY_NAMES_FULL[safeRest.dayIndex]} rest slot with zero muscle-group conflict. The rest of your week stays stable.`,
        meta: { sourceDate: forDateStr, targetDate: safeRest.date }
      });
    }

    // 2. Cascade Shift (Shift Plan Forward)
    if (cascade && cascade.length > 0) {
      const movedLabel = cascade.map((c) => `${DAY_NAMES[getDayIndex(c.targetDate)]} (${formatShortDate(c.targetDate)})`).join(' → ');
      options.push({
        id: 'cascade_week',
        title: 'Shift Plan Forward (Cascade Shift)',
        badge: !safeRest ? 'Recommended' : 'Keep Order',
        recommended: !safeRest,
        description: `Moves today's workout to tomorrow and shifts upcoming sessions + rest days proportionally: ${movedLabel}.`,
        meta: { sourceDate: forDateStr, shiftStartDate: tomorrowStr, placements: cascade.map((c) => ({ origDate: c.origDate, targetDate: c.targetDate })) }
      });
    }

    // 3. Quick Session (10–12 min Minimum Viable Workout)
    options.push({
      id: 'quick_session',
      title: `Quick Session (${quickPreview.estimatedMinutes} min Minimum Viable)`,
      badge: 'Keep Habit',
      recommended: false,
      description: `Low on time or energy? Shrinks today's workout to 2 sets of the ${quickPreview.exercises.length} key exercises so your routine stays intact.`,
      meta: { sourceDate: forDateStr }
    });

    // 4. Clean Skip & Rebalance Next Week
    options.push({
      id: 'skip_gracefully',
      title: 'Skip Cleanly & Rebalance Next Week',
      badge: 'Zero Guilt',
      recommended: false,
      description: 'Marks today as skipped without penalty and prioritizes these muscles early next week so nothing falls behind.',
      meta: { sourceDates: [forDateStr] }
    });

    return {
      mode: 'today_reschedule',
      sourceDate: forDateStr,
      missedCount: 0,
      headline: `Can't fit ${DAY_NAMES_FULL[targetDay.dayIndex]}'s workout in?`,
      subtext: 'No guilt—adapt today smoothly without losing momentum:',
      options
    };
  }

  // MODE B: Automatic missed workout detection
  const missedDays = getRecentMissedDays(state, todayStr);
  if (missedDays.length === 0) return null;

  const currentMonday = getMondayOfWeek(todayStr);
  const currentWeek = state.weeks[currentMonday];
  const todayIdx = getDayIndex(todayStr);
  const options = [];

  // Single missed workout
  if (missedDays.length === 1) {
    const missed = missedDays[0];
    const safeRest = findSafeRestDateInWeek(state, todayStr, missed.session, missed.date);
    const cascade = computeCascadeTimeline(state, missed.date, todayStr);
    const quickPreview = generateQuickSession(missed.session, state.settings);

    // 1. Swap with next conflict-free rest day
    if (safeRest) {
      options.push({
        id: 'shift_to_rest',
        title: `Swap with ${DAY_NAMES_FULL[safeRest.dayIndex]} (Keep Rhythm)`,
        badge: 'Recommended',
        recommended: true,
        description: `Moves ${missed.session.title} from ${DAY_NAMES[missed.dayIndex]} to ${DAY_NAMES_FULL[safeRest.dayIndex]} with zero back-to-back muscle conflict.`,
        meta: { sourceDate: missed.date, targetDate: safeRest.date }
      });
    }

    // 2. Cascade Shift
    if (cascade && cascade.length > 0) {
      const movedLabel = cascade.map((c) => DAY_NAMES[getDayIndex(c.targetDate)]).join(' → ');
      options.push({
        id: 'cascade_week',
        title: 'Shift Plan Forward (Cascade Shift)',
        badge: !safeRest ? 'Recommended' : 'Keep Order',
        recommended: !safeRest,
        description: `Moves the missed workout to today and shifts subsequent sessions + rest days proportionally (${movedLabel}).`,
        meta: { sourceDate: missed.date, shiftStartDate: todayStr, placements: cascade.map((c) => ({ origDate: c.origDate, targetDate: c.targetDate })) }
      });
    }

    // 3. Quick Session (10–12 min Minimum Viable Workout today)
    const todayObj = getDayObjByDate(state, todayStr);
    if (todayObj && todayObj.status !== 'completed') {
      options.push({
        id: 'quick_session',
        title: `Quick Session Today (${quickPreview.estimatedMinutes} min)`,
        badge: 'Minimum Viable',
        recommended: false,
        description: `Do a compact 2-set version of ${missed.session.title} today (~${quickPreview.estimatedMinutes} min) so you stay in rhythm effortlessly.`,
        meta: { sourceDate: missed.date, targetDate: todayStr }
      });
    }

    // 4. Skip Cleanly & Rebalance Next Week
    options.push({
      id: 'skip_gracefully',
      title: 'Skip Cleanly & Rebalance Next Week',
      badge: 'Zero Guilt',
      recommended: options.length === 0,
      description: `Let ${DAY_NAMES[missed.dayIndex]}'s session go without penalty and rebalance next week if needed.`,
      meta: { sourceDates: [missed.date] }
    });

    return {
      mode: 'single_missed',
      missedCount: 1,
      missedDays: missedDays.map((d) => ({ dayIndex: d.dayIndex, date: d.date, title: d.session.title })),
      headline: `Missed ${DAY_NAMES_FULL[missed.dayIndex]}'s workout? No stress.`,
      subtext: 'Consistency beats perfection. Choose how to adapt your week:',
      options
    };
  }

  // Extended break (2+ or 3+ missed sessions — Clean Restart, zero endless backlog!)
  const isLongBreak = missedDays.length >= 3 || diffDays(todayStr, missedDays[0].date) >= 3;
  const missedDates = missedDays.map((d) => d.date);

  // 1. Clean Restart / Smart Rebalance from today
  const rebalanceSlots = [];
  for (let i = todayIdx; i < 7; i++) {
    if (currentWeek.days[i].status !== 'completed') {
      if (rebalanceSlots.length === 0 || i - rebalanceSlots[rebalanceSlots.length - 1] >= 2) {
        rebalanceSlots.push(i);
      }
    }
    if (rebalanceSlots.length >= 2) break;
  }

  if (rebalanceSlots.length > 0) {
    const slotNames = rebalanceSlots.map((idx) => DAY_NAMES[idx]).join(' & ');
    options.push({
      id: 'rebalance_week',
      title: isLongBreak ? `Clean Restart (${slotNames})` : `Smart Rebalance (${slotNames})`,
      badge: 'Recommended',
      recommended: true,
      description: `Clears all ${missedDays.length} missed sessions without cramming—schedules ${rebalanceSlots.length} fresh, recovery-spaced workout${rebalanceSlots.length > 1 ? 's' : ''} starting cleanly on ${slotNames}.`,
      meta: { slots: rebalanceSlots, sourceDates: missedDates }
    });
  }

  // 2. Gentle Comeback (~70% Volume)
  const comebackIdx = currentWeek.days[todayIdx].status !== 'completed' ? todayIdx : Math.min(6, todayIdx + 1);
  if (currentWeek.days[comebackIdx].status !== 'completed') {
    options.push({
      id: 'gentle_comeback',
      title: `Gentle Comeback on ${DAY_NAMES_FULL[comebackIdx]} (~70% Volume)`,
      badge: 'Ease Back In',
      recommended: rebalanceSlots.length === 0,
      description: `Perfect after illness, travel, or a busy stretch—clears the backlog and schedules one lighter ~70% volume comeback session on ${DAY_NAMES_FULL[comebackIdx]}.`,
      meta: { targetIdx: comebackIdx, sourceDates: missedDates }
    });
  }

  // 3. Skip & Continue Next Planned Day
  options.push({
    id: 'skip_gracefully',
    title: 'Clear Backlog & Resume Next Session',
    badge: 'Zero Guilt',
    recommended: options.length === 0,
    description: 'Wipes the missed days cleanly with zero penalty and picks up at your next regular session.',
    meta: { sourceDates: missedDates }
  });

  return {
    mode: isLongBreak ? 'clean_restart' : 'multi_missed',
    isLongBreak,
    missedCount: missedDays.length,
    missedDays: missedDays.map((d) => ({ dayIndex: d.dayIndex, date: d.date, title: d.session.title })),
    headline: isLongBreak ? 'Welcome back! Ready for a Clean Restart?' : 'Busy stretch? Let’s adapt smoothly.',
    subtext: `You missed ${missedDays.length} workouts—no backlog, no guilt. Pick the comeback that fits your energy:`,
    options
  };
}

/**
 * Deterministically applies an adaptive rescheduling option to state.
 */
export function applyAdaptiveOption(state, optionId, todayStr = toDateString(), { forDateStr = null } = {}) {
  const analysis = analyzeAdaptiveOptions(state, todayStr, { forDateStr });
  if (!analysis) {
    return { ok: false, message: 'No workout to reschedule.' };
  }
  const chosen = analysis.options.find((opt) => opt.id === optionId);
  if (!chosen) {
    return { ok: false, message: `Reschedule option "${optionId}" is unavailable.` };
  }

  const currentMonday = getMondayOfWeek(todayStr);
  const currentWeek = state.weeks[currentMonday];
  const todayIdx = getDayIndex(todayStr);
  let summaryMsg = '';

  if (optionId === 'shift_to_rest') {
    const { sourceDate, targetDate } = chosen.meta;
    const sourceDay = getDayObjByDate(state, sourceDate);
    const targetDay = getDayObjByDate(state, targetDate);
    const movedSession = cloneSession(sourceDay.session);
    movedSession.rescheduledFrom = sourceDate;
    movedSession.adaptedNote = `Moved smoothly from ${DAY_NAMES_FULL[sourceDay.dayIndex]}`;

    targetDay.status = 'planned';
    targetDay.session = movedSession;

    sourceDay.status = sourceDate === todayStr ? 'rest' : 'rescheduled';
    sourceDay.session = sourceDate === todayStr
      ? null
      : { ...cloneSession(sourceDay.session), adaptedNote: `Rescheduled to ${DAY_NAMES_FULL[targetDay.dayIndex]}` };

    summaryMsg = `Moved ${movedSession.title} to ${DAY_NAMES_FULL[targetDay.dayIndex]}.`;
  } else if (optionId === 'cascade_week') {
    const { sourceDate, shiftStartDate, placements } = chosen.meta;
    const sessionByOrig = new Map();
    for (const p of placements) {
      const origDay = getDayObjByDate(state, p.origDate);
      sessionByOrig.set(p.origDate, cloneSession(origDay.session));
    }

    // Clear all slots between shiftStartDate and Sunday of shiftStartDate's week (except completed)
    const startMonday = getMondayOfWeek(shiftStartDate);
    const startWeek = state.weeks[startMonday];
    for (const d of startWeek.days) {
      if (d.date >= shiftStartDate && d.status !== 'completed') {
        d.status = 'rest';
        d.session = null;
      }
    }

    // Update original source day
    const srcDay = getDayObjByDate(state, sourceDate);
    if (sourceDate === todayStr) {
      srcDay.status = 'rest';
      srcDay.session = null;
    } else {
      srcDay.status = 'rescheduled';
      srcDay.session = { ...sessionByOrig.get(sourceDate), adaptedNote: 'Shifted forward via Cascade Shift' };
    }

    // Place cascaded workouts cleanly across week boundaries
    for (const p of placements) {
      ensureWeeksExist(state, p.targetDate, 1);
      const targetDay = getDayObjByDate(state, p.targetDate);
      const sess = sessionByOrig.get(p.origDate);
      sess.rescheduledFrom = p.origDate;
      sess.adaptedNote = p.origDate === sourceDate
        ? `Cascade-shifted from ${DAY_NAMES[getDayIndex(p.origDate)]}`
        : `Shifted proportionally to preserve rest days`;
      targetDay.status = 'planned';
      targetDay.session = sess;
    }

    summaryMsg = 'Shifted plan forward while keeping all recovery spacing intact.';
  } else if (optionId === 'quick_session') {
    const { sourceDate, targetDate } = chosen.meta;
    const srcDay = getDayObjByDate(state, sourceDate);
    const destDate = targetDate || sourceDate;
    const destDay = getDayObjByDate(state, destDate);

    const quickSess = generateQuickSession(srcDay.session, state.settings);
    if (destDate !== sourceDate) {
      srcDay.status = 'rescheduled';
      srcDay.session = { ...cloneSession(srcDay.session), adaptedNote: `Converted to Quick Session on ${DAY_NAMES[destDay.dayIndex]}` };
      quickSess.rescheduledFrom = sourceDate;
    }

    destDay.status = 'planned';
    destDay.session = quickSess;
    summaryMsg = `Quick Session (~${quickSess.estimatedMinutes} min) ready on ${DAY_NAMES_FULL[destDay.dayIndex]}!`;
  } else if (optionId === 'rebalance_week') {
    const { slots, sourceDates } = chosen.meta;
    for (const dStr of sourceDates) {
      const d = getDayObjByDate(state, dStr);
      if (d) {
        d.status = 'rescheduled';
        if (d.session) d.session.adaptedNote = 'Cleared for Clean Restart';
      }
    }

    for (let i = todayIdx; i < 7; i++) {
      if (currentWeek.days[i].status !== 'completed') {
        currentWeek.days[i].status = 'rest';
        currentWeek.days[i].session = null;
      }
    }

    const templates = ['full_body_a', 'full_body_b'];
    slots.forEach((slotIdx, idx) => {
      currentWeek.days[slotIdx].status = 'planned';
      currentWeek.days[slotIdx].session = buildWorkoutSession(templates[idx % templates.length], state.settings, {
        exerciseProgress: state.exerciseProgress,
        adaptedNote: 'Clean Restart — balanced & recovery-safe'
      });
    });

    summaryMsg = `Clean Restart ready on ${slots.map((s) => DAY_NAMES_FULL[s]).join(' & ')}!`;
  } else if (optionId === 'gentle_comeback') {
    const { targetIdx, sourceDates } = chosen.meta;
    for (const dStr of sourceDates) {
      const d = getDayObjByDate(state, dStr);
      if (d) {
        d.status = 'rescheduled';
        if (d.session) d.session.adaptedNote = 'Replaced with Gentle Comeback';
      }
    }

    for (let i = todayIdx; i < 7; i++) {
      if (currentWeek.days[i].status !== 'completed') {
        currentWeek.days[i].status = 'rest';
        currentWeek.days[i].session = null;
      }
    }

    currentWeek.days[targetIdx].status = 'planned';
    currentWeek.days[targetIdx].session = buildWorkoutSession('full_body_a', state.settings, {
      volumeScale: 0.7,
      exerciseProgress: state.exerciseProgress,
      customTitle: 'Gentle Comeback Full Body',
      adaptedNote: '~70% volume comeback session to ease back in safely'
    });

    summaryMsg = `Gentle Comeback (~70% volume) scheduled for ${DAY_NAMES_FULL[targetIdx]}.`;
  } else if (optionId === 'skip_gracefully') {
    const { sourceDates } = chosen.meta;
    let rebalancedNext = false;
    for (const dStr of sourceDates) {
      const d = getDayObjByDate(state, dStr);
      if (!d) continue;
      const skippedSess = cloneSession(d.session);
      d.status = 'rescheduled';
      if (d.session) {
        d.session.adaptedNote = 'Skipped cleanly — zero guilt';
      }
      if (sourceDates.length === 1 && skippedSess) {
        rebalancedNext = prioritizeFocusInNextWeek(state, skippedSess, dStr);
      }
    }
    summaryMsg = rebalancedNext
      ? 'Skipped cleanly and prioritized those muscles early next week!'
      : 'Skipped cleanly — onward to your next session!';
  }

  state.rescheduleLog.unshift({
    id: `rs-${Date.now()}`,
    at: new Date().toISOString(),
    todayStr,
    optionId,
    summary: summaryMsg
  });
  if (state.rescheduleLog.length > 50) {
    state.rescheduleLog.length = 50;
  }

  return { ok: true, message: summaryMsg };
}

// ===================== MANUAL PLAN EDITS =====================

export function swapWeekDays(week, idxA, idxB) {
  if (!week || idxA === idxB || idxA < 0 || idxB < 0 || idxA > 6 || idxB > 6) {
    return { ok: false, error: 'Invalid day selection.' };
  }
  const dayA = week.days[idxA];
  const dayB = week.days[idxB];

  if (dayA.status === 'completed' || dayB.status === 'completed') {
    return { ok: false, error: 'Completed workouts cannot be swapped.' };
  }

  const tempStatus = dayA.status;
  const tempSession = dayA.session;

  dayA.status = dayB.status;
  dayA.session = dayB.session;
  dayB.status = tempStatus;
  dayB.session = tempSession;

  const recovery = validateWeekRecovery(week);
  return { ok: true, recovery };
}

export function replaceSessionExercise(week, dayIdx, itemIdx, newExerciseId) {
  const day = week?.days?.[dayIdx];
  const newEx = getExerciseById(newExerciseId);
  if (!day?.session?.exercises?.[itemIdx] || !newEx) return false;

  const current = day.session.exercises[itemIdx];
  day.session.exercises[itemIdx] = {
    exerciseId: newEx.id,
    sets: current.sets,
    reps: newEx.type === 'reps' ? (current.reps || newEx.defaultReps) : null,
    duration: newEx.type === 'timer' ? (current.duration || newEx.defaultDuration) : null,
    restSeconds: newEx.restSeconds
  };
  return true;
}

export function updateSessionExercise(week, dayIdx, itemIdx, patch) {
  const item = week?.days?.[dayIdx]?.session?.exercises?.[itemIdx];
  if (!item) return false;
  if (patch.sets !== undefined) item.sets = Math.max(1, Math.min(8, Number(patch.sets) || 1));
  if (patch.reps !== undefined && item.reps !== null) item.reps = Math.max(1, Math.min(100, Number(patch.reps) || 1));
  if (patch.duration !== undefined && item.duration !== null) item.duration = Math.max(10, Math.min(300, Number(patch.duration) || 15));
  if (patch.restSeconds !== undefined) item.restSeconds = Math.max(15, Math.min(300, Number(patch.restSeconds) || 60));
  return true;
}

export function setDayMode(week, dayIdx, mode, settings, exerciseProgress = null) {
  const day = week?.days?.[dayIdx];
  if (!day || day.status === 'completed') return false;

  if (mode === 'rest') {
    day.status = 'rest';
    day.session = null;
  } else if (mode === 'active_recovery') {
    day.status = 'active_recovery';
    day.session = buildWorkoutSession('active_recovery', settings);
  } else {
    day.status = 'planned';
    day.session = buildWorkoutSession(mode, settings, { exerciseProgress });
  }
  return true;
}

// ===================== COMPLETION, FEEDBACK AUTO-PROGRESSION & STATS =====================

/**
 * Applies gentle automatic progression or relief based on post-workout feedback:
 * - 'too_easy'   -> +1–2 reps or +5s hold on upcoming matching exercises
 * - 'just_right' -> keeps steady target
 * - 'too_hard'   -> -1–2 reps or -5s hold relief on upcoming matching exercises
 */
export function applyFeedbackProgression(state, dateStr, performedExercises = [], feedback = 'just_right') {
  if (!state.exerciseProgress || typeof state.exerciseProgress !== 'object') {
    state.exerciseProgress = {};
  }

  const adjustedIds = new Set();
  for (const perf of performedExercises) {
    const ex = getExerciseById(perf.exerciseId);
    if (!ex || ex.category === 'warmup' || ex.category === 'cooldown') continue;

    const prev = state.exerciseProgress[ex.id] || {
      sessions: 0,
      bestReps: 0,
      bestDuration: 0,
      lastReps: null,
      lastDuration: null,
      deltaReps: 0,
      deltaDuration: 0,
      lastFeedback: 'just_right'
    };

    prev.sessions += 1;
    prev.lastFeedback = feedback;

    if (ex.type === 'timer') {
      const doneSec = perf.avgDuration || perf.duration || ex.defaultDuration;
      prev.lastDuration = doneSec;
      prev.bestDuration = Math.max(prev.bestDuration || 0, doneSec);
      if (feedback === 'too_easy') {
        prev.deltaDuration = Math.min(60, (prev.deltaDuration || 0) + 5);
        adjustedIds.add(ex.id);
      } else if (feedback === 'too_hard') {
        prev.deltaDuration = Math.max(-15, (prev.deltaDuration || 0) - 5);
        adjustedIds.add(ex.id);
      }
    } else {
      const doneReps = perf.avgReps || perf.reps || ex.defaultReps;
      prev.lastReps = doneReps;
      prev.bestReps = Math.max(prev.bestReps || 0, doneReps);
      const step = ex.defaultReps >= 12 ? 2 : 1;
      if (feedback === 'too_easy') {
        prev.deltaReps = Math.min(15, (prev.deltaReps || 0) + step);
        adjustedIds.add(ex.id);
      } else if (feedback === 'too_hard') {
        prev.deltaReps = Math.max(-5, (prev.deltaReps || 0) - step);
        adjustedIds.add(ex.id);
      }
    }

    state.exerciseProgress[ex.id] = prev;
  }

  // Propagate adjustment into upcoming planned sessions after dateStr
  let updatedUpcomingCount = 0;
  if (adjustedIds.size > 0) {
    for (const week of Object.values(state.weeks)) {
      if (!week?.days) continue;
      for (const day of week.days) {
        if (day.date <= dateStr || day.status !== 'planned' || !day.session?.exercises) continue;
        let touched = false;
        for (const item of day.session.exercises) {
          if (!adjustedIds.has(item.exerciseId)) continue;
          const ex = getExerciseById(item.exerciseId);
          if (!ex) continue;
          if (ex.type === 'timer' && item.duration !== null) {
            const delta = feedback === 'too_easy' ? 5 : -5;
            item.duration = Math.max(15, item.duration + delta);
            touched = true;
          } else if (item.reps !== null) {
            const step = ex.defaultReps >= 12 ? 2 : 1;
            const delta = feedback === 'too_easy' ? step : -step;
            item.reps = Math.max(4, item.reps + delta);
            touched = true;
          }
        }
        if (touched) updatedUpcomingCount++;
      }
    }
  }

  let progressionMessage = 'Workout saved! Targets kept steady for your next session.';
  if (feedback === 'too_easy') {
    progressionMessage = 'Felt too easy? Automatically bumped next matching workouts by +1–2 reps / +5s!';
  } else if (feedback === 'too_hard') {
    progressionMessage = 'Good listening to your body—automatically eased next matching workouts by -1–2 reps / -5s.';
  }

  return { adjustedCount: adjustedIds.size, updatedUpcomingCount, progressionMessage };
}

export function recordCompletedWorkout(state, dateStr, summary) {
  const weekKey = getMondayOfWeek(dateStr);
  const week = state.weeks[weekKey];
  const dayIdx = getDayIndex(dateStr);
  const day = week?.days?.[dayIdx];

  const feedback = summary.feedback || 'just_right'; // 'too_easy' | 'just_right' | 'too_hard'
  const performedExercises = Array.isArray(summary.performedExercises)
    ? summary.performedExercises
    : (day?.session?.exercises || []);

  const progression = applyFeedbackProgression(state, dateStr, performedExercises, feedback);

  const completedAt = new Date().toISOString();
  const entry = {
    id: `log-${Date.now()}`,
    date: dateStr,
    completedAt,
    title: summary.title || day?.session?.title || 'Calisthenics Session',
    focus: summary.focus || day?.session?.focus || 'full_body',
    muscleGroups: summary.muscleGroups || day?.session?.muscleGroups || [],
    durationSec: summary.durationSec || 0,
    totalSets: summary.totalSets || 0,
    totalReps: summary.totalReps || 0,
    totalHoldSec: summary.totalHoldSec || 0,
    feedback,
    progressionMessage: progression.progressionMessage,
    notes: summary.notes || ''
  };

  if (day) {
    day.status = 'completed';
    day.completedAt = completedAt;
    day.completionSummary = entry;
  }

  state.history.unshift(entry);
  return { entry, progression };
}

export function computeStats(state, todayStr = toDateString()) {
  const history = state.history || [];
  const totalWorkouts = history.length;
  const totalMinutes = Math.round(history.reduce((sum, h) => sum + (h.durationSec || 0), 0) / 60);
  const totalSets = history.reduce((sum, h) => sum + (h.totalSets || 0), 0);
  const totalReps = history.reduce((sum, h) => sum + (h.totalReps || 0), 0);

  const currentMonday = getMondayOfWeek(todayStr);
  const currentWeek = state.weeks[currentMonday];
  let weekPlannedOrDone = 0;
  let weekCompleted = 0;
  if (currentWeek) {
    for (const d of currentWeek.days) {
      if (d.status === 'completed' && d.session?.focus !== 'active_recovery') {
        weekCompleted++;
        weekPlannedOrDone++;
      } else if (d.status === 'planned' || d.status === 'missed') {
        weekPlannedOrDone++;
      }
    }
  }
  const weekTarget = Math.max(weekPlannedOrDone, state.settings?.daysPerWeek || 3);
  const weekConsistencyPct = Math.min(100, Math.round((weekCompleted / Math.max(1, weekTarget)) * 100));

  // Last 4 weeks overall consistency % (non-punitive, no toxic streak loss!)
  let recentDone = 0;
  let recentTarget = 0;
  for (let w = 0; w < 4; w++) {
    const mon = addDays(currentMonday, -w * 7);
    const wk = state.weeks[mon];
    if (!wk) continue;
    for (const d of wk.days) {
      if (d.status === 'completed' && d.session?.focus !== 'active_recovery') {
        recentDone++;
        recentTarget++;
      } else if (d.status === 'planned' || d.status === 'missed') {
        recentTarget++;
      }
    }
  }
  const monthlyConsistencyPct = recentTarget > 0 ? Math.round((recentDone / recentTarget) * 100) : 0;

  const categoryCounts = { push: 0, pull: 0, legs: 0, core: 0 };
  for (const h of history) {
    for (const g of h.muscleGroups || []) {
      if (g in categoryCounts) categoryCounts[g]++;
    }
  }

  const runningHistory = state.runningHistory || [];
  const completedByDate = new Set([
    ...history.map((h) => h.date),
    ...runningHistory.map((r) => r.date)
  ]);
  const last28Days = [];
  for (let i = 27; i >= 0; i--) {
    const dStr = addDays(todayStr, -i);
    last28Days.push({
      date: dStr,
      dayLabel: DAY_NAMES[getDayIndex(dStr)],
      done: completedByDate.has(dStr),
      isToday: dStr === todayStr
    });
  }

  // Per-exercise progress summary
  const exerciseProgressList = Object.entries(state.exerciseProgress || {})
    .map(([exId, data]) => {
      const ex = getExerciseById(exId);
      if (!ex) return null;
      return {
        id: exId,
        name: ex.name,
        type: ex.type,
        category: ex.category,
        sessions: data.sessions || 0,
        bestValue: ex.type === 'timer' ? (data.bestDuration || 0) : (data.bestReps || 0),
        lastValue: ex.type === 'timer' ? (data.lastDuration || 0) : (data.lastReps || 0),
        delta: ex.type === 'timer' ? (data.deltaDuration || 0) : (data.deltaReps || 0),
        lastFeedback: data.lastFeedback || 'just_right'
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.sessions - a.sessions);

  const totalRuns = runningHistory.length;
  const totalRunMinutes = Math.round(runningHistory.reduce((sum, r) => sum + (r.durationSec || 0), 0) / 60);
  const totalRunKm = Math.round(runningHistory.reduce((sum, r) => sum + (Number(r.estimatedKm) || 0), 0) * 10) / 10;

  let weekRunsDone = 0;
  let weekRunsTarget = state.settings?.running?.enabled ? (state.settings.running.daysPerWeek || 2) : 0;
  if (currentWeek) {
    for (const d of currentWeek.days) {
      if (d.run?.status === 'completed') weekRunsDone++;
    }
  }

  return {
    totalWorkouts,
    totalMinutes,
    totalSets,
    totalReps,
    weekCompleted,
    weekTarget,
    weekConsistencyPct,
    monthlyConsistencyPct,
    categoryCounts,
    last28Days,
    exerciseProgressList,
    totalRuns,
    totalRunMinutes,
    totalRunKm,
    weekRunsDone,
    weekRunsTarget,
    currentRunStage: state.settings?.running?.currentStage || 1
  };
}
