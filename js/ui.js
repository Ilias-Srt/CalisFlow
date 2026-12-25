/**
 * UI Renderers & Modals (100% English, Mobile-First)
 */

import {
  CATEGORIES,
  DIFFICULTIES,
  getExerciseById,
  getAlternatives,
  getProgressionChain,
  filterExercises
} from './exercises.js';
import {
  DAY_NAMES,
  DAY_NAMES_FULL,
  STATUS_META,
  SPLIT_LABELS,
  formatShortDate,
  formatFullDate,
  formatWeekRange,
  resolveSplit,
  validateWeekRecovery,
  getRecommendedDaysForCount,
  computeStats
} from './scheduler.js';
import { RUNNING_LEVELS, getNextProgressionPreview } from './running.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatPrescriptionText(item) {
  const ex = getExerciseById(item.exerciseId);
  if (ex?.type === 'timer' || item.duration) {
    return `${item.sets} × ${item.duration || ex?.defaultDuration || 30}s`;
  }
  return `${item.sets} × ${item.reps || ex?.defaultReps || 10} reps`;
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

// =========================================================================
// ONBOARDING / PLAN CONFIGURATOR
// =========================================================================

export function renderOnboarding(rootEl, initialSettings, { isEditing = false, onSave, onCancel }) {
  let step = 1;
  const draft = {
    level: initialSettings.level || 'beginner',
    preferredDays: [...(initialSettings.preferredDays || [0, 2, 4])],
    durationMin: Number(initialSettings.durationMin) || 30,
    split: initialSettings.split || 'auto',
    running: {
      enabled: Boolean(initialSettings.running?.enabled),
      level: initialSettings.running?.level || 'starter',
      daysPerWeek: Number(initialSettings.running?.daysPerWeek) || 2,
      currentStage: Number(initialSettings.running?.currentStage) || 1,
      runsAtCurrentStage: Number(initialSettings.running?.runsAtCurrentStage) || 0
    }
  };

  function render() {
    const daysCount = draft.preferredDays.length;
    const effectiveSplit = resolveSplit(daysCount, draft.split);

    let stepContent = '';
    if (step === 1) {
      const levels = [
        { id: 'beginner', title: 'Beginner', desc: 'Building solid fundamentals: wall/knee push-ups, floor back activations, squats & planks.' },
        { id: 'intermediate', title: 'Intermediate', desc: 'Comfortable with push-ups & lunges: pike/diamond push-ups, floor superman pulls & hollow holds.' },
        { id: 'advanced', title: 'Advanced', desc: 'High bodyweight control: archer & pseudo-planche push-ups, wall handstands, shrimp squats & V-ups.' }
      ];
      stepContent = `
        <h2 class="ob-title">Choose your experience level</h2>
        <p class="muted">Zero equipment required—just your body, the floor, and an optional bare wall.</p>
        <div class="choice-stack">
          ${levels.map((lv) => `
            <button type="button" class="choice-card ${draft.level === lv.id ? 'selected' : ''}" data-level="${lv.id}">
              <div class="choice-head">
                <strong>${lv.title}</strong>
                <span class="choice-check">${draft.level === lv.id ? '✓' : ''}</span>
              </div>
              <p class="muted small">${lv.desc}</p>
            </button>
          `).join('')}
        </div>
      `;
    } else if (step === 2) {
      stepContent = `
        <h2 class="ob-title">Pick your weekly rhythm</h2>
        <p class="muted">Choose how many days you want to train and tap your preferred weekdays.</p>

        <div class="field-group">
          <label class="field-label">Calisthenics Days per Week</label>
          <div class="segmented-row">
            ${[2, 3, 4, 5, 6].map((n) => `
              <button type="button" class="seg-btn ${daysCount === n ? 'active' : ''}" data-count="${n}">${n}d</button>
            `).join('')}
          </div>
        </div>

        <div class="field-group">
          <label class="field-label">Preferred Weekdays (${daysCount} selected)</label>
          <div class="weekday-grid">
            ${DAY_NAMES.map((name, idx) => `
              <button type="button" class="day-pill ${draft.preferredDays.includes(idx) ? 'active' : ''}" data-day="${idx}">${name}</button>
            `).join('')}
          </div>
          <p class="muted small" style="margin-top: 8px;">CalisFlow automatically spaces muscle groups so you never overload the same muscles two days in a row.</p>
        </div>

        <div class="info-banner">
          <span>Auto-selected split:</span>
          <strong>${SPLIT_LABELS[effectiveSplit]}</strong>
        </div>
      `;
    } else {
      stepContent = `
        <h2 class="ob-title">Session length &amp; optional jogging</h2>
        <p class="muted">Fine-tune your workout duration and optionally add an automatic jogging progression.</p>

        <div class="field-group">
          <label class="field-label">Target Duration per Workout</label>
          <div class="segmented-row">
            ${[20, 30, 45].map((min) => `
              <button type="button" class="seg-btn ${draft.durationMin === min ? 'active' : ''}" data-dur="${min}">${min} min</button>
            `).join('')}
          </div>
        </div>

        <div class="field-group">
          <label class="field-label">Training Split</label>
          <div class="segmented-wrap">
            ${Object.entries(SPLIT_LABELS).map(([key, label]) => `
              <button type="button" class="seg-btn ${draft.split === key ? 'active' : ''}" data-split="${key}">${label}</button>
            `).join('')}
          </div>
        </div>

        <div class="card card-accent-soft" style="margin-top: 16px;">
          <div class="row-between">
            <div>
              <strong>Auto-Progressive Jogging Planner</strong>
              <p class="muted small">Slowly schedules more automatically—zero manual planning needed.</p>
            </div>
            <label class="switch">
              <input type="checkbox" id="ob-run-toggle" ${draft.running.enabled ? 'checked' : ''}>
              <span class="slider"></span>
            </label>
          </div>

          ${draft.running.enabled ? `
            <div class="field-group" style="margin-top: 14px;">
              <label class="field-label">Jogging Starting Track</label>
              <div class="choice-stack compact">
                ${Object.values(RUNNING_LEVELS).map((rl) => `
                  <button type="button" class="choice-card compact ${draft.running.level === rl.id ? 'selected' : ''}" data-run-level="${rl.id}">
                    <div class="choice-head">
                      <strong>${rl.label}</strong>
                      <span class="choice-check">${draft.running.level === rl.id ? '✓' : ''}</span>
                    </div>
                    <p class="muted small">${rl.summary}</p>
                  </button>
                `).join('')}
              </div>
            </div>
            <div class="field-group">
              <label class="field-label">Jogging Days per Week (Auto-placed on open days)</label>
              <div class="segmented-row">
                ${[1, 2, 3].map((n) => `
                  <button type="button" class="seg-btn ${draft.running.daysPerWeek === n ? 'active' : ''}" data-run-days="${n}">${n} run${n > 1 ? 's' : ''}/wk</button>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `;
    }

    rootEl.innerHTML = `
      <div class="onboarding-shell">
        <div class="ob-topbar">
          <div class="brand">
            <img src="./assets/icon.svg" alt="" width="28" height="28">
            <span class="brand-name">${isEditing ? 'Edit Training Plan' : 'Welcome to CalisFlow'}</span>
          </div>
          ${isEditing ? `<button type="button" class="btn btn-sm btn-ghost" id="btn-ob-cancel">Cancel</button>` : `<span class="pill pill-subtle">Step ${step} of 3</span>`}
        </div>

        <div class="step-dots">
          <span class="step-bar ${step >= 1 ? 'active' : ''}"></span>
          <span class="step-bar ${step >= 2 ? 'active' : ''}"></span>
          <span class="step-bar ${step >= 3 ? 'active' : ''}"></span>
        </div>

        <div class="ob-body">${stepContent}</div>

        <div class="ob-footer">
          ${step > 1 ? `<button type="button" class="btn btn-secondary" id="btn-ob-back">Back</button>` : '<div></div>'}
          ${step < 3
            ? `<button type="button" class="btn btn-primary" id="btn-ob-next">Continue →</button>`
            : `<button type="button" class="btn btn-primary" id="btn-ob-finish">${isEditing ? 'Update My Plan' : 'Build My Plan'}</button>`}
        </div>
      </div>
    `;

    // Bind events
    rootEl.querySelector('#btn-ob-cancel')?.addEventListener('click', () => {
      rootEl.hidden = true;
      rootEl.innerHTML = '';
      onCancel?.();
    });
    rootEl.querySelectorAll('[data-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.level = btn.dataset.level;
        render();
      });
    });
    rootEl.querySelectorAll('[data-count]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const count = Number(btn.dataset.count);
        draft.preferredDays = getRecommendedDaysForCount(count);
        render();
      });
    });
    rootEl.querySelectorAll('[data-day]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.day);
        if (draft.preferredDays.includes(idx)) {
          if (draft.preferredDays.length <= 2) return; // Min 2 days
          draft.preferredDays = draft.preferredDays.filter((d) => d !== idx);
        } else {
          if (draft.preferredDays.length >= 6) return; // Max 6 days
          draft.preferredDays = [...draft.preferredDays, idx].sort((a, b) => a - b);
        }
        render();
      });
    });
    rootEl.querySelectorAll('[data-dur]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.durationMin = Number(btn.dataset.dur);
        render();
      });
    });
    rootEl.querySelectorAll('[data-split]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.split = btn.dataset.split;
        render();
      });
    });
    rootEl.querySelector('#ob-run-toggle')?.addEventListener('change', (e) => {
      draft.running.enabled = e.target.checked;
      render();
    });
    rootEl.querySelectorAll('[data-run-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.running.level = btn.dataset.runLevel;
        render();
      });
    });
    rootEl.querySelectorAll('[data-run-days]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.running.daysPerWeek = Number(btn.dataset.runDays);
        render();
      });
    });
    rootEl.querySelector('#btn-ob-back')?.addEventListener('click', () => {
      step = Math.max(1, step - 1);
      render();
    });
    rootEl.querySelector('#btn-ob-next')?.addEventListener('click', () => {
      step = Math.min(3, step + 1);
      render();
    });
    rootEl.querySelector('#btn-ob-finish')?.addEventListener('click', () => {
      rootEl.hidden = true;
      rootEl.innerHTML = '';
      onSave?.({
        level: draft.level,
        daysPerWeek: draft.preferredDays.length,
        preferredDays: draft.preferredDays,
        durationMin: draft.durationMin,
        split: draft.split,
        running: draft.running
      });
    });
  }

  rootEl.hidden = false;
  render();
}

