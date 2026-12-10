// Musik disintesis dengan Web Audio (tanpa file audio, tanpa dependency).
export const MUSIC = [
  { id: 'none', name: 'Tanpa musik', desc: 'Hening, fokus pada pesan' },
  { id: 'happy', name: 'Happy Birthday', desc: 'Melodi piano lembut' },
  { id: 'ambient', name: 'Ambient Hangat', desc: 'Arpeggio tenang berulang' },
];

const HB = [[67,.75],[67,.25],[69,1],[67,1],[72,1],[71,2],[67,.75],[67,.25],[69,1],[67,1],[74,1],[72,2],
  [67,.75],[67,.25],[79,1],[76,1],[72,1],[71,1],[69,1],[77,.75],[77,.25],[76,1],[72,1],[74,1],[72,2]];
const AMB = [[60,1],[64,1],[67,1],[71,1],[67,1],[64,1],[57,1],[60,1],[64,1],[69,1],[64,1],[60,1]];

let ctx = null, timer = null, current = null;
const freq = (n) => 440 * 2 ** ((n - 69) / 12);

function tone(n, t, dur, type, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq(n);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.3);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.35);
}

function schedule(seq, beat, type, vol) {
  let t = ctx.currentTime + 0.05;
  const start = t;
  seq.forEach(([n, d]) => { tone(n, t, d * beat * 0.95, type, vol); t += d * beat; });
  return t - start;
}

export function stop() {
  clearTimeout(timer); timer = null; current = null;
  if (ctx) { ctx.close().catch(() => {}); ctx = null; }
}

export function play(id) {
  stop();
  if (!id || id === 'none') return false;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC(); ctx.resume(); current = id;
  const loop = () => {
    const len = id === 'happy' ? schedule(HB, 0.5, 'triangle', 0.16) : schedule(AMB, 0.7, 'sine', 0.1);
    timer = setTimeout(loop, (len + 1.5) * 1000);
  };
  loop();
  return true;
}

export const isPlaying = () => current !== null;
