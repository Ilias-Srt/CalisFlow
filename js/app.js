/**
 * CalisFlow Main Application Controller
 * Coordinates state, service worker registration, PWA install prompt,
 * views, modals, workout player, and auto-progressive jogging timer.
 */

import {
  loadState,
  saveState,
  clearAllState,
  exportStateToJSON,
  parseImportedJSON
} from './storage.js';
import {
  toDateString,
  addDays,
  getMondayOfWeek,
  getDayIndex,
  ensureWeeksExist,
  regenerateFuturePlan,
  syncMissedWorkouts,
  analyzeAdaptiveOptions,
  applyAdaptiveOption,
  swapWeekDays,
  replaceSessionExercise,
  updateSessionExercise,
  setDayMode,
  recordCompletedWorkout,
  syncRunningSchedule,
  completeScheduledRun
} from './scheduler.js';
import {
  renderOnboarding,
  renderTodayView,
  renderPlanView,
  renderExercisesView,
  renderProgressAndSettingsShell,
  renderProgressView,
  renderSettingsView,
  renderExerciseModal,
  renderDayEditorModal,
  renderRunningConfigModal,
  renderTodayRescheduleModal,
  renderQuickLogRunModal
} from './ui.js';
import { launchWorkoutPlayer, launchRunPlayer } from './workoutPlayer.js';

// ===================== APP STATE =====================

let state = loadState();
let activeTab = 'today'; // 'today' | 'plan' | 'exercises' | 'progress'
let progressSubTab = 'progress'; // 'progress' | 'settings'
let todayStr = toDateString();
let selectedWeekStart = getMondayOfWeek(todayStr);
let swapMode = false;
let swapFirstIdx = null;
let deferredInstallPrompt = null;

const exerciseFilters = {
  query: '',
  category: 'all',
  difficulty: 'all'
};

// DOM References
const mainView = document.getElementById('main-view');
const bottomNav = document.getElementById('bottom-nav');
const onboardingRoot = document.getElementById('onboarding-root');
const playerRoot = document.getElementById('player-root');
const modalRoot = document.getElementById('modal-root');
const toastRoot = document.getElementById('toast-root');
const offlinePill = document.getElementById('offline-pill');
const headerInstallBtn = document.getElementById('btn-header-install');

// ===================== TOAST & THEME =====================

function showToast(message, tone = 'info') {
  const el = document.createElement('div');
  el.className = `toast toast-${tone}`;
  el.textContent = message;
  toastRoot.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 260);
  }, 3400);
}

function applyTheme() {
  const theme = state.settings.theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'light' ? '#f8fafc' : '#0b0f17');
  }
}

function persistAndRender() {
  saveState(state);
  renderCurrentView();
}

// ===================== MODALS =====================

function closeModal() {
  modalRoot.hidden = true;
  modalRoot.innerHTML = '';
}

function openExerciseModal(exerciseId) {
  modalRoot.innerHTML = renderExerciseModal(exerciseId);
  modalRoot.hidden = false;
}

function openDayEditor(weekStart, dayIdx, replacingItemIdx = null) {
  const week = state.weeks[weekStart];
  if (!week) return;
  modalRoot.innerHTML = renderDayEditorModal({ week, dayIdx, replacingItemIdx });
  modalRoot.hidden = false;

  // Bind prescription numeric inputs
  modalRoot.querySelectorAll('[data-rx-edit]').forEach((input) => {
    input.addEventListener('change', () => {
      const field = input.dataset.rxEdit;
      const wStart = input.dataset.week;
      const dIdx = Number(input.dataset.dayIdx);
      const iIdx = Number(input.dataset.itemIdx);
      updateSessionExercise(state.weeks[wStart], dIdx, iIdx, { [field]: Number(input.value) });
      saveState(state);
      renderCurrentView();
    });
  });
}