// =========================================================================
// TODAY VIEW
// =========================================================================

export function renderTodayView({ state, todayStr, currentWeek, todayDay, adaptiveAnalysis }) {
  const stats = computeStats(state, todayStr);
  const weekPct = Math.min(100, Math.round((stats.weekCompleted / Math.max(1, stats.weekTarget)) * 100));
  const runningEnabled = Boolean(state.settings.running?.enabled);
  const nextRunDay = runningEnabled
    ? currentWeek?.days?.find((d) => d.date >= todayStr && d.run && d.run.status === 'planned')
    : null;
  const runPreview = runningEnabled ? getNextProgressionPreview(state.settings.running) : null;

  let adaptiveHtml = '';
  if (adaptiveAnalysis) {
    adaptiveHtml = `
      <section class="card adaptive-card" aria-label="Adaptive rescheduling">
        <div class="row-between">
          <span class="pill pill-purple">Adaptive Rescheduler</span>
          <span class="muted small">Guilt-Free Recovery</span>
        </div>
        <h3 style="margin-top: 8px;">${escapeHtml(adaptiveAnalysis.headline)}</h3>
        <p class="muted small" style="margin-top: 4px;">${escapeHtml(adaptiveAnalysis.subtext)}</p>
        <div class="adaptive-options">
          ${adaptiveAnalysis.options.map((opt) => `
            <button type="button" class="adaptive-opt-btn ${opt.recommended ? 'recommended' : ''}" data-action="apply-adaptive" data-option="${opt.id}">
              <div class="row-between">
                <strong>${escapeHtml(opt.title)}</strong>
                <span class="pill ${opt.recommended ? 'pill-success' : 'pill-subtle'}">${escapeHtml(opt.badge)}</span>
              </div>
              <p class="muted small">${escapeHtml(opt.description)}</p>
            </button>
          `).join('')}
        </div>
      </section>
    `;
  }

  // Main Calisthenics Card for Today
  let workoutHtml = '';
  if (todayDay?.status === 'completed' && todayDay.session) {
    const sum = todayDay.completionSummary;
    const fbLabel = sum?.feedback === 'too_easy' ? 'Too Easy' : sum?.feedback === 'too_hard' ? 'Too Hard' : 'Just Right';
    workoutHtml = `
      <section class="card card-completed">
        <div class="row-between">
          <span class="pill pill-success">✓ Completed Today</span>
          <span class="muted small">${Math.round((sum?.durationSec || 0) / 60)} min</span>
        </div>
        <h2 style="margin-top: 10px;">${escapeHtml(todayDay.session.title)}</h2>
        <p class="muted small" style="margin-top: 4px;">
          ${sum?.totalSets || 0} sets logged • ${sum?.totalReps > 0 ? `${sum.totalReps} reps` : `${sum?.totalHoldSec || 0}s holds`} • ${fbLabel}
        </p>
        ${sum?.progressionMessage ? `<p class="adapted-note" style="color: var(--accent-bright);">✦ ${escapeHtml(sum.progressionMessage)}</p>` : ''}
        <div class="btn-row" style="margin-top: 14px;">
          <button type="button" class="btn btn-secondary btn-sm" data-action="start-workout" data-date="${todayStr}">Do Again</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="goto-plan">View Week Plan</button>
        </div>
      </section>
    `;
  } else if (todayDay?.status === 'planned' && todayDay.session) {
    const sess = todayDay.session;
    workoutHtml = `
      <section class="card hero-card">
        <div class="row-between">
          <span class="pill pill-info">${sess.isQuickSession ? 'Quick Session' : "Today's Workout"}</span>
          <span class="muted small">~${sess.estimatedMinutes} min • Zero Equipment</span>
        </div>
        <h2 style="margin-top: 10px;">${escapeHtml(sess.title)}</h2>
        ${sess.adaptedNote ? `<p class="adapted-note">✦ ${escapeHtml(sess.adaptedNote)}</p>` : ''}

        <div class="meta-chips" style="margin-top: 10px;">
          ${(sess.muscleGroups || []).map((g) => `<span class="chip">${escapeHtml(CATEGORIES[g]?.shortLabel || g)}</span>`).join('')}
          <span class="chip">${sess.exercises.length} Exercises</span>
        </div>

        <div class="exercise-preview-list">
          ${sess.exercises.map((item) => {
            const ex = getExerciseById(item.exerciseId);
            return `
              <div class="preview-row" data-action="inspect-exercise" data-ex-id="${item.exerciseId}">
                <div>
                  <div class="preview-name">${escapeHtml(ex?.name || item.exerciseId)}</div>
                  <div class="muted xs">${escapeHtml(ex?.muscleGroup || '')} • ${escapeHtml(ex?.surface || 'Floor')}</div>
                </div>
                <span class="preview-rx">${escapeHtml(formatPrescriptionText(item))}</span>
              </div>
            `;
          }).join('')}
        </div>

        <div class="btn-row" style="margin-top: 16px;">
          <button type="button" class="btn btn-primary btn-lg flex-1" data-action="start-workout" data-date="${todayStr}">▶ Start Workout</button>
          <button type="button" class="btn btn-secondary" data-action="edit-day" data-week="${currentWeek.weekStart}" data-day-idx="${todayDay.dayIndex}" aria-label="Edit today's workout">Edit</button>
        </div>
        <button type="button" class="btn btn-ghost btn-block" style="margin-top: 10px;" data-action="open-today-reschedule" data-date="${todayStr}">
          Can't train today / Reschedule
        </button>
      </section>
    `;
  } else if (todayDay?.status === 'active_recovery' && todayDay.session) {
    workoutHtml = `
      <section class="card card-amber-soft">
        <div class="row-between">
          <span class="pill pill-amber">Active Recovery</span>
          <span class="muted small">~10 min Mobility</span>
        </div>
        <h2 style="margin-top: 10px;">${escapeHtml(todayDay.session.title)}</h2>
        <p class="muted small" style="margin-top: 4px;">Gentle floor mobility &amp; stretching to keep joints happy while muscles rebuild.</p>
        <div class="btn-row" style="margin-top: 14px;">
          <button type="button" class="btn btn-primary flex-1" data-action="start-workout" data-date="${todayStr}">Start 10-Min Mobility</button>
          <button type="button" class="btn btn-secondary" data-action="goto-plan">Swap Day</button>
        </div>
      </section>
    `;
  } else {
    workoutHtml = `
      <section class="card">
        <div class="row-between">
          <span class="pill pill-neutral">Rest Day</span>
          <span class="muted small">Recovery Builds Strength</span>
        </div>
        <h2 style="margin-top: 10px;">Recharge &amp; Recover</h2>
        <p class="muted small" style="margin-top: 4px;">Your body adapts and grows stronger between sessions. Enjoy today off—or swap a planned workout from your weekly plan if you feel fresh.</p>
        <div class="btn-row" style="margin-top: 14px;">
          <button type="button" class="btn btn-secondary" data-action="goto-plan">Open Weekly Plan</button>
          <button type="button" class="btn btn-ghost" data-action="edit-day" data-week="${currentWeek.weekStart}" data-day-idx="${todayDay.dayIndex}">Customize Today</button>
        </div>
      </section>
    `;
  }

  // Jogging Card for Today (if enabled)
  let runHtml = '';
  if (runningEnabled) {
    if (todayDay?.run?.status === 'completed') {
      const rSum = todayDay.run.completionSummary;
      runHtml = `
        <section class="card card-run-done">
          <div class="row-between">
            <span class="pill pill-success">🏃 Run Completed</span>
            <span class="muted small">Stage ${rSum?.stage || state.settings.running.currentStage}</span>
          </div>
          <h3 style="margin-top: 8px;">${escapeHtml(rSum?.title || 'Guided Jog')}</h3>
          <p class="muted small" style="margin-top: 4px;">${rSum?.progressionNote || 'Your automatic jogging plan has updated!'}</p>
        </section>
      `;
    } else if (todayDay?.run?.status === 'planned' && todayDay.run.prescription) {
      const rx = todayDay.run.prescription;
      runHtml = `
        <section class="card card-run">
          <div class="row-between">
            <span class="pill pill-info">🏃 Today's Auto-Jog • Stage ${rx.stage}</span>
            <span class="muted small">~${rx.totalMinutes} min • ~${rx.estimatedKm} km</span>
          </div>
          <h3 style="margin-top: 8px;">${escapeHtml(rx.title)}</h3>
          <p class="run-rx-highlight">${escapeHtml(rx.summary)}</p>
          <p class="muted small">${escapeHtml(rx.paceCue)}</p>
          <div class="run-next-hint">
            <span>Auto-builds next to:</span>
            <strong>${escapeHtml(runPreview.nextSummary)}</strong>
          </div>
          <div class="btn-row" style="margin-top: 14px;">
            <button type="button" class="btn btn-primary flex-1" data-action="start-run" data-date="${todayStr}">▶ Start Guided Run</button>
            <button type="button" class="btn btn-secondary" data-action="quick-log-run" data-date="${todayStr}">Quick Log</button>
          </div>
        </section>
      `;
    } else {
      runHtml = `
        <section class="card card-compact">
          <div class="row-between">
            <div>
              <span class="pill pill-info">Auto-Jogging • Stage ${runPreview.currentStage}</span>
              <div style="margin-top: 6px; font-weight: 600;">
                ${nextRunDay ? `Next run: ${DAY_NAMES_FULL[nextRunDay.dayIndex]} (${escapeHtml(nextRunDay.run.prescription.summary)})` : 'All runs done this week!'}
              </div>
              <div class="muted xs" style="margin-top: 2px;">Next auto-increase: ${escapeHtml(runPreview.nextSummary)}</div>
            </div>
            <button type="button" class="btn btn-sm btn-ghost" data-action="open-running-modal">Adjust</button>
          </div>
        </section>
      `;
    }
  } else {
    runHtml = `
      <section class="card card-compact dashed-card">
        <div class="row-between">
          <div>
            <strong>Want an Automatic Jogging Plan?</strong>
            <p class="muted xs" style="margin-top: 2px;">Slowly schedules more every week around your workouts—no manual planning.</p>
          </div>
          <button type="button" class="btn btn-sm btn-secondary" data-action="open-running-modal">Enable</button>
        </div>
      </section>
    `;
  }

  return `
    <div class="view-stack">
      <div class="greeting-block">
        <p class="muted small">${escapeHtml(formatFullDate(todayStr))}</p>
        <h1>${getGreeting()}</h1>
      </div>

      <section class="card week-strip-card">
        <div class="row-between">
          <div>
            <span class="muted xs">${escapeHtml(currentWeek.cycleLabel)} • Week ${currentWeek.weekNumber}</span>
            <div class="week-strip-title">${stats.weekCompleted} of ${stats.weekTarget} workouts this week${runningEnabled ? ` • ${stats.weekRunsDone}/${stats.weekRunsTarget} runs` : ''}</div>
          </div>
          <span class="pill pill-success">${stats.weekConsistencyPct}% this week</span>
        </div>
        <div class="progress-bar-slim" style="margin-top: 10px;">
          <div class="progress-bar-fill" style="width:${weekPct}%"></div>
        </div>
        <div class="mini-week-dots">
          ${currentWeek.days.map((d) => {
            const isToday = d.date === todayStr;
            const tone = STATUS_META[d.status]?.tone || 'neutral';
            return `
              <button type="button" class="mini-day-col ${isToday ? 'is-today' : ''}" data-action="edit-day" data-week="${currentWeek.weekStart}" data-day-idx="${d.dayIndex}">
                <span class="mini-day-lbl">${DAY_NAMES[d.dayIndex]}</span>
                <span class="mini-day-dot tone-${tone}">${d.status === 'completed' ? '✓' : d.run ? '🏃' : ''}</span>
              </button>
            `;
          }).join('')}
        </div>
      </section>

      ${adaptiveHtml}
      ${workoutHtml}
      ${runHtml}
    </div>
  `;
}

