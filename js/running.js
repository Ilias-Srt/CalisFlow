/**
 * Automatic Progressive Jogging Planner
 * Slowly scales volume/duration automatically with built-in cutback recovery weeks,
 * RPE-aware joint protection, and conflict-free placement around leg workouts.
 */

export const RUNNING_LEVELS = {
  starter: {
    id: 'starter',
    label: 'Starter (Walk / Jog)',
    summary: 'Starts with gentle 1 min jog / 2 min walk intervals and builds automatically to 30+ min continuous jogging.'
  },
  easy: {
    id: 'easy',
    label: 'Easy Runner (20 min+)',
    summary: 'Starts at 20 min easy conversational jogging and increases ~8–10% smoothly with auto recovery weeks.'
  },
  steady: {
    id: 'steady',
    label: 'Steady Runner (30 min+)',
    summary: 'Starts at 30 min steady running and gradually builds endurance, light strides, and a gentle long run.'
  }
};

// Starter walk/jog progression table (stages 1..10, then continuous auto-scaling)
const STARTER_STAGES = [
  { stage: 1, title: 'Walk / Jog Intervals', intervals: 6, jogSec: 60, walkSec: 120, isCutback: false, cue: 'Keep jogging super easy—you should be able to speak full sentences.' },
  { stage: 2, title: 'Walk / Jog Intervals', intervals: 6, jogSec: 90, walkSec: 120, isCutback: false, cue: 'Relax shoulders and land softly underneath your hips.' },
  { stage: 3, title: 'Walk / Jog Intervals', intervals: 6, jogSec: 120, walkSec: 90, isCutback: false, cue: 'Steady breathing rhythm; enjoy the shorter walk breaks.' },
  { stage: 4, title: 'Recovery Cutback Jog', intervals: 5, jogSec: 90, walkSec: 90, isCutback: true, cue: 'Built-in lighter week so tendons and joints adapt stronger.' },
  { stage: 5, title: 'Walk / Jog Builder', intervals: 5, jogSec: 180, walkSec: 90, isCutback: false, cue: '3-minute jog blocks—stay comfortable and unhurried.' },
  { stage: 6, title: 'Walk / Jog Builder', intervals: 4, jogSec: 270, walkSec: 90, isCutback: false, cue: 'Focus on smooth posture through each 4.5-minute jog.' },
  { stage: 7, title: 'Extended Jog Blocks', intervals: 3, jogSec: 420, walkSec: 90, isCutback: false, cue: '7-minute steady jogs—keep pace gentle from minute one.' },
  { stage: 8, title: 'Recovery Cutback Jog', intervals: 3, jogSec: 300, walkSec: 90, isCutback: true, cue: 'Planned easy recovery stage before your continuous milestone.' },
  { stage: 9, title: 'Pre-Continuous Builder', intervals: 2, jogSec: 720, walkSec: 90, isCutback: false, cue: 'Two calm 12-minute jogs with a brief reset walk between.' },
  { stage: 10, title: 'Continuous Easy Jog Milestone', intervals: 1, jogSec: 1500, walkSec: 0, isCutback: false, cue: 'Your first continuous 25-minute jog! Keep it relaxed and proud.' }
];

function roundToHalfMin(minutes) {
  return Math.max(10, Math.round(minutes * 2) / 2);
}

/**
 * Generates the exact prescription for a given running level, stage (>= 1),
 * and run role within the week ('base' | 'long' | 'recovery').
 */
