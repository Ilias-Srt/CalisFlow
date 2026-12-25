/**
 * Active Workout Player & Guided Progressive Jogging Timer
 * Features structured rest timers, hold timers, inline progression swaps,
 * Web Audio + haptic cues, and Screen Wake Lock support.
 */

import { getExerciseById } from './exercises.js';
import { triggerCue, unlockAudio } from './audio.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatClock(totalSec) {
  const sec = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

async function acquireWakeLock() {
  try {
    if ('wakeLock' in navigator) {
      return await navigator.wakeLock.request('screen');
    }
  } catch {
    // Gracefully unsupported or denied
  }
  return null;
}

function releaseWakeLock(lock) {
  try {
    if (lock) lock.release();
  } catch {
    // Ignore
  }
}

function renderRingSvg(progress, centerText, subText, accentClass = '') {
  const r = 82;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, progress));
  const offset = c * (1 - clamped);
  return `
    <div class="timer-ring-wrap ${accentClass}">
      <svg class="timer-ring" viewBox="0 0 200 200" aria-hidden="true">
        <circle class="timer-ring-track" cx="100" cy="100" r="${r}" />
        <circle class="timer-ring-fill" cx="100" cy="100" r="${r}"
          stroke-dasharray="${c.toFixed(2)}"
          stroke-dashoffset="${offset.toFixed(2)}" />
      </svg>
      <div class="timer-ring-center">
        <div class="timer-ring-value">${escapeHtml(centerText)}</div>
        <div class="timer-ring-sub">${escapeHtml(subText)}</div>
      </div>
    </div>
  `;
}

// =========================================================================
// CALISTHENICS GUIDED WORKOUT PLAYER
// =========================================================================