function openRunningConfigModal() {
  const draft = { ...state.settings.running };

  function renderModal() {
    modalRoot.innerHTML = renderRunningConfigModal(draft);
    modalRoot.hidden = false;

    modalRoot.querySelector('#modal-run-enabled')?.addEventListener('change', (e) => {
      draft.enabled = e.target.checked;
      renderModal();
    });
    modalRoot.querySelectorAll('[data-modal-run-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.level = btn.dataset.modalRunLevel;
        renderModal();
      });
    });
    modalRoot.querySelectorAll('[data-modal-run-days]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.daysPerWeek = Number(btn.dataset.modalRunDays);
        renderModal();
      });
    });
    modalRoot.querySelectorAll('[data-modal-stage-delta]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.dataset.modalStageDelta);
        draft.currentStage = Math.max(1, Math.min(40, draft.currentStage + delta));
        draft.runsAtCurrentStage = 0;
        renderModal();
      });
    });
    modalRoot.querySelector('#btn-save-running-cfg')?.addEventListener('click', () => {
      state.settings.running = { ...draft };
      syncRunningSchedule(state, todayStr);
      closeModal();
      persistAndRender();
      showToast(
        draft.enabled
          ? `Auto-Jogging active (Stage ${draft.currentStage}, ${draft.daysPerWeek}×/week)!`
          : 'Auto-Jogging planner paused.',
        'success'
      );
    });
  }

  renderModal();
}

function openQuickLogRunModal(dateStr) {
  const weekKey = getMondayOfWeek(dateStr);
  const day = state.weeks[weekKey]?.days?.[getDayIndex(dateStr)];
  const prescription = day?.run?.prescription;
  if (!prescription) return;

  modalRoot.innerHTML = renderQuickLogRunModal(dateStr, prescription);
  modalRoot.hidden = false;

  let selectedRpe = 3;
  modalRoot.querySelectorAll('[data-ql-rpe]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedRpe = Number(btn.dataset.qlRpe);
      modalRoot.querySelectorAll('[data-ql-rpe]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  modalRoot.querySelector('#btn-confirm-quick-run')?.addEventListener('click', () => {
    const mins = Number(modalRoot.querySelector('#ql-min')?.value) || prescription.totalMinutes;
    const km = Number(modalRoot.querySelector('#ql-km')?.value) || prescription.estimatedKm;
    const res = completeScheduledRun(
      state,
      dateStr,
      { durationSec: mins * 60, estimatedKm: km, rpe: selectedRpe },
      todayStr
    );
    closeModal();
    persistAndRender();
    showToast(res.progressionNote, 'success');
  });
}

// ===================== LAUNCH PLAYERS =====================

function openTodayRescheduleModal(dateStr) {
  const analysis = analyzeAdaptiveOptions(state, todayStr, { forDateStr: dateStr });
  if (!analysis) {
    showToast('No planned workout to reschedule today.', 'info');
    return;
  }
  modalRoot.innerHTML = renderTodayRescheduleModal(analysis);
  modalRoot.hidden = false;
}

function startCalisthenicsForDate(dateStr) {
  const weekKey = getMondayOfWeek(dateStr);
  const week = state.weeks[weekKey];
  const day = week?.days?.[getDayIndex(dateStr)];
  if (!day?.session) {
    showToast('No workout scheduled for that day.', 'info');
    return;
  }
  closeModal();
  launchWorkoutPlayer({
    rootEl: playerRoot,
    session: day.session,
    dateStr,
    settings: state.settings,
    onComplete: (summary) => {
      const { progression } = recordCompletedWorkout(state, summary.dateStr, summary);
      persistAndRender();
      showToast(progression?.progressionMessage || 'Workout saved! Great consistency.', 'success');
    },
    onCancel: () => {}
  });
}

function startRunForDate(dateStr) {
  const weekKey = getMondayOfWeek(dateStr);
  const day = state.weeks[weekKey]?.days?.[getDayIndex(dateStr)];
  if (!day?.run?.prescription) {
    showToast('No run scheduled for that day.', 'info');
    return;
  }
  closeModal();
  launchRunPlayer({
    rootEl: playerRoot,
    prescription: day.run.prescription,
    dateStr,
    settings: state.settings,
    onComplete: (summary) => {
      const res = completeScheduledRun(state, summary.dateStr, summary, todayStr);
      persistAndRender();
      showToast(res.progressionNote, 'success');
    },
    onCancel: () => {}
  });
}

