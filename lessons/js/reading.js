// Reading by landmarks and gaps: what to say about a note, which gaps slow you down, and bars nobody has seen before.
import { letter, line, pitch, parse } from './staff.js';
import { suggest } from './fingers.js';
const GAP = ['the same note', 'a step', 'a third', 'a fourth', 'a fifth', 'a sixth', 'a seventh', 'an octave'];
const MANY = ['Repeated notes', 'Steps', 'Thirds', 'Fourths', 'Fifths', 'Sixths', 'Sevenths', 'Octaves'];
const MARKS = [[32, 'treble G, where the clef curls'], [24, 'bass F, between the clef’s dots'], [28, 'middle C'], [35, 'treble C, third space up'], [21, 'bass C, third space down']];
export const gapName = g => GAP[Math.abs(g)] || `${Math.abs(g) + 1} places`;

// Told as a gap, so you still do the reading.
export function hint(n, both = false) { // both: the two hands are waiting, so say which one is meant
  const say = x => letter(x.at) + (x.sharp ? '♯' : ''), key = n.sharp ? ` The key makes it ${say(n)}.` : '';
  const hand = both ? `The ${n.h === 'L' ? 'left' : 'right'} hand` : 'This one';
  if (n.from && n.bar - n.from.bar <= 1 && Math.abs(n.gap) <= 7) return n.gap === 0 ? `${hand} repeats the ${say(n.from)} before it.` : `${hand} goes ${n.gap > 0 ? 'up' : 'down'} ${gapName(n.gap)} from the ${say(n.from)} before it.${key}`;
  const [at, name] = MARKS.map(m => [...m, Math.abs(m[0] - n.at)]).sort((a, b) => a[2] - b[2])[0], g = n.at - at;
  const is = both ? `${hand}’s note is` : g ? 'It’s' : 'That’s';
  return g ? `${is} ${gapName(g)} ${g > 0 ? 'above' : 'below'} ${name}.${key}` : `${is} ${name}.${key}`;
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

const CHORDS = { I: 0, ii: 1, IV: 3, V: 4, vi: 5 }, RHYTHMS = { 4: [[4, 4, 4, 4], [2, 4, 4], [4, 4, 2], [4, 8, 8, 2], [2, 8, 8, 4], [4, 4, 8, 8, 4]], 3: [[4, 4, 4], [2, 4], [4, 2], [4, 4, 8, 8], [4, 4, 4]] };
const ENDS = { 4: [[2, 2], [4, 4, 2]], 3: [[4, 2], ['2.']] }, long = v => (String(v).endsWith('.') ? 1.5 : 1) / parseInt(v, 10);
const name = d => `${letter(d)}${Math.floor(d / 7)}`;
// key: how many sharps, and beats in a bar. Bars are composed around C, then the whole thing moves to the new home note.
export function fresh(lean = null, random = Math.random, { sharps = 0, time = [4, 4] } = {}) { // of a few tries, keep the one the hands get around most easily
  let best = null, least = Infinity;
  for (let k = 0; k < 8 && least > 3; k++) { const x = compose(lean, random, sharps, time), l = parse(x).notes, c = l.filter(n => n.moved).length + 4 * l.filter(n => n.from && n.from.f === n.f && n.gap).length; if (c < least) { least = c; best = x; } }
  return best;
}
function compose(lean, random, sharps, time) {
  const home = { 0: 0, 2: 1 }[sharps], put = d => name(d + home), beatsIn = time[0]; // C, or D one place higher
  const pick = a => a[Math.floor(random() * a.length)], base = [0.2, 4, 3, 1.4, 1.4, 0.6, 0, 0.4];
  const draw = (from, lo, hi, ok, dir) => {
    const c = []; for (let d = lo; d <= hi; d++) { const g = Math.abs(d - from); if (g > 7 || !ok(d)) continue; let w = base[g] * (g === lean ? 3 : 1) * (Math.sign(d - from) === dir ? 0.7 : 1); w *= 1 + (hi - lo) / 2 / (2 + Math.abs(d - (lo + hi) / 2)) / 3; if (w) c.push([d, w]); }
    if (!c.length) { for (let g = 1; g <= hi - lo; g++) for (const d of [from - g, from + g]) if (d >= lo && d <= hi && ok(d)) return d; return from; } let r = random() * c.reduce((s, x) => s + x[1], 0); for (const [d, w] of c) if ((r -= w) <= 0) return d; return c.at(-1)[0];
  };
  const plan = ['I', pick(['vi', 'IV', 'ii']), 'V', 'I'], music = []; let r = pick([32, 35, 28]), l = pick([24, 21]), dir = 0;
  plan.forEach((ch, b) => {
    const tone = d => [0, 2, 4].includes((((d - CHORDS[ch]) % 7) + 7) % 7), rootOf = (c, d) => (((d - CHORDS[c]) % 7) + 7) % 7 === 0, root = d => rootOf(ch, d), end = b === 3;
    const beats = pick((end ? ENDS : RHYTHMS)[beatsIn]); let t = 0; const R = beats.map((v, i) => {
      const strong = Math.abs(t * 2 - Math.round(t * 2)) < 1e-6; t += long(v); if (!b && !i) return `${put(r)}/${v}`;
      const last = end && i === beats.length - 1, d = draw(r, 28, 39, last ? x => x % 7 === 0 || x % 7 === 2 || x % 7 === 4 : strong ? tone : () => true, dir); dir = Math.sign(d - r); r = d; return `${put(d)}/${v}`; });
    const lo = b ? draw(l, 18, 27, root, 0) : l % 7 === 0 ? l : 21; l = lo; const split = !end && random() < 0.6, reach = d => end || [18, 19, 20, 21, 22, 23, 24, 25, 26, 27].some(x => rootOf(plan[b + 1], x) && Math.abs(x - d) < 6); // never strand the bass a seventh from the next chord
    const up = split ? draw(l, 18, 27, d => tone(d) && d !== l && reach(d), 0) : l;
    const L = split ? `${put(l)}/2 ${put(up)}/${beatsIn === 3 ? 4 : 2}` : `${put(l)}/${beatsIn === 3 ? '2.' : 1}`; l = up; music.push({ R: R.join(' '), L });
  });
  return { music: fingered(music, sharps), loose: true, ...(sharps ? { sharps } : {}), ...(beatsIn === 4 ? {} : { time }) };
}
function fingered(music, sharps = 0) { // add suggested fingers to each hand's line
  const out = music.map(b => ({ ...b }));
  for (const h of ['R', 'L']) {
    const all = music.flatMap((b, i) => (b[h] || '').split(' ').filter(t => t && t[0] !== 'r').map(t => ({ i, t, at: line(t.slice(0, 2)), p: pitch(line(t.slice(0, 2)), sharps), d: long(t.split('/')[1]) }))), f = suggest(all, h); let k = 0;
    out.forEach(b => { if (b[h]) b[h] = b[h].split(' ').map(t => (t[0] === 'r' ? t : `${t}-${f[k++]}`)).join(' '); });
  }
  return out;
}
// Bars that stay inside five keys: two for the right hand, two for the left, each hand somewhere new.
export function five(random = Math.random) {
  const pick = a => a[Math.floor(random() * a.length)], music = [];
  for (const h of ['R', 'L']) {
    const thumb = h === 'R' ? pick([28, 29, 31, 32, 33]) : pick([25, 26, 28, 24, 22]), finger = f => h === 'R' ? thumb + f - 1 : thumb - f + 1;
    let f = pick([1, 3, 5]); const used = new Set([f]), next = () => { const o = [1, 2, 3, 4, 5].filter(x => x !== f), w = o.map(x => [0, 5, 4, 1.5, 1.5][Math.abs(x - f)] * (used.has(x) ? 1 : 1.6)); let r = random() * w.reduce((a, b) => a + b, 0); f = o.find((_, i) => (r -= w[i]) <= 0) || o.at(-1); used.add(f); return f; };
    let first = true; const note = (v, x) => `${name(finger(x))}/${v}-${x}`, a = pick([[4, 4, 4, 4], [2, 4, 4], [4, 4, 2]]).map(v => { const x = first ? f : next(); first = false; return note(v, x); }), b = [note(4, next()), note(4, next())];
    const missing = [1, 5].filter(x => !used.has(x)), end = missing.length ? missing[0] : pick([1, 5, 3].filter(x => x !== f)); // the bars show at least one edge of the hand
    b.push(note(2, end)); for (const bar of [a, b]) music.push({ [h]: bar.join(' ') });
  }
  return { music };
}