export function launchWorkoutPlayer({ rootEl, session, dateStr, settings, onComplete, onCancel }) {
  unlockAudio();
  const queue = [];

  const includeWC = settings.includeWarmupCooldown !== false && session.focus !== 'active_recovery';
  if (includeWC && Array.isArray(session.warmup)) {
    session.warmup.forEach((item) => queue.push({ ...item, phase: 'Warm-up' }));
  }
  (session.exercises || []).forEach((item) =>
    queue.push({ ...item, phase: session.focus === 'active_recovery' ? 'Mobility Flow' : 'Main Workout' })
  );
  if (includeWC && Array.isArray(session.cooldown)) {
    session.cooldown.forEach((item) => queue.push({ ...item, phase: 'Cool-down' }));
  }

  if (queue.length === 0) {
    onCancel?.();
    return;
  }

  let wakeLock = null;
  acquireWakeLock().then((wl) => { wakeLock = wl; });

  const startedAt = Date.now();
  let itemIdx = 0;
  let setNum = 1;
  let mode = 'work'; // 'work' | 'prep' | 'hold' | 'rest' | 'summary'
  let timerTotal = 0;
  let timerRemaining = 0;
  let timerPaused = false;
  let intervalId = null;
  let showCues = true;
  let actualReps = 0;
  let selectedFeedback = 'just_right'; // 'too_easy' | 'just_right' | 'too_hard'
  let sessionNotes = '';

  const stats = { totalSets: 0, totalReps: 0, totalHoldSec: 0 };
  const performedMap = new Map(); // exerciseId -> { exerciseId, repsList: [], durList: [] }

  function currentItem() {
    return queue[itemIdx];
  }

  function currentExercise() {
    return getExerciseById(currentItem()?.exerciseId);
  }

  function syncRepsDefault() {
    const item = currentItem();
    const ex = currentExercise();
    actualReps = item?.reps || ex?.defaultReps || 10;
  }

  syncRepsDefault();

  function stopTimer() {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }

  function startCountdown(seconds, onTickDone) {
    stopTimer();
    timerTotal = Math.max(1, Math.round(seconds));
    timerRemaining = timerTotal;
    timerPaused = false;
    intervalId = setInterval(() => {
      if (timerPaused) return;
      timerRemaining -= 1;
      if (timerRemaining > 0 && timerRemaining <= 3) {
        triggerCue('tick', settings);
      }
      if (timerRemaining <= 0) {
        stopTimer();
        onTickDone();
      } else {
        render();
      }
    }, 1000);
    render();
  }

  function advanceAfterRest() {
    const item = currentItem();
    if (setNum < item.sets) {
      setNum += 1;
    } else if (itemIdx < queue.length - 1) {
      itemIdx += 1;
      setNum = 1;
    } else {
      finishIntoSummary();
      return;
    }
    mode = 'work';
    syncRepsDefault();
    render();
  }

  function completeCurrentSet() {
    const item = currentItem();
    const ex = currentExercise();
    stats.totalSets += 1;
    if (ex) {
      if (!performedMap.has(ex.id)) {
        performedMap.set(ex.id, { exerciseId: ex.id, repsList: [], durList: [] });
      }
      const rec = performedMap.get(ex.id);
      if (ex.type === 'timer') {
        const held = item.duration || ex.defaultDuration || 30;
        stats.totalHoldSec += held;
        rec.durList.push(held);
      } else {
        stats.totalReps += actualReps;
        rec.repsList.push(actualReps);
      }
    }

    const isLastOverall = itemIdx === queue.length - 1 && setNum >= item.sets;
    if (isLastOverall) {
      finishIntoSummary();
      return;
    }

    const restSec = item.restSeconds || ex?.restSeconds || 60;
    if (settings.autoRestTimer !== false && restSec > 0) {
      mode = 'rest';
      triggerCue('tick', settings);
      startCountdown(restSec, () => {
        triggerCue('rest_done', settings);
        advanceAfterRest();
      });
    } else {
      advanceAfterRest();
    }
  }

  function startHoldFlow() {
    const item = currentItem();
    const ex = currentExercise();
    const holdDuration = item.duration || ex?.defaultDuration || 30;

    mode = 'prep';
    triggerCue('tick', settings);
    startCountdown(3, () => {
      mode = 'hold';
      triggerCue('go', settings);
      startCountdown(holdDuration, () => {
        triggerCue('rest_done', settings);
        completeCurrentSet();
      });
    });
  }

  function finishIntoSummary() {
    stopTimer();
    mode = 'summary';
    triggerCue('complete', settings);
    render();
  }

  function cleanupAndClose(callback) {
    stopTimer();
    releaseWakeLock(wakeLock);
    rootEl.hidden = true;
    rootEl.innerHTML = '';
    callback?.();
  }

  function swapInlineProgression(newExId) {
    const newEx = getExerciseById(newExId);
    if (!newEx) return;
    stopTimer();
    const item = currentItem();
    item.exerciseId = newEx.id;
    item.reps = newEx.type === 'reps' ? (item.reps || newEx.defaultReps) : null;
    item.duration = newEx.type === 'timer' ? (item.duration || newEx.defaultDuration) : null;
    item.restSeconds = newEx.restSeconds;
    mode = 'work';
    syncRepsDefault();
    render();
  }

  function nextUpPreview() {
    const item = currentItem();
    if (setNum < item.sets) {
      const ex = currentExercise();
      return `Set ${setNum + 1} of ${item.sets} • ${ex?.name || ''}`;
    }
    const nextItem = queue[itemIdx + 1];
    if (!nextItem) return 'Final stretch!';
    const nextEx = getExerciseById(nextItem.exerciseId);
    return `Next: ${nextEx?.name || ''} (${nextItem.phase})`;
  }

  function render() {
    const elapsedSec = Math.round((Date.now() - startedAt) / 1000);
    const totalStepCount = queue.reduce((s, q) => s + q.sets, 0);
    const completedBefore = queue.slice(0, itemIdx).reduce((s, q) => s + q.sets, 0) + (setNum - 1);
    const pct = Math.min(100, Math.round((completedBefore / Math.max(1, totalStepCount)) * 100));

    if (mode === 'summary') {
      const feedbackOptions = [
        { val: 'too_easy', title: 'Too Easy', sub: '+1–2 reps / +5s next time' },
        { val: 'just_right', title: 'Just Right', sub: 'Keep steady target' },
        { val: 'too_hard', title: 'Too Hard', sub: 'Ease slightly next time' }
      ];
      rootEl.innerHTML = `
        <div class="player-shell">
          <div class="player-topbar">
            <span class="pill pill-success">Session Complete</span>
            <span class="muted">${formatClock(elapsedSec)}</span>
          </div>
          <div class="player-body summary-body">
            <div class="celebrate-badge">✓</div>
            <h2 class="player-title">Strong Work!</h2>
            <p class="muted">${escapeHtml(session.title)}</p>

            <div class="stat-grid-3">
              <div class="mini-stat">
                <span class="mini-stat-val">${formatClock(elapsedSec)}</span>
                <span class="mini-stat-lbl">Duration</span>
              </div>
              <div class="mini-stat">
                <span class="mini-stat-val">${stats.totalSets}</span>
                <span class="mini-stat-lbl">Sets Done</span>
              </div>
              <div class="mini-stat">
                <span class="mini-stat-val">${stats.totalReps > 0 ? stats.totalReps : `${stats.totalHoldSec}s`}</span>
                <span class="mini-stat-lbl">${stats.totalReps > 0 ? 'Total Reps' : 'Hold Time'}</span>
              </div>
            </div>

            <div class="card" style="width: 100%; text-align: left;">
              <label class="field-label">How did this session feel? (Auto-adjusts next workout)</label>
              <div class="feedback-grid-3">
                ${feedbackOptions.map((o) => `
                  <button type="button" class="feedback-btn ${selectedFeedback === o.val ? 'active' : ''}" data-feedback="${o.val}">
                    <strong>${o.title}</strong>
                    <span>${o.sub}</span>
                  </button>
                `).join('')}
              </div>
              <label class="field-label" for="player-notes" style="margin-top: 14px;">Notes (optional)</label>
              <textarea id="player-notes" class="input" rows="2" placeholder="Felt strong on push-ups, solid control...">${escapeHtml(sessionNotes)}</textarea>
            </div>
          </div>
          <div class="player-footer">
            <button type="button" class="btn btn-primary btn-lg btn-block" id="btn-save-workout">Save &amp; Finish</button>
          </div>
        </div>
      `;

      rootEl.querySelectorAll('[data-feedback]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedFeedback = btn.dataset.feedback;
          render();
        });
      });
      const notesEl = rootEl.querySelector('#player-notes');
      notesEl?.addEventListener('input', (e) => { sessionNotes = e.target.value; });
      rootEl.querySelector('#btn-save-workout')?.addEventListener('click', () => {
        const finalDuration = Math.max(60, Math.round((Date.now() - startedAt) / 1000));
        const performedExercises = [...performedMap.values()].map((rec) => ({
          exerciseId: rec.exerciseId,
          avgReps: rec.repsList.length ? Math.round(rec.repsList.reduce((a, b) => a + b, 0) / rec.repsList.length) : null,
          avgDuration: rec.durList.length ? Math.round(rec.durList.reduce((a, b) => a + b, 0) / rec.durList.length) : null
        }));
        cleanupAndClose(() => {
          onComplete?.({
            dateStr,
            title: session.title,
            focus: session.focus,
            muscleGroups: session.muscleGroups,
            durationSec: finalDuration,
            totalSets: stats.totalSets,
            totalReps: stats.totalReps,
            totalHoldSec: stats.totalHoldSec,
            feedback: selectedFeedback,
            performedExercises,
            notes: sessionNotes.trim()
          });
        });
      });
      return;
    }

    const item = currentItem();
    const ex = currentExercise();
    const easier = ex?.easierId ? getExerciseById(ex.easierId) : null;
    const harder = ex?.harderId ? getExerciseById(ex.harderId) : null;

    let mainBlock = '';
    if (mode === 'rest') {
      mainBlock = `
        <div class="player-stage rest-stage">
          <span class="pill pill-amber">Structured Rest</span>
          ${renderRingSvg(timerRemaining / Math.max(1, timerTotal), formatClock(timerRemaining), timerPaused ? 'Paused' : 'Recover & Breathe', 'ring-amber')}
          <p class="next-preview">${escapeHtml(nextUpPreview())}</p>
          <div class="timer-controls">
            <button type="button" class="btn btn-ghost" id="btn-rest-minus">-15s</button>
            <button type="button" class="btn btn-secondary" id="btn-timer-pause">${timerPaused ? 'Resume' : 'Pause'}</button>
            <button type="button" class="btn btn-ghost" id="btn-rest-plus">+15s</button>
          </div>
          <button type="button" class="btn btn-primary btn-block" id="btn-skip-rest" style="margin-top: 14px;">Skip Rest &amp; Start Set</button>
        </div>
      `;
    } else if (mode === 'prep') {
      mainBlock = `
        <div class="player-stage">
          <span class="pill pill-info">Get Into Position</span>
          ${renderRingSvg(timerRemaining / 3, String(timerRemaining), 'Starting Hold...', 'ring-info')}
          <p class="muted">${escapeHtml(ex?.formCues?.[0] || '')}</p>
        </div>
      `;
    } else if (mode === 'hold') {
      mainBlock = `
        <div class="player-stage">
          <span class="pill pill-success">Active Hold • Set ${setNum}/${item.sets}</span>
          ${renderRingSvg(timerRemaining / Math.max(1, timerTotal), formatClock(timerRemaining), timerPaused ? 'Paused' : 'Stay Controlled', 'ring-emerald')}
          <p class="muted">${escapeHtml(ex?.breathing || '')}</p>
          <div class="timer-controls">
            <button type="button" class="btn btn-secondary" id="btn-timer-pause">${timerPaused ? 'Resume' : 'Pause'}</button>
            <button type="button" class="btn btn-primary" id="btn-finish-hold">Finish Set Early</button>
          </div>
        </div>
      `;
    } else {
      // Work mode (ready for reps or hold)
      const isTimerEx = ex?.type === 'timer';
      mainBlock = `
        <div class="player-stage">
          <div class="set-dots" aria-label="Set progress">
            ${Array.from({ length: item.sets }, (_, i) => `
              <span class="set-dot ${i + 1 < setNum ? 'done' : i + 1 === setNum ? 'current' : ''}"></span>
            `).join('')}
          </div>
          <div class="set-counter-label">Set <strong>${setNum}</strong> of ${item.sets}</div>

          ${isTimerEx ? `
            <div class="prescription-hero">
              <span class="hero-number">${item.duration || ex.defaultDuration}s</span>
              <span class="hero-unit">Target Hold</span>
            </div>
            <button type="button" class="btn btn-primary btn-lg btn-block" id="btn-start-hold">Start ${item.duration || ex.defaultDuration}s Timer</button>
          ` : `
            <div class="rep-adjuster">
              <button type="button" class="icon-circle-btn" id="btn-rep-minus" aria-label="Decrease reps">−</button>
              <div class="prescription-hero">
                <span class="hero-number">${actualReps}</span>
                <span class="hero-unit">Reps (Target: ${item.reps || ex.defaultReps})</span>
              </div>
              <button type="button" class="icon-circle-btn" id="btn-rep-plus" aria-label="Increase reps">+</button>
            </div>
            <button type="button" class="btn btn-primary btn-lg btn-block" id="btn-done-set">Complete Set ${setNum}</button>
          `}

          <div class="inline-actions-row">
            ${easier ? `<button type="button" class="btn btn-sm btn-ghost" data-swap="${easier.id}">↓ Easier: ${escapeHtml(easier.name)}</button>` : ''}
            ${harder ? `<button type="button" class="btn btn-sm btn-ghost" data-swap="${harder.id}">↑ Harder: ${escapeHtml(harder.name)}</button>` : ''}
          </div>
        </div>
      `;
    }

    rootEl.innerHTML = `
      <div class="player-shell">
        <div class="player-topbar">
          <button type="button" class="btn btn-sm btn-ghost" id="btn-exit-player">✕ Exit</button>
          <span class="pill pill-subtle">${escapeHtml(item.phase)} • ${itemIdx + 1}/${queue.length}</span>
          <button type="button" class="btn btn-sm btn-ghost" id="btn-skip-ex">Skip ⏭</button>
        </div>
        <div class="progress-bar-slim"><div class="progress-bar-fill" style="width:${pct}%"></div></div>

        <div class="player-body">
          <div class="player-ex-header">
            <h2 class="player-title">${escapeHtml(ex?.name || 'Exercise')}</h2>
            <div class="meta-chips">
              <span class="chip">${escapeHtml(ex?.surface || 'Floor')} Only</span>
              <span class="chip">${escapeHtml(ex?.muscleGroup || '')}</span>
              <span class="chip">Rest ${item.restSeconds}s</span>
            </div>
          </div>

          ${mainBlock}

          <div class="card cues-card">
            <button type="button" class="cues-toggle" id="btn-toggle-cues">
              <span>Form Cues &amp; Breathing</span>
              <span>${showCues ? '▲' : '▼'}</span>
            </button>
            ${showCues ? `
              <ul class="cues-list">
                ${(ex?.formCues || []).map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
              </ul>
              ${ex?.breathing ? `<p class="breathing-cue"><strong>Breathing:</strong> ${escapeHtml(ex.breathing)}</p>` : ''}
            ` : ''}
          </div>
        </div>
      </div>
    `;

    // Event bindings
    rootEl.querySelector('#btn-exit-player')?.addEventListener('click', () => {
      if (stats.totalSets === 0 || window.confirm('Leave this workout? Unsaved sets will be discarded.')) {
        cleanupAndClose(onCancel);
      }
    });
    rootEl.querySelector('#btn-skip-ex')?.addEventListener('click', () => {
      stopTimer();
      if (itemIdx < queue.length - 1) {
        itemIdx += 1;
        setNum = 1;
        mode = 'work';
        syncRepsDefault();
        render();
      } else {
        finishIntoSummary();
      }
    });
    rootEl.querySelector('#btn-toggle-cues')?.addEventListener('click', () => {
      showCues = !showCues;
      render();
    });
    rootEl.querySelector('#btn-rep-minus')?.addEventListener('click', () => {
      actualReps = Math.max(1, actualReps - 1);
      render();
    });
    rootEl.querySelector('#btn-rep-plus')?.addEventListener('click', () => {
      actualReps = Math.min(100, actualReps + 1);
      render();
    });
    rootEl.querySelector('#btn-done-set')?.addEventListener('click', completeCurrentSet);
    rootEl.querySelector('#btn-start-hold')?.addEventListener('click', startHoldFlow);
    rootEl.querySelector('#btn-finish-hold')?.addEventListener('click', () => {
      stopTimer();
      completeCurrentSet();
    });
    rootEl.querySelector('#btn-timer-pause')?.addEventListener('click', () => {
      timerPaused = !timerPaused;
      render();
    });
    rootEl.querySelector('#btn-rest-minus')?.addEventListener('click', () => {
      timerRemaining = Math.max(5, timerRemaining - 15);
      render();
    });
    rootEl.querySelector('#btn-rest-plus')?.addEventListener('click', () => {
      timerRemaining += 15;
      timerTotal = Math.max(timerTotal, timerRemaining);
      render();
    });
    rootEl.querySelector('#btn-skip-rest')?.addEventListener('click', () => {
      stopTimer();
      advanceAfterRest();
    });
    rootEl.querySelectorAll('[data-swap]').forEach((btn) => {
      btn.addEventListener('click', () => swapInlineProgression(btn.dataset.swap));
    });
  }

  rootEl.hidden = false;
  render();
}

