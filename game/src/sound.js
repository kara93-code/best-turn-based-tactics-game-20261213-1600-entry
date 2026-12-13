// sound.js — tiny WebAudio synth for shots, marks and misses.
// No audio files, no network: every sound is two oscillators and a gain
// envelope. Starts on the first click or keypress (browser rule), M mutes.

let audioCtx = null;
let muted = false;

export function initSound() {
  if (!audioCtx && typeof window !== 'undefined' && window.AudioContext) {
    audioCtx = new window.AudioContext();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freqFrom, freqTo, seconds, type, volume) {
  if (!audioCtx || muted) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type || 'triangle';
  osc.frequency.setValueAtTime(freqFrom, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), now + seconds);
  gain.gain.setValueAtTime(volume || 0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + seconds + 0.02);
}

export function playSound(kind) {
  if (kind === 'shoot') tone(720, 180, 0.16, 'square', 0.07);
  else if (kind === 'mortar') tone(220, 60, 0.34, 'sine', 0.16);
  else if (kind === 'hit') tone(320, 90, 0.2, 'sawtooth', 0.1);
  else if (kind === 'miss') tone(900, 1400, 0.14, 'sine', 0.06);
  else if (kind === 'mark') { tone(880, 880, 0.09, 'sine', 0.1); setTimeout(() => tone(1320, 1320, 0.12, 'sine', 0.1), 90); }
  else if (kind === 'heal') tone(520, 780, 0.24, 'sine', 0.09);
  else if (kind === 'wire') tone(1400, 900, 0.12, 'square', 0.05);
  else if (kind === 'move') tone(240, 300, 0.07, 'triangle', 0.04);
  else if (kind === 'banner') { tone(392, 392, 0.14, 'triangle', 0.1); setTimeout(() => tone(587, 587, 0.2, 'triangle', 0.1), 140); }
}
