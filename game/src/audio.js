// audio.js — tiny WebAudio synth: every sound is generated, no audio files ship.

let audioContext = null;
let muted = false;

export function setMuted(value) { muted = value; }
export const isMuted = () => muted;

function ensureContext() {
  if (!audioContext) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audioContext = new Ctor();
  }
  if (audioContext.state === "suspended") audioContext.resume();
  return audioContext;
}

function tone({ frequency, endFrequency, duration = 0.18, type = "sine", volume = 0.12, delay = 0 }) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

export const playDrawSound = () => tone({ frequency: 620, endFrequency: 880, duration: 0.09, type: "triangle", volume: 0.06 });
export const playSummonSound = () => { tone({ frequency: 220, endFrequency: 440, duration: 0.22, type: "triangle" }); tone({ frequency: 660, duration: 0.16, delay: 0.07, volume: 0.07 }); };
export const playSpellSound = () => tone({ frequency: 990, endFrequency: 330, duration: 0.28, type: "sawtooth", volume: 0.05 });
export const playHitSound = () => tone({ frequency: 160, endFrequency: 60, duration: 0.2, type: "square", volume: 0.1 });
export const playComboSound = () => [523, 659, 784].forEach((f, i) => tone({ frequency: f, duration: 0.16, delay: i * 0.07, type: "triangle", volume: 0.09 }));
export const playTurnSound = () => tone({ frequency: 440, endFrequency: 587, duration: 0.14, type: "triangle", volume: 0.07 });
export const playVictoryFanfare = () => [392, 523, 659, 784, 1047].forEach((f, i) => tone({ frequency: f, duration: 0.34, delay: i * 0.13, type: "triangle", volume: 0.11 }));
export const playDefeatDirge = () => [392, 370, 349, 262].forEach((f, i) => tone({ frequency: f, duration: 0.42, delay: i * 0.2, type: "sine", volume: 0.1 }));
