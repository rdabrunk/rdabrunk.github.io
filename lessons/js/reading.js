// Reading by landmarks and gaps: what to say about a note, which gaps slow you down, and bars nobody has seen before.
import { letter } from './staff.js';
const GAP = ['the same note', 'a step', 'a third', 'a fourth', 'a fifth', 'a sixth', 'a seventh', 'an octave'];
const MANY = ['Repeated notes', 'Steps', 'Thirds', 'Fourths', 'Fifths', 'Sixths', 'Sevenths', 'Octaves'];
const MARKS = [[32, 'treble G, where the clef curls'], [24, 'bass F, between the clef’s dots'], [28, 'middle C'], [35, 'treble C, third space up'], [21, 'bass C, third space down']];
export const gapName = g => GAP[Math.abs(g)] || `${Math.abs(g) + 1} places`;

// Told as a gap, so you still do the reading.
export function hint(n, both = false) { // both: the two hands are waiting, so say which one is meant
  const hand = both ? `The ${n.h === 'L' ? 'left' : 'right'} hand` : 'This one';
  if (n.from && n.bar - n.from.bar <= 1 && Math.abs(n.gap) <= 7) return n.gap === 0 ? `${hand} repeats the ${letter(n.from.at)} before it.` : `${hand} goes ${n.gap > 0 ? 'up' : 'down'} ${gapName(n.gap)} from the ${letter(n.from.at)} before it.`;
  const [at, name] = MARKS.map(m => [...m, Math.abs(m[0] - n.at)]).sort((a, b) => a[2] - b[2])[0], g = n.at - at;
  const is = both ? `${hand}’s note is` : g ? 'It’s' : 'That’s';
  return g ? `${is} ${gapName(g)} ${g > 0 ? 'above' : 'below'} ${name}.` : `${is} ${name}.`;
}
// How each kind of gap went in one run. Only moments with a single note count, so the other hand can't blur it.
export function tally(run, stats = {}) {
  const one = run.steps.map((s, i) => ({ s, before: run.steps[i - 1] })).filter(x => x.before && x.s.notes.length === 1 && x.s.notes[0].gap != null && x.s.end != null);
  const waits = one.map(x => x.s.end - x.before.end).sort((a, b) => a - b), usual = waits[Math.floor(waits.length / 2)] || 1;
  for (const { s, before } of one) {
    const k = Math.min(7, Math.abs(s.notes[0].gap)), e = (stats[k] ||= { n: 0, slow: 0, wrong: 0 });
    e.n++; if (s.end - before.end > Math.max(1.5, usual * 2)) e.slow++; if (s.wrong.length) e.wrong++;
  }
  return stats;
}
export function weakest(stats) {
  const [k, e] = Object.entries(stats).map(([k, e]) => [Number(k), e, (e.slow + 2 * e.wrong) / e.n]).filter(x => x[1].n >= 2 && x[2] >= 0.34).sort((a, b) => b[2] - a[2])[0] || [];
  return k ? { gap: k, name: MANY[k], how: e.wrong ? 'tripped you up' : 'took you longest' } : null;
}
export function forget(stats) { for (const e of Object.values(stats)) for (const k of ['n', 'slow', 'wrong']) e[k] /= 2; } // older runs count for less

const CHORDS = { I: 0, ii: 1, IV: 3, V: 4, vi: 5 }, RHYTHMS = [[4, 4, 4, 4], [2, 4, 4], [4, 4, 2], [4, 8, 8, 2], [2, 8, 8, 4], [4, 4, 8, 8, 4]];
const name = d => `${letter(d)}${Math.floor(d / 7)}`;
export function fresh(lean = null, random = Math.random) {
  const pick = a => a[Math.floor(random() * a.length)], base = [0.2, 4, 3, 1.4, 1.4, 0.6, 0, 0.4];
  const draw = (from, lo, hi, ok, dir) => {
    const c = []; for (let d = lo; d <= hi; d++) { const g = Math.abs(d - from); if (g > 7 || !ok(d)) continue; let w = base[g] * (g === lean ? 3 : 1) * (Math.sign(d - from) === dir ? 0.7 : 1); w *= 1 + (hi - lo) / 2 / (2 + Math.abs(d - (lo + hi) / 2)) / 3; if (w) c.push([d, w]); }
    if (!c.length) { for (let g = 1; g <= hi - lo; g++) for (const d of [from - g, from + g]) if (d >= lo && d <= hi && ok(d)) return d; return from; } let r = random() * c.reduce((s, x) => s + x[1], 0); for (const [d, w] of c) if ((r -= w) <= 0) return d; return c.at(-1)[0];
  };
  const plan = ['I', pick(['vi', 'IV', 'ii']), 'V', 'I'], music = []; let r = pick([32, 35, 28]), l = pick([24, 21]), dir = 0;
  plan.forEach((ch, b) => {
    const tone = d => [0, 2, 4].includes((((d - CHORDS[ch]) % 7) + 7) % 7), rootOf = (c, d) => (((d - CHORDS[c]) % 7) + 7) % 7 === 0, root = d => rootOf(ch, d), end = b === 3;
    const beats = end ? pick([[2, 2], [4, 4, 2]]) : pick(RHYTHMS); let t = 0; const R = beats.map((v, i) => {
      const strong = Math.abs(t * 2 - Math.round(t * 2)) < 1e-6; t += 1 / v; if (!b && !i) return `${name(r)}/${v}`;
      const last = end && i === beats.length - 1, d = draw(r, 28, 39, last ? x => x % 7 === 0 || x % 7 === 2 || x % 7 === 4 : strong ? tone : () => true, dir); dir = Math.sign(d - r); r = d; return `${name(d)}/${v}`; });
    const lo = b ? draw(l, 18, 27, root, 0) : l % 7 === 0 ? l : 21; l = lo; const split = !end && random() < 0.6, reach = d => end || [18, 19, 20, 21, 22, 23, 24, 25, 26, 27].some(x => rootOf(plan[b + 1], x) && Math.abs(x - d) < 6); // never strand the bass a seventh from the next chord
    const up = split ? draw(l, 18, 27, d => tone(d) && d !== l && reach(d), 0) : l;
    const L = split ? `${name(l)}/2 ${name(up)}/2` : `${name(l)}/1`; l = up; music.push({ R: R.join(' '), L });
  });
  return { music };
}