// ===================== MAIN VIEW RENDERING =====================

function switchTab(tab) {
  activeTab = tab;
  swapMode = false;
  swapFirstIdx = null;
  bottomNav.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  renderCurrentView();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function renderCurrentView() {
  todayStr = toDateString();
  const currentMonday = getMondayOfWeek(todayStr);
  ensureWeeksExist(state, todayStr, 3);
  syncMissedWorkouts(state, todayStr);
  state.currentMonday = currentMonday;

  const currentWeek = state.weeks[currentMonday];
  const todayDay = currentWeek.days[getDayIndex(todayStr)];
  const adaptiveAnalysis = analyzeAdaptiveOptions(state, todayStr);

  if (activeTab === 'today') {
    mainView.innerHTML = renderTodayView({ state, todayStr, currentWeek, todayDay, adaptiveAnalysis });
  } else if (activeTab === 'plan') {
    if (!state.weeks[selectedWeekStart]) {
      selectedWeekStart = currentMonday;
    }
    mainView.innerHTML = renderPlanView({
      state,
      todayStr,
      selectedWeekStart,
      swapMode,
      swapFirstIdx,
      adaptiveAnalysis
    });
  } else if (activeTab === 'exercises') {
    mainView.innerHTML = renderExercisesView({ filters: exerciseFilters });
    const searchInput = mainView.querySelector('#ex-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        exerciseFilters.query = e.target.value;
        const caret = e.target.selectionStart;
        renderCurrentView();
        const fresh = mainView.querySelector('#ex-search-input');
        if (fresh) {
          fresh.focus();
          fresh.setSelectionRange(caret, caret);
        }
      });
    }
  } else if (activeTab === 'progress') {
    const innerHtml = progressSubTab === 'settings'
      ? renderSettingsView({ state, canInstall: Boolean(deferredInstallPrompt) })
      : renderProgressView({ state, todayStr });
    mainView.innerHTML = renderProgressAndSettingsShell({ subTab: progressSubTab, contentHtml: innerHtml });
    if (progressSubTab === 'settings') {
      bindSettingsControls();
    }
  }
}

function bindSettingsControls() {
  mainView.querySelectorAll('[data-pref]').forEach((input) => {
    input.addEventListener('change', () => {
      const key = input.dataset.pref;
      if (key === 'themeLight') {
        state.settings.theme = input.checked ? 'light' : 'dark';
        applyTheme();
      } else {
        state.settings[key] = input.checked;
      }
      saveState(state);
    });
  });

  const importInput = mainView.querySelector('#import-json-input');
  importInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedJSON(text);
      if (!parsed.ok) {
        showToast(parsed.error, 'error');
        return;
      }
      state = parsed.state;
      applyTheme();
      selectedWeekStart = getMondayOfWeek(toDateString());
      persistAndRender();
      showToast('Backup imported successfully!', 'success');
    } catch (err) {
      showToast(`Import failed: ${err.message}`, 'error');
    } finally {
      importInput.value = '';
    }
  });
}

// ===================== GLOBAL EVENT DELEGATION =====================

