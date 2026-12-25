import test from 'node:test';
import assert from 'node:assert/strict';

import {
  EXERCISES,
  getAlternatives,
  getProgressionChain
} from '../js/exercises.js';
import {
  createDefaultState,
  exportStateToJSON,
  parseImportedJSON
} from '../js/storage.js';
import {
  resolveSplit,
  generateWeekPlan,
  generateQuickSession,
  ensureWeeksExist,
  validateWeekRecovery,
  syncMissedWorkouts,
  analyzeAdaptiveOptions,
  applyAdaptiveOption,
  swapWeekDays,
  recordCompletedWorkout,
  syncRunningSchedule,
  completeScheduledRun,
  computeStats
} from '../js/scheduler.js';
import { buildRunPrescription } from '../js/running.js';

test('1. Exercise database enforces strict zero-equipment rule', () => {
  const forbidden = /\b(pull-?up bar|chair|table|towel|band|dumbbell|kettlebell|bench|ring|barbell)\b/i;
  for (const ex of EXERCISES) {
    assert.ok(['Floor', 'Wall'].includes(ex.surface), `Unexpected surface on ${ex.id}: ${ex.surface}`);
    const fullText = `${ex.name} ${ex.formCues.join(' ')}`;
    assert.equal(forbidden.test(fullText), false, `Equipment mention found in ${ex.id}: ${fullText}`);
  }
  assert.ok(EXERCISES.length >= 35, 'Should have a rich exercise database');
});

test('2. Progression chains and same-muscle alternatives resolve cleanly', () => {
  const chain = getProgressionChain('standard-pushup');
  assert.ok(chain.length >= 4);
  assert.equal(chain[0].id, 'wall-pushup');
  const alts = getAlternatives('prone-superman-pulls');
  assert.ok(alts.length >= 3);
  assert.ok(alts.every((a) => a.category === 'pull' && a.id !== 'prone-superman-pulls'));
});

test('3. Auto split selection and recovery rules hold across all frequencies', () => {
  assert.equal(resolveSplit(2, 'auto'), 'full_body');
  assert.equal(resolveSplit(3, 'auto'), 'full_body');
  assert.equal(resolveSplit(4, 'auto'), 'upper_lower');
  assert.equal(resolveSplit(5, 'auto'), 'ppl');
  assert.equal(resolveSplit(6, 'auto'), 'ppl');

  const configs = [
    { level: 'beginner', preferredDays: [0, 2, 4], durationMin: 30, split: 'auto' },
    { level: 'intermediate', preferredDays: [0, 1, 3, 4], durationMin: 30, split: 'auto' },
    { level: 'advanced', preferredDays: [0, 1, 2, 4, 5], durationMin: 45, split: 'auto' },
    { level: 'beginner', preferredDays: [0, 1, 4], durationMin: 20, split: 'full_body' }
  ];

  for (const cfg of configs) {
    const week = generateWeekPlan('2026-12-21', cfg, 1);
    const check = validateWeekRecovery(week);
    assert.equal(check.healthy, true, `Recovery conflict in config ${JSON.stringify(cfg)}`);
  }
});

test('4. Missed workout -> Swap with rest day respects same-week AND cross-week muscle conflicts', () => {
  // Case A: Mon & Thu Full Body -> missed Monday safely moves to Saturday (skips Wed & Fri which touch Thu)
  const stateA = createDefaultState();
  stateA.settings.preferredDays = [0, 3]; // Mon (21), Thu (24)
  ensureWeeksExist(stateA, '2026-12-21', 2);
  assert.equal(syncMissedWorkouts(stateA, '2026-12-22'), 1);

  const analysisA = analyzeAdaptiveOptions(stateA, '2026-12-22');
  const shiftA = analysisA.options.find((o) => o.id === 'shift_to_rest');
  assert.ok(shiftA, 'Should offer conflict-free rest day swap');
  assert.equal(shiftA.meta.targetDate, '2026-12-26', 'Saturday is conflict-free (Fri & Sun are rest)');

  const resA = applyAdaptiveOption(stateA, 'shift_to_rest', '2026-12-22');
  assert.equal(resA.ok, true);
  assert.equal(stateA.weeks['2026-12-21'].days[0].status, 'rescheduled');
  assert.equal(stateA.weeks['2026-12-21'].days[5].status, 'planned');
  assert.equal(validateWeekRecovery(stateA.weeks['2026-12-21']).healthy, true);

  // Case B: Mon/Wed/Fri Full Body -> Sunday conflicts with NEXT Monday Full Body, so Cascade Shift is recommended instead
  const stateB = createDefaultState();
  stateB.settings.preferredDays = [0, 2, 4]; // Mon, Wed, Fri
  ensureWeeksExist(stateB, '2026-12-21', 2);
  assert.equal(syncMissedWorkouts(stateB, '2026-12-22'), 1);

  const analysisB = analyzeAdaptiveOptions(stateB, '2026-12-22');
  assert.equal(analysisB.options.find((o) => o.id === 'shift_to_rest'), undefined, 'Sunday must be blocked due to next-Monday Full Body conflict');
  const recB = analysisB.options.find((o) => o.recommended);
  assert.equal(recB.id, 'cascade_week', 'Cascade Shift should automatically be recommended when no conflict-free rest slot exists');
});