export function buildRunPrescription(level = 'starter', stage = 1, role = 'base') {
  const safeStage = Math.max(1, Math.floor(stage));
  const warmupSec = 300; // 5 min brisk walk
  const cooldownSec = 300; // 5 min easy walk

  // Starter track stages 1..10 (walk/jog intervals -> continuous)
  if (level === 'starter' && safeStage <= STARTER_STAGES.length) {
    const spec = STARTER_STAGES[safeStage - 1];
    // For multi-run weeks, gentle variation without exceeding safe load
    let intervals = spec.intervals;
    if (role === 'recovery' && intervals > 2) {
      intervals = Math.max(2, intervals - 1);
    }
    const jogMin = Math.round((intervals * spec.jogSec) / 60 * 10) / 10;
    const totalMainSec = intervals * spec.jogSec + (spec.walkSec > 0 ? Math.max(0, intervals - 1) * spec.walkSec : 0);
    const totalMinutes = Math.round((warmupSec + totalMainSec + cooldownSec) / 60);
    const estKm = Math.round((jogMin * 0.135) * 10) / 10; // ~7:25/km easy beginner jog

    const summary = spec.walkSec > 0
      ? `${intervals} × (${formatIntervalLabel(spec.jogSec)} jog / ${formatIntervalLabel(spec.walkSec)} walk)`
      : `${Math.round(spec.jogSec / 60)} min continuous easy jog`;

    return {
      id: `run-s${safeStage}-${role}-${Math.random().toString(36).slice(2, 6)}`,
      level,
      stage: safeStage,
      role,
      isCutback: spec.isCutback || role === 'recovery',
      title: role === 'recovery' && !spec.isCutback ? 'Easy Recovery Walk/Jog' : spec.title,
      mode: spec.walkSec > 0 ? 'intervals' : 'continuous',
      intervals,
      jogSec: spec.jogSec,
      walkSec: spec.walkSec,
      warmupSec,
      cooldownSec,
      jogMinutes: jogMin,
      totalMinutes,
      estimatedKm: estKm,
      summary,
      paceCue: spec.cue,
      segments: buildSegments(warmupSec, cooldownSec, intervals, spec.jogSec, spec.walkSec)
    };
  }

  // Continuous auto-progression (Starter Stage 11+, Easy Stage 1+, Steady Stage 1+)
  const effectiveStage = level === 'starter' ? safeStage - 10 : safeStage;
  const isCutbackWeek = effectiveStage % 4 === 0;
  // Count how many non-cutback progressive steps have occurred before this stage
  const progressionSteps = effectiveStage - Math.floor(effectiveStage / 4) - 1;

  const baseStartMin = level === 'steady' ? 30 : level === 'easy' ? 20 : 26;
  const stepIncrementMin = level === 'steady' ? 2.5 : 2;
  const capMin = level === 'steady' ? 65 : 50;

  let mainMin = Math.min(capMin, baseStartMin + Math.max(0, progressionSteps) * stepIncrementMin);

  if (isCutbackWeek) {
    mainMin = roundToHalfMin(mainMin * 0.8);
  } else if (role === 'long') {
    mainMin = Math.min(capMin + 10, roundToHalfMin(mainMin * 1.15));
  } else if (role === 'recovery') {
    mainMin = roundToHalfMin(mainMin * 0.82);
  } else {
    mainMin = roundToHalfMin(mainMin);
  }

  const jogSec = Math.round(mainMin * 60);
  const totalMinutes = Math.round((warmupSec + jogSec + cooldownSec) / 60);
  const kmPerMin = level === 'steady' ? 0.165 : 0.145; // ~6:00/km steady vs ~6:50/km easy
  const estKm = Math.round(mainMin * kmPerMin * 10) / 10;

  let title = 'Easy Conversational Jog';
  let paceCue = 'Conversational Zone-2 effort—breathe comfortably and keep cadence light.';
  if (isCutbackWeek) {
    title = 'Cutback Recovery Jog';
    paceCue = 'Scheduled 20% volume drop so your aerobic system absorbs recent gains.';
  } else if (role === 'long') {
    title = 'Gradual Endurance Run';
    paceCue = 'Start slower than you think; focus on relaxed rhythm over the final 10 minutes.';
  } else if (role === 'recovery') {
    title = 'Shakeout Easy Jog';
    paceCue = 'Very gentle effort to boost blood flow and keep your legs fresh.';
  } else if (level === 'steady' && effectiveStage % 2 === 0) {
    title = 'Steady Run + 4 Light Strides';
    paceCue = 'Run easy, then add 4 smooth 15-second pickups near the end with full walk recovery.';
  }

  return {
    id: `run-${level}-s${safeStage}-${role}-${Math.random().toString(36).slice(2, 6)}`,
    level,
    stage: safeStage,
    role,
    isCutback: isCutbackWeek || role === 'recovery',
    title,
    mode: 'continuous',
    intervals: 1,
    jogSec,
    walkSec: 0,
    warmupSec,
    cooldownSec,
    jogMinutes: mainMin,
    totalMinutes,
    estimatedKm: estKm,
    summary: `${mainMin} min continuous jog (~${estKm} km)`,
    paceCue,
    segments: buildSegments(warmupSec, cooldownSec, 1, jogSec, 0)
  };
}