function handleActionClick(e) {
  const trigger = e.target.closest('[data-action]');
  if (!trigger) return;
  if (trigger.dataset.stopProp === 'true') {
    e.stopPropagation();
  }

  const action = trigger.dataset.action;

  switch (action) {
    case 'close-modal':
      closeModal();
      break;

    case 'goto-today':
      switchTab('today');
      break;

    case 'goto-plan':
      selectedWeekStart = getMondayOfWeek(todayStr);
      switchTab('plan');
      break;

    case 'open-settings':
      progressSubTab = 'settings';
      switchTab('progress');
      break;

    case 'switch-progress-subtab':
      progressSubTab = trigger.dataset.subtab === 'settings' ? 'settings' : 'progress';
      renderCurrentView();
      break;

    case 'open-today-reschedule':
      openTodayRescheduleModal(trigger.dataset.date);
      break;

    case 'apply-today-reschedule': {
      const dateFor = trigger.dataset.date;
      const optId = trigger.dataset.option;
      const res = applyAdaptiveOption(state, optId, todayStr, { forDateStr: dateFor });
      closeModal();
      if (res.ok) {
        persistAndRender();
        showToast(res.message, 'success');
      } else {
        showToast(res.message, 'error');
      }
      break;
    }

    case 'inspect-exercise':
      openExerciseModal(trigger.dataset.exId);
      break;

    case 'start-workout':
      startCalisthenicsForDate(trigger.dataset.date);
      break;

    case 'start-run':
      startRunForDate(trigger.dataset.date);
      break;

    case 'quick-log-run':
      openQuickLogRunModal(trigger.dataset.date);
      break;

    case 'apply-adaptive': {
      const res = applyAdaptiveOption(state, trigger.dataset.option, todayStr);
      if (res.ok) {
        persistAndRender();
        showToast(res.message, 'success');
      } else {
        showToast(res.message, 'error');
      }
      break;
    }

    case 'shift-week': {
      const dir = Number(trigger.dataset.dir) || 0;
      const nextMonday = addDays(selectedWeekStart, dir * 7);
      if (!state.weeks[nextMonday]) {
        // Generate week on-demand if browsing further ahead or back
        const curMonday = getMondayOfWeek(todayStr);
        if (nextMonday >= curMonday) {
          const weeksAhead = Math.round((new Date(nextMonday) - new Date(curMonday)) / (7 * 86400000)) + 1;
          ensureWeeksExist(state, todayStr, Math.min(12, Math.max(3, weeksAhead)));
          if (state.settings.running?.enabled) {
            syncRunningSchedule(state, todayStr);
          }
          saveState(state);
        } else {
          showToast('No earlier history recorded before this week.', 'info');
          break;
        }
      }
      selectedWeekStart = nextMonday;
      swapMode = false;
      swapFirstIdx = null;
      renderCurrentView();
      break;
    }

    case 'toggle-swap-mode':
      swapMode = !swapMode;
      swapFirstIdx = null;
      renderCurrentView();
      break;

    case 'select-swap-day': {
      const dIdx = Number(trigger.dataset.dayIdx);
      const wStart = trigger.dataset.week;
      const week = state.weeks[wStart];
      if (!week) break;
      if (week.days[dIdx].status === 'completed') {
        showToast('Completed workouts stay locked on their finished date.', 'info');
        break;
      }
      if (swapFirstIdx === null) {
        swapFirstIdx = dIdx;
        renderCurrentView();
      } else if (swapFirstIdx === dIdx) {
        swapFirstIdx = null;
        renderCurrentView();
      } else {
        const res = swapWeekDays(week, swapFirstIdx, dIdx);
        swapFirstIdx = null;
        swapMode = false;
        if (res.ok) {
          persistAndRender();
          if (!res.recovery.healthy) {
            showToast('Days swapped — note: adjacent days share a primary muscle group.', 'amber');
          } else {
            showToast('Days swapped cleanly with optimal recovery spacing!', 'success');
          }
        } else {
          showToast(res.error, 'error');
        }
      }
      break;
    }

    case 'edit-day':
      openDayEditor(trigger.dataset.week, Number(trigger.dataset.dayIdx));
      break;

    case 'open-replace':
      openDayEditor(trigger.dataset.week, Number(trigger.dataset.dayIdx), Number(trigger.dataset.itemIdx));
      break;

    case 'cancel-replace':
      openDayEditor(trigger.dataset.week, Number(trigger.dataset.dayIdx), null);
      break;

    case 'confirm-replace': {
      const wStart = trigger.dataset.week;
      const dIdx = Number(trigger.dataset.dayIdx);
      const iIdx = Number(trigger.dataset.itemIdx);
      replaceSessionExercise(state.weeks[wStart], dIdx, iIdx, trigger.dataset.newEx);
      saveState(state);
      openDayEditor(wStart, dIdx, null);
      renderCurrentView();
      showToast('Exercise swapped!', 'success');
      break;
    }

    case 'set-day-mode': {
      const wStart = trigger.dataset.week;
      const dIdx = Number(trigger.dataset.dayIdx);
      setDayMode(state.weeks[wStart], dIdx, trigger.dataset.mode, state.settings, state.exerciseProgress);
      saveState(state);
      openDayEditor(wStart, dIdx, null);
      renderCurrentView();
      break;
    }

    case 'filter-cat':
      exerciseFilters.category = trigger.dataset.val;
      renderCurrentView();
      break;

    case 'filter-diff':
      exerciseFilters.difficulty = trigger.dataset.val;
      renderCurrentView();
      break;

    case 'open-running-modal':
      openRunningConfigModal();
      break;

    case 'edit-profile':
      renderOnboarding(onboardingRoot, state.settings, {
        isEditing: true,
        onSave: (newCfg) => {
          state.settings = { ...state.settings, ...newCfg };
          regenerateFuturePlan(state, todayStr);
          persistAndRender();
          showToast('Training plan updated!', 'success');
        }
      });
      break;

    case 'export-json': {
      const jsonStr = exportStateToJSON(state);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `calisflow-backup-${todayStr}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('JSON backup downloaded!', 'success');
      break;
    }

    case 'install-pwa':
      triggerPwaInstall();
      break;

    case 'simulate-missed': {
      // Helpful interactive demo for testing the Adaptive Rescheduler immediately
      const currentMonday = getMondayOfWeek(todayStr);
      const week = state.weeks[currentMonday];
      const todayIdx = getDayIndex(todayStr);
      let candidate = week.days.find((d) => d.dayIndex < todayIdx && d.status !== 'completed' && d.status !== 'missed');
      if (!candidate) {
        // If today is Monday, demonstrate on day 0 gracefully
        candidate = week.days[0];
      }
      if (candidate) {
        if (!candidate.session) {
          setDayMode(week, candidate.dayIndex, 'full_body_a', state.settings);
        }
        candidate.status = 'missed';
        saveState(state);
        switchTab('today');
        showToast('Simulated a missed workout—try the Adaptive Rescheduler below!', 'info');
      }
      break;
    }

    case 'reset-all':
      if (window.confirm('Reset all local workouts, runs, and settings? This cannot be undone.')) {
        clearAllState();
        state = loadState();
        applyTheme();
        bootApp();
        showToast('All local data cleared.', 'info');
      }
      break;
  }
}

document.addEventListener('click', handleActionClick);

modalRoot.addEventListener('click', (e) => {
  if (e.target === modalRoot) closeModal();
});

bottomNav.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// ===================== PWA INSTALL & SERVICE WORKER =====================

function triggerPwaInstall() {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  deferredInstallPrompt.userChoice.finally(() => {
    deferredInstallPrompt = null;
    headerInstallBtn.hidden = true;
    if (activeTab === 'progress' && progressSubTab === 'settings') renderCurrentView();
  });
}

headerInstallBtn?.addEventListener('click', triggerPwaInstall);

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  headerInstallBtn.hidden = false;
  if (activeTab === 'progress' && progressSubTab === 'settings') renderCurrentView();
});

window.addEventListener('online', () => { offlinePill.hidden = true; });
window.addEventListener('offline', () => { offlinePill.hidden = false; });
offlinePill.hidden = navigator.onLine !== false;

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((err) => {
      console.warn('Service worker registration skipped:', err);
    });
  });
}

// ===================== BOOT =====================

function bootApp() {
  applyTheme();
  todayStr = toDateString();
  selectedWeekStart = getMondayOfWeek(todayStr);

  if (!state.onboarded) {
    renderOnboarding(onboardingRoot, state.settings, {
      isEditing: false,
      onSave: (cfg) => {
        state.settings = { ...state.settings, ...cfg };
        state.onboarded = true;
        ensureWeeksExist(state, todayStr, 3);
        syncRunningSchedule(state, todayStr);
        persistAndRender();
        showToast('Your zero-equipment plan is ready!', 'success');
      }
    });
  } else {
    ensureWeeksExist(state, todayStr, 3);
    syncMissedWorkouts(state, todayStr);
    saveState(state);
    renderCurrentView();
  }
}

bootApp();