test('5. Missed workout -> Cascade Shift preserves rest days proportionally', () => {
  const state = createDefaultState();
  state.settings.preferredDays = [0, 2, 4]; // Mon, Wed, Fri (1 rest day between each)
  ensureWeeksExist(state, '2026-12-21', 2);

  // Today is Tue 2026-12-22; Monday was missed -> Cascade shifts Mon->Tue, Wed->Thu, Fri->Sat!
  syncMissedWorkouts(state, '2026-12-22');
  const analysis = analyzeAdaptiveOptions(state, '2026-12-22');
  const cascadeOpt = analysis.options.find((o) => o.id === 'cascade_week');
  assert.ok(cascadeOpt, 'Should offer Cascade Shift');
  assert.deepEqual(
    cascadeOpt.meta.placements.map((p) => p.targetDate),
    ['2026-12-22', '2026-12-24', '2026-12-26'],
    'Cascade Shift should move Mon/Wed/Fri proportionally to Tue/Thu/Sat preserving 1 rest day between sessions'
  );

  const res = applyAdaptiveOption(state, 'cascade_week', '2026-12-22');
  assert.equal(res.ok, true);
  const week = state.weeks['2026-12-21'];
  assert.equal(week.days[1].status, 'planned'); // Tue
  assert.equal(week.days[2].status, 'rest');    // Wed rest preserved
  assert.equal(week.days[3].status, 'planned'); // Thu
  assert.equal(week.days[4].status, 'rest');    // Fri rest preserved
  assert.equal(week.days[5].status, 'planned'); // Sat
  assert.equal(validateWeekRecovery(week).healthy, true);
});

test('6. Multiple missed days in a row (3+ days) -> Clean Restart without backlog', () => {
  const state = createDefaultState();
  state.settings.preferredDays = [0, 2, 4]; // Mon, Wed, Fri
  ensureWeeksExist(state, '2026-12-21', 2);

  // Today is Sat 2026-12-26; Mon, Wed, and Fri (3 sessions!) were missed
  assert.equal(syncMissedWorkouts(state, '2026-12-26'), 3);
  const analysis = analyzeAdaptiveOptions(state, '2026-12-26');
  assert.equal(analysis.mode, 'clean_restart');
  assert.equal(analysis.isLongBreak, true);
  assert.equal(analysis.missedCount, 3);
  assert.ok(analysis.options.some((o) => o.id === 'rebalance_week'));
  assert.ok(analysis.options.some((o) => o.id === 'gentle_comeback'));

  // Apply Gentle Comeback (~70% volume) -> wipes backlog cleanly
  const res = applyAdaptiveOption(state, 'gentle_comeback', '2026-12-26');
  assert.equal(res.ok, true);
  assert.equal(analyzeAdaptiveOptions(state, '2026-12-26'), null, 'No missed backlog should remain');
  const comebackDay = state.weeks['2026-12-21'].days[5]; // Sat
  assert.equal(comebackDay.status, 'planned');
  assert.match(comebackDay.session.title, /Gentle Comeback/i);
  assert.equal(validateWeekRecovery(state.weeks['2026-12-21']).healthy, true);
});

test('7. Quick Session (10-12 min Minimum Viable Workout) generation & Today reschedule dialog', () => {
  const state = createDefaultState();
  state.settings.preferredDays = [0, 2, 4];
  state.settings.durationMin = 45;
  ensureWeeksExist(state, '2026-12-21', 2);

  const mondaySession = state.weeks['2026-12-21'].days[0].session;
  const quick = generateQuickSession(mondaySession, state.settings);
  assert.equal(quick.isQuickSession, true);
  assert.ok(quick.estimatedMinutes >= 10 && quick.estimatedMinutes <= 12);
  assert.ok(quick.exercises.length >= 3 && quick.exercises.length <= 4);
  assert.ok(quick.exercises.every((e) => e.sets === 2), 'Quick session uses 2 sets per key exercise');

  // Test "Can't train today / Reschedule" dialog for today (Mon 2026-12-21)
  const todayOpts = analyzeAdaptiveOptions(state, '2026-12-21', { forDateStr: '2026-12-21' });
  assert.equal(todayOpts.mode, 'today_reschedule');
  assert.ok(todayOpts.options.some((o) => o.id === 'quick_session'));
  assert.ok(todayOpts.options.some((o) => o.id === 'cascade_week'));
  assert.ok(todayOpts.options.some((o) => o.id === 'skip_gracefully'));

  const applied = applyAdaptiveOption(state, 'quick_session', '2026-12-21', { forDateStr: '2026-12-21' });
  assert.equal(applied.ok, true);
  assert.equal(state.weeks['2026-12-21'].days[0].session.isQuickSession, true);
});

