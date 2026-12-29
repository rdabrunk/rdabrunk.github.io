// Plays a passage for you: through the piano itself if it accepts notes over the cable, otherwise with a plain tone.
let ctx;
export function tone(p, secs) {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = 'triangle'; o.frequency.value = 440 * 2 ** ((p - 69) / 12);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + Math.max(0.35, secs * 1.3));
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + Math.max(0.4, secs * 1.3) + 0.05);
}
export function play(notes, out, { beat = 0.9, onNote = () => {}, onEnd = () => {} } = {}) {
  const from = Math.min(...notes.map(n => n.time)), whole = beat * 4, timers = [];
  const at = (f, s) => timers.push(setTimeout(f, s * 1000)); let end = 0;
  for (const n of notes) {
    const start = (n.time - from - (n.grace ? 1 / 24 : 0)) * whole + 0.15, secs = n.d * whole;
    end = Math.max(end, start + secs);
    at(() => { onNote(n); out ? out.send([0x90, n.p, n.h === 'R' ? 72 : 48]) : tone(n.p, secs); }, start);
    if (out) at(() => out.send([0x80, n.p, 0]), start + secs * 0.97);
  }
  at(onEnd, end + 0.3);
  return () => { timers.forEach(clearTimeout); if (out) for (const n of notes) out.send([0x80, n.p, 0]); };
}
