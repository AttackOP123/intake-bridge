/**
 * Lazy-loaded Hands-Only CPR rhythm helper shown only when unresponsive_not_breathing applies.
 * Reads target BPM from cited guidance data; audio & vibration are strictly opt-in.
 * @module web/cpr-helper
 */

import { computeBeatIntervalMs, computeNextBeatTiming } from "../domain/cpr-scheduler.js";

const CPR_TONE_HZ = 520;
const CPR_DEFAULT_INTERVAL_MS = 545;

/**
 * Play a short gentle Web Audio tone when user explicitly enabled sound.
 * @param {any} audioCtx
 */
function playSoftTone(audioCtx) {
  if (!audioCtx) {
    return;
  }
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.frequency.value = CPR_TONE_HZ;
  gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.08);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.09);
}

/**
 * Update visual ring, optional tone, and optional vibration on one CPR beat.
 * @param {number} beatCount
 * @param {any} audioCtx
 */
function emitBeatFeedback(beatCount, audioCtx) {
  const ringEl = document.getElementById("cpr-beat-ring");
  const soundChk = /** @type {HTMLInputElement | null} */ (
    document.getElementById("cpr-sound-chk")
  );
  const vibChk = /** @type {HTMLInputElement | null} */ (
    document.getElementById("cpr-vibrate-chk")
  );

  if (ringEl) {
    ringEl.textContent = String(beatCount);
    const reduced =
      document.documentElement.getAttribute("data-reduced-motion") === "true" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) {
      ringEl.classList.toggle("cpr-beat-active");
    }
  }
  if (soundChk?.checked) {
    playSoftTone(audioCtx);
  }
  if (vibChk?.checked && "vibrate" in navigator) {
    navigator.vibrate(40);
  }
}

/**
 * Update CPR helper UI visibility and target BPM metadata.
 * @param {HTMLElement | null} box
 * @param {import("../../src/domain/types.js").CprRhythmSpec | null} spec
 * @param {() => void} onStop
 * @returns {number | null}
 */
function applyCprSpec(box, spec, onStop) {
  if (!box) {
    return null;
  }
  if (!spec) {
    onStop();
    box.classList.add("hidden");
    return null;
  }
  const metaEl = document.getElementById("cpr-meta-text");
  if (metaEl) {
    const review = spec.needs_review ? " (needs review)" : "";
    metaEl.textContent = `Target ${spec.target_bpm} BPM (${spec.bpm_min}–${spec.bpm_max} per min) — ${spec.source.name}${review}`;
  }
  box.classList.remove("hidden");
  return computeBeatIntervalMs(spec.target_bpm);
}

/**
 * Lazily construct an AudioContext only if sound checkbox is checked.
 * @param {HTMLInputElement | null} soundChk
 * @param {any} currentCtx
 * @returns {any}
 */
function ensureAudioCtx(soundChk, currentCtx) {
  if (!soundChk?.checked || currentCtx) {
    return currentCtx;
  }
  const AudioCtor = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
  return AudioCtor ? new AudioCtor() : null;
}

/**
 * Stop the CPR beat loop and reset UI button/ring state.
 * @param {{ running: boolean, timerId: number }} state
 * @param {HTMLButtonElement | null} startBtn
 */
function stopBeatLoop(state, startBtn) {
  state.running = false;
  window.clearTimeout(state.timerId);
  startBtn?.setAttribute("aria-pressed", "false");
  if (startBtn) {
    startBtn.textContent = "Start rhythm helper";
  }
  document.getElementById("cpr-beat-ring")?.classList.remove("cpr-beat-active");
}

/**
 * Schedule next drift-corrected CPR beat tick.
 * @param {{ running: boolean, timerId: number, beatCount: number, startedAt: number, intervalMs: number }} state
 * @param {any} getAudioCtx
 */
function scheduleNextCprTick(state, getAudioCtx) {
  if (!state.running) {
    return;
  }
  const t = computeNextBeatTiming(
    state.startedAt,
    state.beatCount,
    state.intervalMs,
    performance.now()
  );
  state.beatCount = t.nextBeatIndex;
  emitBeatFeedback(state.beatCount, getAudioCtx());
  state.timerId = window.setTimeout(() => scheduleNextCprTick(state, getAudioCtx), t.delayMs);
}

/**
 * Start active CPR beat loop and update button accessibility state.
 * @param {any} state
 * @param {HTMLButtonElement | null} startBtn
 * @param {() => any} getAudioCtx
 * @param {(msg: string) => void} announce
 */
function startBeatLoop(state, startBtn, getAudioCtx, announce) {
  Object.assign(state, { running: true, beatCount: 0, startedAt: performance.now() });
  if (startBtn) {
    startBtn.textContent = "Stop rhythm helper";
    startBtn.setAttribute("aria-pressed", "true");
  }
  announce("CPR rhythm helper started.");
  scheduleNextCprTick(state, getAudioCtx);
}

/**
 * Initialize and return the CPR rhythm helper controller.
 * @param {(msg: string) => void} announce
 */
export function createCprController(announce) {
  const box = document.getElementById("cpr-helper-box");
  const startBtn = /** @type {HTMLButtonElement | null} */ (
    document.getElementById("cpr-start-btn")
  );
  const soundChk = /** @type {HTMLInputElement | null} */ (
    document.getElementById("cpr-sound-chk")
  );
  const state = {
    running: false,
    timerId: 0,
    beatCount: 0,
    startedAt: 0,
    intervalMs: CPR_DEFAULT_INTERVAL_MS,
  };
  /** @type {any} */
  let audioCtx = null;

  const stop = () => stopBeatLoop(state, startBtn);
  startBtn?.addEventListener("click", () => {
    if (state.running) {
      stop();
      announce("CPR rhythm helper paused.");
      return;
    }
    audioCtx = ensureAudioCtx(soundChk, audioCtx);
    startBeatLoop(state, startBtn, () => audioCtx, announce);
  });

  return {
    stop,
    syncVisibility: (
      /** @type {import("../../src/domain/types.js").CprRhythmSpec | null} */ spec
    ) => {
      const next = applyCprSpec(box, spec, stop);
      if (next !== null) {
        state.intervalMs = next;
      }
    },
  };
}