// =========================================================================
// PLAN VIEW (MULTI-WEEK CALENDAR + SWAP + AUTO-JOGGING)
// =========================================================================

export function renderPlanView({ state, todayStr, selectedWeekStart, swapMode, swapFirstIdx, adaptiveAnalysis }) {
  const week = state.weeks[selectedWeekStart];
  if (!week) return '<p class="muted">Loading week...</p>';

  const recovery = validateWeekRecovery(week);
  const running = state.settings.running;
  const runPreview = running?.enabled ? getNextProgressionPreview(running) : null;

  return `
    <div class="view-stack">
      <div class="row-between">
        <div>
          <h1>Weekly Plan</h1>
          <p class="muted small">${escapeHtml(SPLIT_LABELS[week.split] || week.split)} • ${escapeHtml(week.cycleLabel)}</p>
        </div>
        <button type="button" class="btn btn-sm ${swapMode ? 'btn-primary' : 'btn-secondary'}" data-action="toggle-swap-mode">
          ${swapMode ? 'Done Swapping' : '⇄ Swap Days'}
        </button>
      </div>

      <div class="week-nav-bar">
        <button type="button" class="btn btn-sm btn-ghost" data-action="shift-week" data-dir="-1">← Prev</button>
        <div class="week-nav-center">
          <strong>${escapeHtml(formatWeekRange(week.weekStart))}</strong>
          <span class="muted xs">Week ${week.weekNumber}</span>
        </div>
        <button type="button" class="btn btn-sm btn-ghost" data-action="shift-week" data-dir="1">Next →</button>
      </div>

      ${swapMode ? `
        <div class="info-banner banner-accent">
          <span>${swapFirstIdx === null ? 'Tap the first day you want to swap.' : `Selected <strong>${DAY_NAMES_FULL[swapFirstIdx]}</strong> — now tap another day to swap with.`}</span>
        </div>
      ` : ''}

      <div class="recovery-bar ${recovery.healthy ? 'healthy' : 'warning'}">
        <span>${recovery.healthy ? '✓ Recovery spacing optimal (no back-to-back muscle overlap)' : `⚠ Recovery notice: ${recovery.conflicts.map((c) => `${c.dayA}/${c.dayB} share ${c.sharedGroups.join(', ')}`).join('; ')}`}</span>
      </div>

      ${adaptiveAnalysis && week.weekStart === state.currentMonday ? `
        <div class="info-banner banner-purple">
          <span>You have ${adaptiveAnalysis.missedCount} missed workout${adaptiveAnalysis.missedCount > 1 ? 's' : ''} this week.</span>
          <button type="button" class="btn btn-sm btn-primary" data-action="goto-today">Adapt Now</button>
        </div>
      ` : ''}

      <div class="day-cards-list">
        ${week.days.map((day) => {
          const meta = STATUS_META[day.status] || STATUS_META.rest;
          const isToday = day.date === todayStr;
          const isSwapSelected = swapMode && swapFirstIdx === day.dayIndex;
          const run = day.run;

          return `
            <div class="day-card ${isToday ? 'is-today' : ''} ${isSwapSelected ? 'swap-selected' : ''}"
                 data-action="${swapMode ? 'select-swap-day' : 'edit-day'}"
                 data-week="${week.weekStart}"
                 data-day-idx="${day.dayIndex}">
              <div class="day-card-top">
                <div class="day-date-col">
                  <strong>${DAY_NAMES_FULL[day.dayIndex]}</strong>
                  <span class="muted xs">${escapeHtml(formatShortDate(day.date))}${isToday ? ' • Today' : ''}</span>
                </div>
                <span class="pill pill-${meta.tone}">${escapeHtml(meta.label)}</span>
              </div>

              <div class="day-card-main">
                ${day.session ? `
                  <div class="day-session-title">${escapeHtml(day.session.title)}</div>
                  <div class="muted xs">
                    ${day.session.focus === 'active_recovery'
                      ? `~${day.session.estimatedMinutes} min gentle mobility`
                      : `~${day.session.estimatedMinutes} min • ${day.session.exercises.length} exercises`}
                  </div>
                  ${day.session.adaptedNote ? `<div class="adapted-note xs">✦ ${escapeHtml(day.session.adaptedNote)}</div>` : ''}
                ` : `
                  <div class="muted small">Full recovery day — muscles rebuild stronger.</div>
                `}
              </div>

              ${run && run.prescription ? `
                <div class="day-run-strip ${run.status === 'completed' ? 'done' : ''}">
                  <div>
                    <span class="run-strip-badge">🏃 ${run.status === 'completed' ? 'Run Done' : `Auto-Jog • Stage ${run.prescription.stage}`}</span>
                    <div class="xs" style="margin-top: 2px;">${escapeHtml(run.prescription.summary)}${run.prescription.isCutback ? ' (Cutback Week)' : ''}</div>
                  </div>
                  ${run.status === 'planned' && !swapMode ? `
                    <button type="button" class="btn btn-xs btn-primary" data-action="start-run" data-date="${day.date}" data-stop-prop="true">Run</button>
                  ` : ''}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>

      <section class="card card-run">
        <div class="row-between">
          <div>
            <strong>🏃 Auto-Progressive Jogging Planner</strong>
            <p class="muted xs" style="margin-top: 2px;">
              ${running?.enabled
                ? `${RUNNING_LEVELS[running.level]?.label} • ${running.daysPerWeek}×/week • Stage ${running.currentStage}`
                : 'Off — enable to automatically build jogging volume every week.'}
            </p>
          </div>
          <button type="button" class="btn btn-sm btn-secondary" data-action="open-running-modal">
            ${running?.enabled ? 'Configure' : 'Enable'}
          </button>
        </div>
        ${running?.enabled && runPreview ? `
          <div class="run-progress-box">
            <div class="row-between xs">
              <span>Stage ${runPreview.currentStage} Progress</span>
              <span>${runPreview.runsCompletedAtStage}/${runPreview.runsNeededToAdvance} runs to auto-level up</span>
            </div>
            <div class="progress-bar-slim" style="margin: 6px 0 8px;">
              <div class="progress-bar-fill fill-info" style="width:${Math.round((runPreview.runsCompletedAtStage / runPreview.runsNeededToAdvance) * 100)}%"></div>
            </div>
            <div class="muted xs">Current: <strong>${escapeHtml(runPreview.currentSummary)}</strong></div>
            <div class="muted xs">Next auto-step: <strong>${escapeHtml(runPreview.nextSummary)}</strong>${runPreview.nextIsCutback ? ' (Built-in Recovery Week)' : ''}</div>
          </div>
        ` : ''}
      </section>
    </div>
  `;
}

// =========================================================================
// EXERCISE LIBRARY VIEW
// =========================================================================

export function renderExercisesView({ filters }) {
  const results = filterExercises(filters);
  const catList = [{ id: 'all', shortLabel: 'All' }, ...Object.values(CATEGORIES)];
  const diffList = [{ id: 'all', label: 'All Levels' }, ...Object.values(DIFFICULTIES)];

  return `
    <div class="view-stack">
      <div>
        <h1>Exercise Library</h1>
        <p class="muted small">100% Zero Equipment — body, floor, and optional bare wall only.</p>
      </div>

      <input type="search" id="ex-search-input" class="input" placeholder="Search push-ups, floor pull, core, wall..." value="${escapeHtml(filters.query)}">

      <div class="chip-scroll">
        ${catList.map((c) => `
          <button type="button" class="filter-chip ${filters.category === c.id ? 'active' : ''}" data-action="filter-cat" data-val="${c.id}">
            ${escapeHtml(c.shortLabel)}
          </button>
        `).join('')}
      </div>

      <div class="chip-scroll">
        ${diffList.map((d) => `
          <button type="button" class="filter-chip ${filters.difficulty === d.id ? 'active' : ''}" data-action="filter-diff" data-val="${d.id}">
            ${escapeHtml(d.label)}
          </button>
        `).join('')}
      </div>

      <p class="muted xs">${results.length} exercise${results.length === 1 ? '' : 's'} shown</p>

      <div class="exercise-cards-list">
        ${results.length === 0 ? `<div class="card"><p class="muted">No exercises match your search.</p></div>` : results.map((ex) => `
          <button type="button" class="ex-card" data-action="inspect-exercise" data-ex-id="${ex.id}">
            <div class="row-between">
              <strong>${escapeHtml(ex.name)}</strong>
              <span class="pill pill-subtle">${escapeHtml(DIFFICULTIES[ex.difficulty]?.label || ex.difficulty)}</span>
            </div>
            <p class="muted xs" style="margin-top: 4px;">${escapeHtml(ex.muscleGroup)}</p>
            <div class="meta-chips" style="margin-top: 8px;">
              <span class="chip">${escapeHtml(CATEGORIES[ex.category]?.shortLabel || ex.category)}</span>
              <span class="chip">${escapeHtml(ex.surface)} Only</span>
              <span class="chip">${ex.type === 'timer' ? `${ex.defaultSets}×${ex.defaultDuration}s` : `${ex.defaultSets}×${ex.defaultReps}`}</span>
              <span class="chip">Rest ${ex.restSeconds}s</span>
            </div>
          </button>
        `).join('')}
      </div>
    </div>
  `;
}

// =========================================================================
// PROGRESS VIEW
// =========================================================================

export function renderProgressAndSettingsShell({ subTab, contentHtml }) {
  return `
    <div class="view-stack">
      <div class="subtab-bar" role="tablist" aria-label="Progress and Settings">
        <button type="button" role="tab" aria-selected="${subTab === 'progress'}" class="subtab-btn ${subTab === 'progress' ? 'active' : ''}" data-action="switch-progress-subtab" data-subtab="progress">Progress</button>
        <button type="button" role="tab" aria-selected="${subTab === 'settings'}" class="subtab-btn ${subTab === 'settings' ? 'active' : ''}" data-action="switch-progress-subtab" data-subtab="settings">Settings &amp; Backup</button>
      </div>
      ${contentHtml}
    </div>
  `;
}

export function renderProgressView({ state, todayStr }) {
  const stats = computeStats(state, todayStr);
  const maxCat = Math.max(1, ...Object.values(stats.categoryCounts));
  const runningEnabled = Boolean(state.settings.running?.enabled);

  // Merge calisthenics + running history chronologically
  const combinedHistory = [
    ...(state.history || []).map((h) => ({ ...h, kind: 'calisthenics' })),
    ...(state.runningHistory || []).map((r) => ({ ...r, kind: 'run' }))
  ].sort((a, b) => (b.completedAt || b.date).localeCompare(a.completedAt || a.date));

  return `
    <div class="view-stack">
      <div>
        <h1>Progress</h1>
        <p class="muted small">Weekly consistency over perfection—no punishing streak resets.</p>
      </div>

      <div class="stat-grid-2">
        <div class="stat-tile">
          <span class="stat-tile-val">${stats.weekCompleted} / ${stats.weekTarget}</span>
          <span class="stat-tile-lbl">Sessions This Week</span>
        </div>
        <div class="stat-tile">
          <span class="stat-tile-val">${stats.totalWorkouts}</span>
          <span class="stat-tile-lbl">Total Workouts</span>
        </div>
        <div class="stat-tile">
          <span class="stat-tile-val">${stats.monthlyConsistencyPct}%</span>
          <span class="stat-tile-lbl">4-Week Consistency</span>
        </div>
        <div class="stat-tile">
          <span class="stat-tile-val">${runningEnabled ? `${stats.totalRuns} (${stats.totalRunKm} km)` : `${stats.totalMinutes}m`}</span>
          <span class="stat-tile-lbl">${runningEnabled ? 'Runs Completed' : 'Total Active Time'}</span>
        </div>
      </div>

      <section class="card">
        <div class="row-between">
          <h3>Progress by Exercise</h3>
          <span class="muted xs">Auto-tracked</span>
        </div>
        ${stats.exerciseProgressList.length === 0 ? `
          <p class="muted small" style="margin-top: 8px;">Finish your first workout to track your best reps, hold times, and automatic progression per exercise.</p>
        ` : `
          <div class="exercise-progress-list">
            ${stats.exerciseProgressList.slice(0, 10).map((ep) => {
              const unit = ep.type === 'timer' ? 's' : ' reps';
              const deltaText = ep.delta > 0 ? `+${ep.delta}${unit}` : ep.delta < 0 ? `${ep.delta}${unit}` : 'Steady';
              const deltaTone = ep.delta > 0 ? 'pill-success' : ep.delta < 0 ? 'pill-amber' : 'pill-subtle';
              return `
                <div class="preview-row" data-action="inspect-exercise" data-ex-id="${ep.id}">
                  <div>
                    <div class="preview-name">${escapeHtml(ep.name)}</div>
                    <div class="muted xs">${ep.sessions} session${ep.sessions === 1 ? '' : 's'} • Best: ${ep.bestValue}${unit}</div>
                  </div>
                  <span class="pill ${deltaTone}">${deltaText}</span>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </section>

      <section class="card">
        <div class="row-between">
          <h3>Last 28 Days</h3>
          <span class="muted xs">Calisthenics &amp; Runs</span>
        </div>
        <div class="heatmap-28">
          ${stats.last28Days.map((d) => `
            <div class="heat-cell ${d.done ? 'done' : ''} ${d.isToday ? 'today' : ''}" title="${escapeHtml(d.date)}">
              <span>${d.dayLabel[0]}</span>
            </div>
          `).join('')}
        </div>
      </section>

      <section class="card">
        <h3>Training Balance</h3>
        <div class="balance-bars">
          ${['push', 'pull', 'legs', 'core'].map((cat) => {
            const count = stats.categoryCounts[cat] || 0;
            const pct = Math.round((count / maxCat) * 100);
            return `
              <div class="balance-row">
                <div class="row-between xs">
                  <span>${escapeHtml(CATEGORIES[cat].label)}</span>
                  <span class="muted">${count} session${count === 1 ? '' : 's'}</span>
                </div>
                <div class="progress-bar-slim" style="margin-top: 4px;">
                  <div class="progress-bar-fill" style="width:${pct}%; background:${CATEGORIES[cat].color}"></div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <section class="card">
        <h3>Recent Activity</h3>
        ${combinedHistory.length === 0 ? `
          <p class="muted small" style="margin-top: 8px;">Complete your first workout or run and it will appear here!</p>
        ` : `
          <div class="history-list">
            ${combinedHistory.slice(0, 15).map((item) => {
              const fbText = item.kind === 'calisthenics'
                ? (item.feedback === 'too_easy' ? 'Too Easy' : item.feedback === 'too_hard' ? 'Too Hard' : 'Just Right')
                : `RPE ${item.rpe || 3}/5`;
              return `
                <div class="history-row">
                  <div>
                    <div class="history-title">
                      ${item.kind === 'run' ? '🏃 ' : '💪 '}${escapeHtml(item.title)}
                    </div>
                    <div class="muted xs">
                      ${escapeHtml(formatShortDate(item.date))} • ${Math.round((item.durationSec || 0) / 60)} min • ${fbText}
                      ${item.kind === 'run' && item.estimatedKm ? ` • ~${item.estimatedKm} km` : ''}
                      ${item.kind === 'calisthenics' ? ` • ${item.totalSets || 0} sets` : ''}
                    </div>
                    ${item.notes ? `<div class="muted xs" style="margin-top: 2px;">“${escapeHtml(item.notes)}”</div>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </section>
    </div>
  `;
}

// =========================================================================
// SETTINGS VIEW
// =========================================================================

export function renderSettingsView({ state, canInstall }) {
  const s = state.settings;
  const effectiveSplit = resolveSplit(s.preferredDays.length, s.split);

  return `
    <div class="view-stack">
      <div>
        <h1>Settings</h1>
        <p class="muted small">Customize your schedule, preferences, and local backups.</p>
      </div>

      <section class="card">
        <div class="row-between">
          <div>
            <h3>Training Profile</h3>
            <p class="muted xs" style="margin-top: 4px;">
              ${escapeHtml(DIFFICULTIES[s.level]?.label || s.level)} • ${s.preferredDays.length} days/wk (${s.preferredDays.map((d) => DAY_NAMES[d]).join(', ')}) • ${s.durationMin} min • ${escapeHtml(SPLIT_LABELS[effectiveSplit])}
            </p>
          </div>
          <button type="button" class="btn btn-sm btn-primary" data-action="edit-profile">Edit Plan</button>
        </div>
      </section>

      <section class="card">
        <div class="row-between">
          <div>
            <h3>Auto-Progressive Jogging</h3>
            <p class="muted xs" style="margin-top: 4px;">
              ${s.running?.enabled
                ? `Active • ${RUNNING_LEVELS[s.running.level]?.label} • ${s.running.daysPerWeek}×/wk • Stage ${s.running.currentStage}`
                : 'Disabled — enable to auto-schedule gradually increasing jogs.'}
            </p>
          </div>
          <button type="button" class="btn btn-sm btn-secondary" data-action="open-running-modal">Configure</button>
        </div>
      </section>

      <section class="card">
        <h3>App Preferences</h3>
        <div class="pref-list">
          <div class="pref-row">
            <div>
              <strong>Light Theme</strong>
              <p class="muted xs">Switch between Dark Slate and crisp Light mode.</p>
            </div>
            <label class="switch">
              <input type="checkbox" data-pref="themeLight" ${s.theme === 'light' ? 'checked' : ''}>
              <span class="slider"></span>
            </label>
          </div>
          <div class="pref-row">
            <div>
              <strong>Audio Countdown Cues</strong>
              <p class="muted xs">Offline Web Audio chimes for timers &amp; run intervals.</p>
            </div>
            <label class="switch">
              <input type="checkbox" data-pref="soundEnabled" ${s.soundEnabled ? 'checked' : ''}>
              <span class="slider"></span>
            </label>
          </div>
          <div class="pref-row">
            <div>
              <strong>Vibration Haptics</strong>
              <p class="muted xs">Gentle vibration alerts on supported phones.</p>
            </div>
            <label class="switch">
              <input type="checkbox" data-pref="vibrationEnabled" ${s.vibrationEnabled ? 'checked' : ''}>
              <span class="slider"></span>
            </label>
          </div>
          <div class="pref-row">
            <div>
              <strong>Auto-Start Rest Timer</strong>
              <p class="muted xs">Automatically count down recommended rest between sets.</p>
            </div>
            <label class="switch">
              <input type="checkbox" data-pref="autoRestTimer" ${s.autoRestTimer ? 'checked' : ''}>
              <span class="slider"></span>
            </label>
          </div>
          <div class="pref-row">
            <div>
              <strong>Include Warm-up &amp; Cool-down</strong>
              <p class="muted xs">Guided dynamic mobility before &amp; stretches after workouts.</p>
            </div>
            <label class="switch">
              <input type="checkbox" data-pref="includeWarmupCooldown" ${s.includeWarmupCooldown ? 'checked' : ''}>
              <span class="slider"></span>
            </label>
          </div>
        </div>
      </section>

      <section class="card">
        <h3>Backup &amp; Portability</h3>
        <p class="muted xs" style="margin-top: 4px;">All data stays 100% locally on your device. Export JSON anytime to back up or move phones.</p>
        <div class="btn-row" style="margin-top: 12px;">
          <button type="button" class="btn btn-secondary flex-1" data-action="export-json">Export JSON</button>
          <label class="btn btn-secondary flex-1 file-btn">
            Import JSON
            <input type="file" id="import-json-input" accept="application/json,.json" hidden>
          </label>
        </div>
      </section>

      <section class="card">
        <h3>Install &amp; Offline Mode</h3>
        <p class="muted xs" style="margin-top: 4px;">CalisFlow works 100% offline with zero external servers. Install it to your Home Screen for full-screen native feel.</p>
        <div class="btn-row" style="margin-top: 12px;">
          ${canInstall ? `<button type="button" class="btn btn-primary" data-action="install-pwa">Install App</button>` : `<span class="pill pill-success">✓ Offline-Ready PWA</span>`}
          <button type="button" class="btn btn-ghost btn-sm" data-action="simulate-missed">Demo Missed Workout</button>
        </div>
        <p class="muted xs" style="margin-top: 8px;">On iPhone/iPad Safari: tap Share → <strong>Add to Home Screen</strong>.</p>
      </section>

      <section class="card card-danger-soft">
        <div class="row-between">
          <div>
            <strong>Reset All Local Data</strong>
            <p class="muted xs">Clears your plan, progress, and restarts onboarding.</p>
          </div>
          <button type="button" class="btn btn-sm btn-danger" data-action="reset-all">Reset</button>
        </div>
      </section>
    </div>
  `;
}

// =========================================================================
// MODALS (DAY EDITOR, EXERCISE DETAIL, RUNNING CONFIG, QUICK LOG RUN)
// =========================================================================

export function renderExerciseModal(exerciseId) {
  const ex = getExerciseById(exerciseId);
  if (!ex) return '';
  const chain = getProgressionChain(exerciseId);

  return `
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="${escapeHtml(ex.name)}">
      <div class="modal-head">
        <div>
          <span class="pill pill-subtle">${escapeHtml(CATEGORIES[ex.category]?.label || ex.category)} • ${escapeHtml(ex.surface)} Only</span>
          <h2 style="margin-top: 6px;">${escapeHtml(ex.name)}</h2>
        </div>
        <button type="button" class="icon-close-btn" data-action="close-modal" aria-label="Close">✕</button>
      </div>

      <div class="modal-body">
        <div class="meta-chips">
          <span class="chip">${escapeHtml(DIFFICULTIES[ex.difficulty]?.label || ex.difficulty)}</span>
          <span class="chip">${escapeHtml(ex.muscleGroup)}</span>
          <span class="chip">${ex.type === 'timer' ? `${ex.defaultSets} × ${ex.defaultDuration}s` : `${ex.defaultSets} × ${ex.defaultReps} reps`}</span>
          <span class="chip">Rest ${ex.restSeconds}s</span>
        </div>

        <div class="modal-section">
          <h4>Form Cues</h4>
          <ul class="cues-list">
            ${ex.formCues.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
          </ul>
          <p class="breathing-cue"><strong>Breathing:</strong> ${escapeHtml(ex.breathing)}</p>
        </div>

        ${chain.length > 1 ? `
          <div class="modal-section">
            <h4>Zero-Equipment Progression Ladder</h4>
            <div class="ladder-list">
              ${chain.map((stepEx, idx) => `
                <button type="button" class="ladder-item ${stepEx.id === ex.id ? 'current' : ''}" data-action="inspect-exercise" data-ex-id="${stepEx.id}">
                  <span class="ladder-num">${idx + 1}</span>
                  <div class="flex-1">
                    <strong>${escapeHtml(stepEx.name)}</strong>
                    <span class="muted xs"> • ${escapeHtml(DIFFICULTIES[stepEx.difficulty]?.label)}</span>
                  </div>
                  ${stepEx.id === ex.id ? '<span class="pill pill-success">Current</span>' : '<span class="muted xs">View →</span>'}
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

export function renderDayEditorModal({ week, dayIdx, replacingItemIdx = null }) {
  const day = week.days[dayIdx];
  const meta = STATUS_META[day.status] || STATUS_META.rest;
  const isCompleted = day.status === 'completed';

  let replaceDrawer = '';
  if (replacingItemIdx !== null && day.session?.exercises?.[replacingItemIdx]) {
    const currentId = day.session.exercises[replacingItemIdx].exerciseId;
    const alts = getAlternatives(currentId);
    replaceDrawer = `
      <div class="replace-box">
        <div class="row-between">
          <strong>Choose Same-Muscle Alternative</strong>
          <button type="button" class="btn btn-xs btn-ghost" data-action="cancel-replace" data-week="${week.weekStart}" data-day-idx="${dayIdx}">Cancel</button>
        </div>
        <div class="alt-list">
          ${alts.map((alt) => `
            <button type="button" class="alt-item" data-action="confirm-replace" data-week="${week.weekStart}" data-day-idx="${dayIdx}" data-item-idx="${replacingItemIdx}" data-new-ex="${alt.id}">
              <div>
                <strong>${escapeHtml(alt.name)}</strong>
                <div class="muted xs">${escapeHtml(DIFFICULTIES[alt.difficulty]?.label)} • ${escapeHtml(alt.surface)} • ${alt.type === 'timer' ? `${alt.defaultDuration}s` : `${alt.defaultReps} reps`}</div>
              </div>
              <span class="pill pill-info">Select</span>
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }

  return `
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Edit ${DAY_NAMES_FULL[dayIdx]}">
      <div class="modal-head">
        <div>
          <span class="pill pill-${meta.tone}">${escapeHtml(meta.label)}</span>
          <h2 style="margin-top: 6px;">${DAY_NAMES_FULL[dayIdx]} • ${escapeHtml(formatShortDate(day.date))}</h2>
        </div>
        <button type="button" class="icon-close-btn" data-action="close-modal" aria-label="Close">✕</button>
      </div>

      <div class="modal-body">
        ${!isCompleted ? `
          <div class="modal-section">
            <label class="field-label">Day Focus</label>
            <div class="chip-scroll">
              ${[
                { id: 'rest', label: 'Rest Day' },
                { id: 'active_recovery', label: 'Active Recovery' },
                { id: 'full_body_a', label: 'Full Body' },
                { id: 'upper', label: 'Upper' },
                { id: 'lower', label: 'Lower' },
                { id: 'push', label: 'Push' },
                { id: 'pull', label: 'Pull' },
                { id: 'legs', label: 'Legs' }
              ].map((m) => {
                const active = (day.status === 'rest' && m.id === 'rest')
                  || (day.status === 'active_recovery' && m.id === 'active_recovery')
                  || (day.session?.focus === m.id || day.session?.templateKey === m.id);
                return `
                  <button type="button" class="filter-chip ${active ? 'active' : ''}" data-action="set-day-mode" data-week="${week.weekStart}" data-day-idx="${dayIdx}" data-mode="${m.id}">
                    ${m.label}
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}

        ${replaceDrawer}

        ${day.session ? `
          <div class="modal-section">
            <div class="row-between">
              <h4>${escapeHtml(day.session.title)}</h4>
              <span class="muted xs">~${day.session.estimatedMinutes} min</span>
            </div>
            <div class="editor-ex-list">
              ${day.session.exercises.map((item, idx) => {
                const ex = getExerciseById(item.exerciseId);
                const isTimer = ex?.type === 'timer' || item.duration !== null;
                return `
                  <div class="editor-ex-row">
                    <div class="row-between">
                      <div>
                        <strong>${escapeHtml(ex?.name || item.exerciseId)}</strong>
                        <div class="muted xs">${escapeHtml(ex?.muscleGroup || '')} • ${escapeHtml(ex?.surface || 'Floor')}</div>
                      </div>
                      ${!isCompleted && day.session.focus !== 'active_recovery' ? `
                        <button type="button" class="btn btn-xs btn-ghost" data-action="open-replace" data-week="${week.weekStart}" data-day-idx="${dayIdx}" data-item-idx="${idx}">Swap</button>
                      ` : ''}
                    </div>
                    ${!isCompleted ? `
                      <div class="rx-controls">
                        <label class="rx-field">
                          <span>Sets</span>
                          <input type="number" min="1" max="8" value="${item.sets}" data-rx-edit="sets" data-week="${week.weekStart}" data-day-idx="${dayIdx}" data-item-idx="${idx}">
                        </label>
                        <label class="rx-field">
                          <span>${isTimer ? 'Sec' : 'Reps'}</span>
                          <input type="number" min="1" max="300" value="${isTimer ? item.duration : item.reps}" data-rx-edit="${isTimer ? 'duration' : 'reps'}" data-week="${week.weekStart}" data-day-idx="${dayIdx}" data-item-idx="${idx}">
                        </label>
                        <label class="rx-field">
                          <span>Rest (s)</span>
                          <input type="number" min="15" max="300" step="15" value="${item.restSeconds}" data-rx-edit="restSeconds" data-week="${week.weekStart}" data-day-idx="${dayIdx}" data-item-idx="${idx}">
                        </label>
                      </div>
                    ` : `<div class="muted xs" style="margin-top: 4px;">${escapeHtml(formatPrescriptionText(item))} • Rest ${item.restSeconds}s</div>`}
                  </div>
                `;
              }).join('')}
            </div>

            ${!isCompleted ? `
              <button type="button" class="btn btn-primary btn-block" style="margin-top: 14px;" data-action="start-workout" data-date="${day.date}">▶ Start This Workout</button>
            ` : ''}
          </div>
        ` : `<p class="muted small" style="margin-top: 8px;">Scheduled as a full Rest Day. Tap a focus above to add a workout.</p>`}

        ${day.run?.prescription ? `
          <div class="modal-section">
            <div class="day-run-strip ${day.run.status === 'completed' ? 'done' : ''}">
              <div>
                <span class="run-strip-badge">🏃 Auto-Jog • Stage ${day.run.prescription.stage}</span>
                <div class="small" style="margin-top: 4px;"><strong>${escapeHtml(day.run.prescription.title)}</strong></div>
                <div class="muted xs">${escapeHtml(day.run.prescription.summary)}</div>
              </div>
              ${day.run.status === 'planned' ? `
                <button type="button" class="btn btn-sm btn-primary" data-action="start-run" data-date="${day.date}">Start Run</button>
              ` : ''}
            </div>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

export function renderRunningConfigModal(runningSettings) {
  const preview = getNextProgressionPreview(runningSettings);
  return `
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Auto-Progressive Jogging Planner">
      <div class="modal-head">
        <div>
          <span class="pill pill-info">Automatic Progression</span>
          <h2 style="margin-top: 6px;">Jogging Planner</h2>
        </div>
        <button type="button" class="icon-close-btn" data-action="close-modal" aria-label="Close">✕</button>
      </div>

      <div class="modal-body">
        <div class="pref-row" style="padding-top: 0;">
          <div>
            <strong>Enable Auto-Jogging Plan</strong>
            <p class="muted xs">Automatically places runs on non-leg-heavy days and gently increases volume each stage with cutback recovery weeks every 4th stage.</p>
          </div>
          <label class="switch">
            <input type="checkbox" id="modal-run-enabled" ${runningSettings.enabled ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
        </div>

        <div id="modal-run-fields" style="${runningSettings.enabled ? '' : 'opacity: 0.45; pointer-events: none;'}">
          <div class="field-group" style="margin-top: 14px;">
            <label class="field-label">Starting Track</label>
            <div class="choice-stack compact">
              ${Object.values(RUNNING_LEVELS).map((rl) => `
                <button type="button" class="choice-card compact ${runningSettings.level === rl.id ? 'selected' : ''}" data-modal-run-level="${rl.id}">
                  <div class="choice-head">
                    <strong>${rl.label}</strong>
                    <span class="choice-check">${runningSettings.level === rl.id ? '✓' : ''}</span>
                  </div>
                  <p class="muted xs">${rl.summary}</p>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="field-group">
            <label class="field-label">Runs per Week</label>
            <div class="segmented-row">
              ${[1, 2, 3].map((n) => `
                <button type="button" class="seg-btn ${Number(runningSettings.daysPerWeek) === n ? 'active' : ''}" data-modal-run-days="${n}">${n}× / week</button>
              `).join('')}
            </div>
          </div>

          <div class="field-group">
            <label class="field-label">Current Progression Stage (Auto-Managed)</label>
            <div class="row-between card-subtle-box">
              <div>
                <strong>Stage ${runningSettings.currentStage}</strong>
                <div class="muted xs">${escapeHtml(preview.currentSummary)}</div>
                <div class="muted xs">Next auto-step: ${escapeHtml(preview.nextSummary)}</div>
              </div>
              <div class="stage-steppers">
                <button type="button" class="btn btn-xs btn-ghost" data-modal-stage-delta="-1" ${runningSettings.currentStage <= 1 ? 'disabled' : ''}>−</button>
                <button type="button" class="btn btn-xs btn-ghost" data-modal-stage-delta="1">+</button>
              </div>
            </div>
          </div>
        </div>

        <button type="button" class="btn btn-primary btn-block" style="margin-top: 16px;" id="btn-save-running-cfg">Save Jogging Plan</button>
      </div>
    </div>
  `;
}

export function renderTodayRescheduleModal(analysis) {
  if (!analysis) return '';
  return `
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Reschedule today's workout">
      <div class="modal-head">
        <div>
          <span class="pill pill-purple">Adaptive Rescheduler</span>
          <h2 style="margin-top: 6px;">${escapeHtml(analysis.headline)}</h2>
        </div>
        <button type="button" class="icon-close-btn" data-action="close-modal" aria-label="Close">✕</button>
      </div>
      <div class="modal-body">
        <p class="muted small">${escapeHtml(analysis.subtext)}</p>
        <div class="adaptive-options" style="margin-top: 4px;">
          ${analysis.options.map((opt) => `
            <button type="button" class="adaptive-opt-btn ${opt.recommended ? 'recommended' : ''}" data-action="apply-today-reschedule" data-date="${analysis.sourceDate}" data-option="${opt.id}">
              <div class="row-between">
                <strong>${escapeHtml(opt.title)}</strong>
                <span class="pill ${opt.recommended ? 'pill-success' : 'pill-subtle'}">${escapeHtml(opt.badge)}</span>
              </div>
              <p class="muted small">${escapeHtml(opt.description)}</p>
            </button>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

export function renderQuickLogRunModal(dateStr, prescription) {
  return `
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Quick Log Run">
      <div class="modal-head">
        <div>
          <span class="pill pill-info">Stage ${prescription.stage}</span>
          <h2 style="margin-top: 6px;">Quick Log Run</h2>
        </div>
        <button type="button" class="icon-close-btn" data-action="close-modal" aria-label="Close">✕</button>
      </div>
      <div class="modal-body">
        <p class="muted small">${escapeHtml(prescription.title)} • ${escapeHtml(prescription.summary)}</p>
        <div class="field-group" style="margin-top: 12px;">
          <label class="field-label" for="ql-min">Duration (minutes)</label>
          <input id="ql-min" type="number" min="5" max="180" class="input" value="${prescription.totalMinutes}">
        </div>
        <div class="field-group">
          <label class="field-label" for="ql-km">Distance (km)</label>
          <input id="ql-km" type="number" step="0.1" min="0.5" max="50" class="input" value="${prescription.estimatedKm}">
        </div>
        <div class="field-group">
          <label class="field-label">Effort (RPE 1–5)</label>
          <p class="muted xs" style="margin-bottom: 8px;">RPE 1–4 auto-advances your plan; RPE 5 holds this stage 1 extra run for joint safety.</p>
          <div class="rpe-row">
            ${[1, 2, 3, 4, 5].map((v) => `
              <button type="button" class="rpe-btn ${v === 3 ? 'active' : ''}" data-ql-rpe="${v}"><strong>${v}</strong></button>
            `).join('')}
          </div>
        </div>
        <button type="button" class="btn btn-primary btn-block" style="margin-top: 16px;" id="btn-confirm-quick-run" data-date="${dateStr}">Save Run &amp; Auto-Progress</button>
      </div>
    </div>
  `;
}
