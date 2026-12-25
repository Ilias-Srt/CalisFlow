/**
 * Offline Web Audio API Cues & Haptic Feedback
 * Zero external audio files required.
 */

let audioCtx = null;

function getContext() {
  if (typeof window === 'undefined') return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, durationMs, type = 'sine', volume = 0.14, delayMs = 0) {
  const ctx = getContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + delayMs / 1000;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationMs / 1000);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + durationMs / 1000 + 0.02);
  } catch {
    // Ignore audio restrictions if not user-gesture-unlocked yet
  }
}

export function triggerCue(kind, settings = {}) {
  const soundOn = settings.soundEnabled !== false;
  const vibOn = settings.vibrationEnabled !== false;

  if (vibOn && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    if (kind === 'tick') navigator.vibrate(25);
    else if (kind === 'go') navigator.vibrate([70, 40, 120]);
    else if (kind === 'rest_done') navigator.vibrate([80, 50, 80]);
    else if (kind === 'switch') navigator.vibrate([100, 60, 100]);
    else if (kind === 'complete') navigator.vibrate([80, 50, 80, 50, 180]);
  }

  if (!soundOn) return;

  if (kind === 'tick') {
    playTone(660, 85, 'sine', 0.11);
  } else if (kind === 'go') {
    playTone(880, 140, 'triangle', 0.16, 0);
    playTone(1174, 180, 'triangle', 0.16, 130);
  } else if (kind === 'rest_done') {
    playTone(784, 120, 'sine', 0.15, 0);
    playTone(1046, 200, 'sine', 0.16, 120);
  } else if (kind === 'switch') {
    playTone(587, 130, 'triangle', 0.15, 0);
    playTone(880, 180, 'triangle', 0.16, 130);
  } else if (kind === 'complete') {
    playTone(523.25, 160, 'triangle', 0.15, 0);
    playTone(659.25, 160, 'triangle', 0.15, 130);
    playTone(783.99, 180, 'triangle', 0.15, 260);
    playTone(1046.5, 320, 'triangle', 0.17, 400);
  }
}

export function unlockAudio() {
  getContext();
}
