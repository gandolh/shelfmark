/**
 * The beep and buzz when a code reads. Browsers only let a page make sound
 * after the person has interacted with it, and iOS Safari only lets an
 * AudioContext start inside a gesture handler, so `armFeedback` creates (and
 * later resumes) the context on a tap or key press. The iPhone's silent switch
 * mutes Web Audio and iOS has no vibration API, so a visual cue still matters.
 */

let audio: AudioContext | null = null;
let armed = false;

const GESTURES = ["pointerup", "touchend", "keydown"] as const;

function hasUserActivation(): boolean {
  // Missing on older Safari; assume yes and let the browser decide.
  return navigator.userActivation?.hasBeenActive ?? true;
}

function unlock(): void {
  try {
    audio ??= new AudioContext();
    // iOS suspends ("interrupted") the context after a call or a trip to the
    // home screen, and only a gesture can resume it, so every gesture checks.
    if (audio.state !== "running") void audio.resume().catch(() => {});
  } catch {
    // No Web Audio here; the scanner stays silent.
  }
}

export function armFeedback(): void {
  if (armed || typeof window === "undefined") return;
  armed = true;
  for (const type of GESTURES) {
    window.addEventListener(type, unlock, { capture: true, passive: true });
  }
}

export function beep(): void {
  if (audio === null && hasUserActivation()) unlock();
  if (audio === null) return;
  if (audio.state !== "running") {
    void audio.resume().catch(() => {});
    return;
  }
  const start = audio.currentTime;
  const tone = audio.createOscillator();
  const level = audio.createGain();
  tone.type = "sine";
  tone.frequency.value = 1320;
  level.gain.setValueAtTime(0.0001, start);
  level.gain.exponentialRampToValueAtTime(0.25, start + 0.005);
  level.gain.exponentialRampToValueAtTime(0.0001, start + 0.12);
  tone.connect(level).connect(audio.destination);
  tone.start(start);
  tone.stop(start + 0.13);
}

/** A short buzz where the browser has `navigator.vibrate` (Android; not iOS). */
export function vibrate(): void {
  if (typeof navigator.vibrate !== "function" || !hasUserActivation()) return;
  navigator.vibrate(60);
}

export function signalScan(): void {
  beep();
  vibrate();
}