// =========================================================================
// GUIDED AUTO-PROGRESSIVE JOGGING PLAYER
// =========================================================================

export function launchRunPlayer({ rootEl, prescription, dateStr, settings, onComplete, onCancel }) {
  unlockAudio();
  const segments = prescription?.segments || [];
  if (segments.length === 0) {
    onCancel?.();
    return;
  }

  let wakeLock = null;
  acquireWakeLock().then((wl) => { wakeLock = wl; });

  const startedAt = Date.now();
  let segIdx = 0;
  let remaining = segments[0].durationSec;
  let paused = true; // Starts ready so user taps Start when stepping outside
  let finished = false;
  let intervalId = null;
  let selectedRpe = 3;
  let loggedKm = prescription.estimatedKm || 2.5;
  let notes = '';

  function stopTicker() {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }

  function startTicker() {
    stopTicker();
    paused = false;
    intervalId = setInterval(() => {
      if (paused) return;
      remaining -= 1;
      if (remaining > 0 && remaining <= 3) {
        triggerCue('tick', settings);
      }
      if (remaining <= 0) {
        if (segIdx < segments.length - 1) {
          segIdx += 1;
          remaining = segments[segIdx].durationSec;
          triggerCue('switch', settings);
          render();
        } else {
          stopTicker();
          finished = true;
          triggerCue('complete', settings);
          render();
        }
      } else {
        render();
      }
    }, 1000);
    render();
  }

  function cleanupAndClose(cb) {
    stopTicker();
    releaseWakeLock(wakeLock);
    rootEl.hidden = true;
    rootEl.innerHTML = '';
    cb?.();
  }

  function render() {
    const totalAllSec = segments.reduce((s, seg) => s + seg.durationSec, 0);
    const doneSec = segments.slice(0, segIdx).reduce((s, seg) => s + seg.durationSec, 0) + (segments[segIdx].durationSec - remaining);
    const overallPct = Math.min(100, Math.round((doneSec / Math.max(1, totalAllSec)) * 100));

    if (finished) {
      const rpeOptions = [
        { val: 1, label: 'Very Easy' },
        { val: 2, label: 'Easy' },
        { val: 3, label: 'Comfortable' },
        { val: 4, label: 'Hard' },
        { val: 5, label: 'Too Hard' }
      ];
      const elapsedSec = Math.max(300, Math.round((Date.now() - startedAt) / 1000));
      rootEl.innerHTML = `
        <div class="player-shell">
          <div class="player-topbar">
            <span class="pill pill-info">Run Complete</span>
            <span class="muted">Stage ${prescription.stage}</span>
          </div>
          <div class="player-body summary-body">
            <div class="celebrate-badge run-badge">🏃</div>
            <h2 class="player-title">Run Logged!</h2>
            <p class="muted">${escapeHtml(prescription.title)} • ${escapeHtml(prescription.summary)}</p>

            <div class="card">
              <label class="field-label" for="run-km-input">Distance (km, estimated)</label>
              <input id="run-km-input" type="number" step="0.1" min="0.5" max="50" class="input" value="${loggedKm}">

              <label class="field-label" style="margin-top: 14px;">How did your legs &amp; breathing feel?</label>
              <p class="muted small" style="margin-bottom: 8px;">RPE 1–4 progresses your plan automatically; RPE 5 holds this stage 1 extra run for joint safety.</p>
              <div class="rpe-row">
                ${rpeOptions.map((o) => `
                  <button type="button" class="rpe-btn ${selectedRpe === o.val ? 'active' : ''}" data-rpe="${o.val}">
                    <strong>${o.val}</strong>
                    <span>${o.label}</span>
                  </button>
                `).join('')}
              </div>

              <label class="field-label" for="run-notes" style="margin-top: 14px;">Notes (optional)</label>
              <textarea id="run-notes" class="input" rows="2" placeholder="Nice easy pace, knees felt great...">${escapeHtml(notes)}</textarea>
            </div>
          </div>
          <div class="player-footer">
            <button type="button" class="btn btn-primary btn-lg btn-block" id="btn-save-run">Save Run &amp; Auto-Update Plan</button>
          </div>
        </div>
      `;

      rootEl.querySelector('#run-km-input')?.addEventListener('input', (e) => {
        loggedKm = Number(e.target.value) || prescription.estimatedKm;
      });
      rootEl.querySelectorAll('[data-rpe]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedRpe = Number(btn.dataset.rpe);
          render();
        });
      });
      rootEl.querySelector('#run-notes')?.addEventListener('input', (e) => { notes = e.target.value; });
      rootEl.querySelector('#btn-save-run')?.addEventListener('click', () => {
        cleanupAndClose(() => {
          onComplete?.({
            dateStr,
            stage: prescription.stage,
            title: prescription.title,
            durationSec: Math.max(elapsedSec, prescription.totalMinutes * 60),
            estimatedKm: loggedKm,
            rpe: selectedRpe,
            notes: notes.trim()
          });
        });
      });
      return;
    }

    const seg = segments[segIdx];
    const nextSeg = segments[segIdx + 1];
    const ringClass = seg.type === 'jog' ? 'ring-emerald' : seg.type === 'walk' ? 'ring-info' : 'ring-amber';
    const badgeClass = seg.type === 'jog' ? 'pill-success' : seg.type === 'walk' ? 'pill-info' : 'pill-amber';
    const phaseLabel = seg.type === 'jog' ? 'JOG' : seg.type === 'walk' ? 'WALK RECOVERY' : seg.type === 'warmup' ? 'WARM-UP' : 'COOL-DOWN';

    rootEl.innerHTML = `
      <div class="player-shell">
        <div class="player-topbar">
          <button type="button" class="btn btn-sm btn-ghost" id="btn-exit-run">✕ Exit</button>
          <span class="pill pill-subtle">Stage ${prescription.stage} • ${segIdx + 1}/${segments.length}</span>
          <button type="button" class="btn btn-sm btn-ghost" id="btn-finish-run-now">Finish ✓</button>
        </div>
        <div class="progress-bar-slim"><div class="progress-bar-fill" style="width:${overallPct}%"></div></div>

        <div class="player-body">
          <div class="player-ex-header">
            <h2 class="player-title">${escapeHtml(prescription.title)}</h2>
            <p class="muted">${escapeHtml(prescription.summary)}</p>
          </div>

          <div class="player-stage">
            <span class="pill ${badgeClass}">${phaseLabel}</span>
            <h3 style="margin: 8px 0 4px;">${escapeHtml(seg.label)}</h3>
            ${renderRingSvg(remaining / Math.max(1, seg.durationSec), formatClock(remaining), paused ? 'Tap Start' : 'Audio Cues Active', ringClass)}
            <p class="muted" style="max-width: 340px; text-align: center;">${escapeHtml(seg.cue)}</p>
            ${nextSeg ? `<p class="next-preview">Up next: ${escapeHtml(nextSeg.label)} (${formatClock(nextSeg.durationSec)})</p>` : '<p class="next-preview">Final segment!</p>'}

            <div class="timer-controls">
              <button type="button" class="btn btn-ghost" id="btn-run-prev" ${segIdx === 0 ? 'disabled' : ''}>⏮ Prev</button>
              <button type="button" class="btn btn-primary btn-lg" id="btn-run-toggle">${paused ? '▶ Start' : '⏸ Pause'}</button>
              <button type="button" class="btn btn-ghost" id="btn-run-next">Next ⏭</button>
            </div>
          </div>
        </div>
      </div>
    `;

    rootEl.querySelector('#btn-exit-run')?.addEventListener('click', () => {
      if (window.confirm('Exit guided run timer?')) {
        cleanupAndClose(onCancel);
      }
    });
    rootEl.querySelector('#btn-finish-run-now')?.addEventListener('click', () => {
      stopTicker();
      finished = true;
      render();
    });
    rootEl.querySelector('#btn-run-toggle')?.addEventListener('click', () => {
      if (paused) {
        triggerCue('go', settings);
        startTicker();
      } else {
        paused = true;
        render();
      }
    });
    rootEl.querySelector('#btn-run-prev')?.addEventListener('click', () => {
      if (segIdx > 0) {
        segIdx -= 1;
        remaining = segments[segIdx].durationSec;
        render();
      }
    });
    rootEl.querySelector('#btn-run-next')?.addEventListener('click', () => {
      if (segIdx < segments.length - 1) {
        segIdx += 1;
        remaining = segments[segIdx].durationSec;
        triggerCue('switch', settings);
        render();
      } else {
        stopTicker();
        finished = true;
        triggerCue('complete', settings);
        render();
      }
    });
  }

  rootEl.hidden = false;
  render();
}
