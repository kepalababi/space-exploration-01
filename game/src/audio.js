// Ember Reach — sound. One clear job: tiny WebAudio bleeps, no files.
// Everything is an oscillator sweep, so the game ships zero audio assets.

let ctx = null;
let muted = false;

function audio() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function blip(freq0, freq1, dur, type, vol) {
  const ac = audio();
  if (!ac) return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq0, ac.currentTime);
  if (freq1 && freq1 !== freq0) o.frequency.exponentialRampToValueAtTime(freq1, ac.currentTime + dur);
  g.gain.setValueAtTime(vol || 0.08, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  o.connect(g).connect(ac.destination);
  o.start();
  o.stop(ac.currentTime + dur);
}

export const sfx = {
  scan() { blip(880, 1760, 0.35, 'sine', 0.09); },
  discover() { blip(523, 523, 0.12, 'triangle', 0.1); setTimeout(() => blip(784, 784, 0.16, 'triangle', 0.1), 110); },
  collect() { blip(392, 784, 0.25, 'triangle', 0.09); },
  hit() { blip(160, 60, 0.25, 'sawtooth', 0.12); },
  dock() { blip(330, 660, 0.3, 'sine', 0.08); },
  flare() { blip(220, 110, 0.6, 'sawtooth', 0.07); },
  click() { blip(1200, 1200, 0.05, 'square', 0.04); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, f, 0.22, 'triangle', 0.1), i * 130)); },
};
