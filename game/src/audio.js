// Tiny WebAudio synth: no files, no network. Every sound is a few
// oscillators shaped into coins, keys, traps and a soft dusk pad.

let ctx = null;
let padNodes = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  const t = ctx.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function playEvent(name) {
  if (!ctx) return;
  if (name === "coin") {
    tone(1320, 0.09, "square", 0.05);
    setTimeout(() => tone(1760, 0.12, "square", 0.045), 45);
  } else if (name === "gem") {
    [880, 1174, 1568].forEach((f, i) => setTimeout(() => tone(f, 0.18, "triangle", 0.07), i * 70));
  } else if (name === "key") {
    [659, 988, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.22, "triangle", 0.08), i * 90));
  } else if (name === "trap" || name === "caught") {
    tone(220, 0.3, "sawtooth", 0.09, 90);
  } else if (name === "floor-clear") {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.34, "triangle", 0.09), i * 120));
  } else if (name === "buy") {
    tone(784, 0.12, "triangle", 0.08);
    setTimeout(() => tone(1046, 0.16, "triangle", 0.08), 80);
  } else if (name === "denied") {
    tone(196, 0.18, "square", 0.06);
  } else if (name === "defeat") {
    [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, "triangle", 0.09), i * 180));
  } else if (name === "step") {
    tone(140 + Math.random() * 40, 0.05, "sine", 0.02);
  }
}

// A slow two-oscillator pad under the whole climb; starts on first input.
export function startPad() {
  if (!ctx || padNodes) return;
  const gain = ctx.createGain();
  gain.gain.value = 0.018;
  gain.connect(ctx.destination);
  const a = ctx.createOscillator();
  const b = ctx.createOscillator();
  a.type = "sine";
  b.type = "triangle";
  a.frequency.value = 146.83;
  b.frequency.value = 220;
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = 0.07;
  lfoGain.gain.value = 0.008;
  lfo.connect(lfoGain).connect(gain.gain);
  a.connect(gain);
  b.connect(gain);
  a.start();
  b.start();
  lfo.start();
  padNodes = { a, b, gain };
}
