// Follows what you play against the printed notes. It waits for you, and knows nothing about the page or the piano.
const num = t => { const [a, b = 1] = String(t).split('/').map(Number); return a / b; };
export const prepare = (raw, [beats, unit] = [4, 4]) => raw.map((n, i) => {
  const time = num(n.t), bar = Math.floor(time * unit / beats + 1e-6); return { ...n, i, time, grace: !!n.g, bar: bar + 1, beat: Math.floor(time * unit - bar * beats + 1e-6) + 1 };
});

export class Follower {
  // free: stretches of time, such as an ornament, where the two hands needn't line up
  constructor(notes, { bars, hand = 'both', free = [], clock = () => performance.now() / 1000 } = {}) {
    this.clock = clock; this.free = free;
    this.notes = notes.filter(n => n.bar >= bars[0] && n.bar <= bars[1] && (hand === 'both' || n.h === hand));
    this.done = new Set(); this.steps = [];
    for (const n of [...this.notes].sort((a, b) => a.time - b.time || b.grace - a.grace)) {
      const s = this.steps.at(-1);
      if (s && s.time === n.time && s.grace === n.grace) s.notes.push(n);
      else this.steps.push({ time: n.time, bar: n.bar, grace: n.grace, notes: [n], wrong: [] });
    }
    this.at = 0; this.began = null;
  }
  get step() { return this.steps[this.at]; }
  get finished() { return this.at >= this.steps.length; }
  open() { return this.step ? this.step.notes.filter(n => !this.done.has(n.i)) : []; }
  press(p) {
    if (this.finished) return { kind: 'over' };
    const now = this.clock(), hits = s => s.notes.filter(n => n.p === p && !this.done.has(n.i));
    let hit = hits(this.step);
    const loose = this.free.find(([a, b]) => this.step.time >= a && this.step.time < b);
    if (!hit.length && !loose && this.step.grace && this.steps[this.at + 1]) { // a grace note may be left out
      const next = hits(this.steps[this.at + 1]);
      if (next.length) { this.step.notes.forEach(n => this.done.add(n.i)); this.step.end = now; this.at++; hit = next; }
    }
    const prev = this.steps[this.at - 1], open = this.open();
    if (!hit.length && prev?.grace && open.every(n => prev.notes.some(g => g.p === n.p)) && this.steps[this.at + 1]) {
      const next = hits(this.steps[this.at + 1]); // the grace note repeats the main note, and only one of them was played
      if (next.length) { open.forEach(n => this.done.add(n.i)); this.step.end = now; this.at++; hit = next; }
    }
    if (!hit.length && loose) hit = this.steps.slice(this.at + 1).filter(s => s.time < loose[1]).flatMap(hits).slice(0, 1);
    if (!hit.length) { this.step.wrong.push(p); return { kind: 'wrong', p, want: this.open() }; }
    this.began ??= now; hit.forEach(n => this.done.add(n.i));
    while (this.step && !this.open().length) { this.step.end = now; this.at++; }
    return { kind: this.finished ? 'finished' : 'hit', notes: hit };
  }
  // Where it went differently: wrong keys first, then the longest pause against your own pace.
  report() {
    const main = this.steps.filter(s => !s.grace && s.end != null), gaps = [];
    for (let k = 1; k < main.length; k++) { const d = main[k].time - main[k - 1].time; if (d > 0) gaps.push({ s: main[k], wait: main[k].end - main[k - 1].end, d }); }
    const pace = gaps.map(g => g.wait / g.d).sort((a, b) => a - b)[Math.floor(gaps.length / 2)] || 0;
    const where = s => ({ bar: s.bar, beat: s.notes[0].beat, notes: s.notes });
    const wrong = this.steps.filter(s => s.wrong.length).map(s => ({ kind: 'wrong', ...where(s), count: s.wrong.length })).sort((a, b) => b.count - a.count);
    const slow = gaps.map(g => ({ kind: 'slow', ...where(g.s), extra: g.wait - pace * g.d })).filter(x => x.extra > 1).sort((a, b) => b.extra - a.extra);
    return { wrong, slow, clean: !wrong.length };
  }
}