function formatIntervalLabel(sec) {
  if (sec % 60 === 0) return `${sec / 60} min`;
  if (sec > 60) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}m ${s}s`;
  }
  return `${sec}s`;
}

function buildSegments(warmupSec, cooldownSec, intervals, jogSec, walkSec) {
  const segments = [
    { type: 'warmup', label: 'Brisk Walk Warm-up', durationSec: warmupSec, cue: 'Loosen ankles, hips, and shoulders at a brisk walk.' }
  ];
  for (let i = 1; i <= intervals; i++) {
    segments.push({
      type: 'jog',
      label: intervals > 1 ? `Easy Jog (${i}/${intervals})` : 'Easy Continuous Jog',
      durationSec: jogSec,
      cue: 'Relaxed posture, light quick steps, conversational breathing.'
    });
    if (walkSec > 0 && i < intervals) {
      segments.push({
        type: 'walk',
        label: `Walk Recovery (${i}/${intervals - 1})`,
        durationSec: walkSec,
        cue: 'Slow down to a comfortable walk and let heart rate settle.'
      });
    }
  }
  segments.push({
    type: 'cooldown',
    label: 'Cool-down Walk',
    durationSec: cooldownSec,
    cue: 'Gradually bring your heart rate down, then lightly stretch calves.'
  });
  return segments;
}

/**
 * Preview of what the next automatic stage will look like (shown to user).
 */
export function getNextProgressionPreview(runningSettings) {
  const currentStage = runningSettings?.currentStage || 1;
  const level = runningSettings?.level || 'starter';
  const current = buildRunPrescription(level, currentStage, 'base');
  const next = buildRunPrescription(level, currentStage + 1, 'base');
  return {
    currentStage,
    nextStage: currentStage + 1,
    currentSummary: current.summary,
    nextSummary: next.summary,
    nextIsCutback: next.isCutback,
    runsCompletedAtStage: runningSettings?.runsAtCurrentStage || 0,
    runsNeededToAdvance: getRunsNeededToAdvance(runningSettings?.daysPerWeek || 2)
  };
}

export function getRunsNeededToAdvance(daysPerWeek = 2) {
  return Math.max(1, Math.min(2, Number(daysPerWeek) || 2));
}

/**
 * Automatically selects the best weekdays (0=Mon..6=Sun) for jogging runs
 * so they avoid leg-heavy calisthenics days and avoid consecutive running days.
 */
export function pickRunDaysForWeek(weekDays, daysPerWeek = 2) {
  const count = Math.max(1, Math.min(3, Number(daysPerWeek) || 2));

  // Score each day: lower score = better slot for a jog
  const scored = weekDays.map((day, idx) => {
    let penalty = 0;
    const focus = day.session?.focus || null;
    const groups = day.session?.muscleGroups || [];

    if (day.status === 'rest') {
      penalty = 0;
    } else if (day.status === 'active_recovery') {
      penalty = 1;
    } else if (focus === 'push' || focus === 'pull' || focus === 'upper') {
      penalty = 2;
    } else if (groups.includes('legs')) {
      penalty = 5; // Avoid stacking heavy leg day + run whenever possible
    } else {
      penalty = 3;
    }

    // Slight preference for spreading into mid-week and weekend
    const spacingTieBreak = idx === 1 || idx === 3 || idx === 5 ? 0 : 0.2;
    return { idx, score: penalty + spacingTieBreak };
  });

  scored.sort((a, b) => a.score - b.score || a.idx - b.idx);

  const chosen = [];
  // First pass: strictly enforce >= 2 day gap (no back-to-back runs)
  for (const cand of scored) {
    if (chosen.length >= count) break;
    const tooClose = chosen.some((c) => Math.abs(c - cand.idx) <= 1);
    if (!tooClose) {
      chosen.push(cand.idx);
    }
  }

  // Fallback pass if needed (e.g. tight constraints)
  if (chosen.length < count) {
    for (const cand of scored) {
      if (chosen.length >= count) break;
      if (!chosen.includes(cand.idx)) {
        chosen.push(cand.idx);
      }
    }
  }

  return chosen.sort((a, b) => a - b);
}

/**
 * Attaches automatic progressive jogging sessions onto a week's days.
 * Preserves already-completed runs on that week.
 */
export function attachRunningToWeek(week, runningSettings, stageOffset = 0, todayStr = null) {
  if (!week || !Array.isArray(week.days)) return week;

  if (!runningSettings || !runningSettings.enabled) {
    for (const d of week.days) {
      if (d.run && d.run.status !== 'completed') {
        d.run = null;
      }
    }
    return week;
  }

  const targetStage = Math.max(1, (runningSettings.currentStage || 1) + stageOffset);
  const daysPerWeek = Math.max(1, Math.min(3, Number(runningSettings.daysPerWeek) || 2));
  const chosenIndices = pickRunDaysForWeek(week.days, daysPerWeek);

  // Roles within the week: 1 run -> base; 2 runs -> base + long; 3 runs -> base + recovery + long
  const roles = daysPerWeek === 1
    ? ['base']
    : daysPerWeek === 2
      ? ['base', 'long']
      : ['base', 'recovery', 'long'];

  const roleByDay = new Map();
  chosenIndices.forEach((dayIdx, i) => {
    roleByDay.set(dayIdx, roles[i] || 'base');
  });

  for (const day of week.days) {
    // Keep completed runs untouched
    if (day.run && day.run.status === 'completed') continue;
    // Don't retroactively schedule new runs on past days
    if (todayStr && day.date < todayStr) {
      if (day.run && day.run.status === 'planned') {
        day.run.status = 'missed';
      }
      continue;
    }

    if (roleByDay.has(day.dayIndex)) {
      const role = roleByDay.get(day.dayIndex);
      const prescription = buildRunPrescription(runningSettings.level || 'starter', targetStage, role);
      day.run = {
        status: 'planned',
        prescription,
        completedAt: null,
        completionSummary: null
      };
    } else {
      day.run = null;
    }
  }

  return week;
}

/**
 * Records a completed jogging run and automatically advances the user's
 * progression stage when ready (or holds 1 extra run if RPE was maximal).
 */
export function recordCompletedRun(state, dateStr, summary = {}) {
  const rs = state.settings.running;
  const rpe = Number(summary.rpe) || 3;
  const needed = getRunsNeededToAdvance(rs.daysPerWeek);

  let progressed = false;
  let progressionNote = '';

  if (rpe >= 5) {
    // Joint/fatigue protection: hold current stage for 1 extra run
    rs.runsAtCurrentStage = Math.max(0, needed - 1);
    progressionNote = `Tough effort logged—holding Stage ${rs.currentStage} for 1 more run so your legs adapt safely.`;
  } else {
    rs.runsAtCurrentStage = (rs.runsAtCurrentStage || 0) + 1;
    if (rs.runsAtCurrentStage >= needed) {
      rs.currentStage = (rs.currentStage || 1) + 1;
      rs.runsAtCurrentStage = 0;
      progressed = true;
      const nextPreview = buildRunPrescription(rs.level, rs.currentStage, 'base');
      progressionNote = nextPreview.isCutback
        ? `Leveled up to Stage ${rs.currentStage} (Automatic Recovery Cutback Week: ${nextPreview.summary})!`
        : `Leveled up automatically to Stage ${rs.currentStage}: ${nextPreview.summary}!`;
    } else {
      const remaining = needed - rs.runsAtCurrentStage;
      progressionNote = `Great run! ${remaining} more run at Stage ${rs.currentStage} before your next automatic increase.`;
    }
  }

  const completedAt = new Date().toISOString();
  const entry = {
    id: `runlog-${Date.now()}`,
    type: 'run',
    date: dateStr,
    completedAt,
    stage: summary.stage || rs.currentStage,
    title: summary.title || 'Guided Jogging Session',
    durationSec: summary.durationSec || 1200,
    estimatedKm: summary.estimatedKm || 0,
    rpe,
    notes: summary.notes || '',
    progressed,
    progressionNote
  };

  if (!Array.isArray(state.runningHistory)) {
    state.runningHistory = [];
  }
  state.runningHistory.unshift(entry);

  return { entry, progressed, progressionNote };
}