test('8. Skip Cleanly rebalances next week to prioritize skipped muscle focus', () => {
  const state = createDefaultState();
  state.settings.preferredDays = [0, 1, 2, 4, 5]; // 5-day PPL (Mon Push, Tue Pull, Wed Legs...)
  ensureWeeksExist(state, '2026-12-21', 2);

  // Skip Wednesday (Legs) via Today Reschedule
  const res = applyAdaptiveOption(state, 'skip_gracefully', '2026-12-23', { forDateStr: '2026-12-23' });
  assert.equal(res.ok, true);
  const nextWeekFirstPlanned = state.weeks['2026-12-28'].days.find((d) => d.status === 'planned');
  assert.equal(nextWeekFirstPlanned.session.templateKey, 'legs', 'Next week should open with Legs after skipping Legs');
});

test('9. Post-workout feedback (Too Easy / Too Hard) auto-adjusts next matching workouts', () => {
  const state = createDefaultState();
  state.settings.preferredDays = [0, 2, 4];
  ensureWeeksExist(state, '2026-12-21', 2);

  const monSession = state.weeks['2026-12-21'].days[0].session;
  const firstEx = monSession.exercises[0];
  const nextWeekSameDay = state.weeks['2026-12-28'].days[0].session;
  const nextMatch = nextWeekSameDay.exercises.find((e) => e.exerciseId === firstEx.exerciseId);
  const beforeTarget = nextMatch.reps ?? nextMatch.duration;

  recordCompletedWorkout(state, '2026-12-21', {
    durationSec: 1500,
    totalSets: 12,
    totalReps: 120,
    feedback: 'too_easy',
    performedExercises: monSession.exercises.map((e) => ({
      exerciseId: e.exerciseId,
      avgReps: e.reps,
      avgDuration: e.duration
    }))
  });

  const afterTarget = nextMatch.reps ?? nextMatch.duration;
  assert.ok(afterTarget > beforeTarget, `Expected auto-progression after Too Easy (${beforeTarget} -> ${afterTarget})`);
  assert.ok(state.exerciseProgress[firstEx.exerciseId].sessions === 1);
});

test('10. Manual day swap, JSON backup round-trip, and guilt-free weekly consistency stats', () => {
  const state = createDefaultState();
  state.onboarded = true;
  state.settings.preferredDays = [0, 2, 4];
  state.weeks['2026-12-21'] = generateWeekPlan('2026-12-21', state.settings, 1);

  const swapRes = swapWeekDays(state.weeks['2026-12-21'], 0, 1);
  assert.equal(swapRes.ok, true);
  assert.equal(swapRes.recovery.healthy, false);

  recordCompletedWorkout(state, '2026-12-22', { durationSec: 1800, totalSets: 15, totalReps: 150, feedback: 'just_right' });
  const imported = parseImportedJSON(exportStateToJSON(state));
  assert.equal(imported.ok, true);

  const stats = computeStats(imported.state, '2026-12-22');
  assert.equal(stats.totalWorkouts, 1);
  assert.equal(stats.weekCompleted, 1);
  assert.ok(stats.exerciseProgressList.length > 0);
});

test('11. Auto-progressive jogging planner gradually increases volume with cutback weeks and safe auto-advance', () => {
  const s1 = buildRunPrescription('starter', 1, 'base');
  const s2 = buildRunPrescription('starter', 2, 'base');
  const s3 = buildRunPrescription('starter', 3, 'base');
  const s4 = buildRunPrescription('starter', 4, 'base');
  const s10 = buildRunPrescription('starter', 10, 'base');

  assert.ok(s2.jogMinutes > s1.jogMinutes);
  assert.ok(s3.jogMinutes > s2.jogMinutes);
  assert.equal(s4.isCutback, true);
  assert.ok(s4.jogMinutes < s3.jogMinutes);
  assert.equal(s10.mode, 'continuous');

  const state = createDefaultState();
  state.settings.preferredDays = [0, 2, 4];
  state.settings.running.enabled = true;
  state.settings.running.level = 'starter';
  state.settings.running.daysPerWeek = 2;
  state.settings.running.currentStage = 1;

  syncRunningSchedule(state, '2026-12-21');
  const week1 = state.weeks['2026-12-21'];
  const week2 = state.weeks['2026-12-28'];
  const runDays = week1.days.filter((d) => d.run).map((d) => d.dayIndex);
  assert.equal(runDays.length, 2);
  assert.ok(runDays.every((idx) => ![0, 2, 4].includes(idx)));
  assert.equal(week2.days.find((d) => d.run).run.prescription.stage, 2);

  completeScheduledRun(state, week1.days[runDays[0]].date, { rpe: 3 }, '2026-12-22');
  const second = completeScheduledRun(state, week1.days[runDays[1]].date, { rpe: 3 }, '2026-12-25');
  assert.equal(second.progressed, true);
  assert.equal(state.settings.running.currentStage, 2);

  const hard = completeScheduledRun(state, week2.days.find((d) => d.run).date, { rpe: 5 }, '2026-12-29');
  assert.equal(hard.progressed, false);
  assert.equal(state.settings.running.currentStage, 2);
});
