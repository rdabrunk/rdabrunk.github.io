// Draws short exercises on a grand staff, so bars can be made fresh. Same interface as Score.
import { GLYPHS } from './glyphs.js';
import { home } from './fingers.js';
const NS = 'http://www.w3.org/2000/svg', LETTERS = 'CDEFGAB', SEMI = [0, 2, 4, 5, 7, 9, 11];
const SHARPS = [3, 0, 4, 1, 5, 2, 6]; // F C G D A E B, as letter numbers
export const line = name => { const m = /^([A-G])(-?\d)$/.exec(name); return Number(m[2]) * 7 + LETTERS.indexOf(m[1]); }; // place on the staff, counting letters from C0
export const letter = d => LETTERS[((d % 7) + 7) % 7];
export const pitch = (d, sharps = 0) => (Math.floor(d / 7) + 1) * 12 + SEMI[d % 7] + (SHARPS.slice(0, sharps).includes(d % 7) ? 1 : 0);

// "G4/4 A4/8 r/4": letter and octave (the key supplies the sharps), then the length as a fraction of a whole note; "." adds half; "-2" is the finger.
export function parse(step) {
  const sharps = step.sharps || 0, [beats, unit] = step.time || [4, 4], len = beats / unit, notes = [], rests = [];
  step.music.forEach((bar, b) => {
    for (const h of ['R', 'L']) {
      let t = b * len; if (!bar[h]) { if (!step.quiet) rests.push({ time: t, h, d: len, bar: b + 1, whole: true }); continue; }
      for (const tok of bar[h].split(' ')) {
        const m = /^(r|[A-G]\d)\/(\d+)(\.?)(?:-([1-5]))?$/.exec(tok); if (!m) throw new Error(`can't read ${tok}`);
        const d = (m[3] ? 1.5 : 1) / Number(m[2]);
        if (m[1] === 'r') rests.push({ time: t, h, d, bar: b + 1 });
        else { const at = line(m[1]); notes.push({ t: String(Math.round(t * 1e4) / 1e4), time: t, h, d, bar: b + 1, beat: Math.round((t - b * len) * unit) + 1, at, sharp: SHARPS.slice(0, sharps).includes(at % 7), p: pitch(at, sharps), grace: false, f: Number(m[4]) || 0 }); }
        t += d;
      }
      if (Math.abs(t - (b + 1) * len) > 1e-6) throw new Error(`bar ${b + 1} ${h} is ${t - b * len}, not ${len}`);
    }
  });
  notes.sort((a, b) => a.time - b.time || a.at - b.at).forEach((n, i) => { n.i = i; });
  // The gap from the note before in the same hand, counted in staff places
  const last = {}; for (const n of notes) { n.gap = last[n.h] ? n.at - last[n.h].at : null; n.from = last[n.h] || null; 
    last[n.h] = n; }
  // moved: the hand starts here, or has just travelled. In made-up bars, opening by a single key doesn't count.
  const at = {}; for (const n of notes) if (n.f) { const x = home(n), y = n.from; n.moved = at[n.h] == null || Math.abs(x - at[n.h]) > (step.loose ? 1 : 0) || (y && y.at === n.at && y.f !== n.f); if (n.moved) at[n.h] = x; }
  return { notes, rests, bars: step.music.length, len, beats, unit, sharps };
}

export class Staff {
  constructor(host) { this.host = host; this.marks = new Map(); this.names = false; this.fingers = 'some'; this.fingered = true; }
  load(step) { this.piece = parse(step); this.marks.clear(); this.shape = null; return this.piece.notes; }
  draw(shape) {
    if (shape === this.shape) return false;
    this.shape = shape; const per = shape === 'wide' ? 4 : 2, { notes, rests, bars, len, beats, sharps } = this.piece;
    const W = shape === 'wide' ? 92 : 62, rows = Math.ceil(bars / per), out = [];
    // Leave room above and below for ledger lines
    const top = Math.max(38, ...notes.filter(n => n.h === 'R').map(n => n.at)), low = Math.min(18, ...notes.filter(n => n.h === 'L').map(n => n.at));
    const room = notes.some(n => n.f) ? 2.6 : 0, above = (top - 38) / 2 + 2.6 + room, gap = 6.5, below = (18 - low) / 2 + 2.6 + room, H = above + 4 + gap + 4 + below;
    const g = (name, x, y, attrs = '') => `<g${attrs}><path transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(.004 -.004)" d="${GLYPHS[name]}"/></g>`;
    const ln = (x1, y1, x2, y2, w) => `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke-width="${w}"/>`;
    this.heads = new Map(); const y0 = r => r * (H + 1.5) + above;
    for (let r = 0; r < rows; r++) {
      const T = y0(r), B = T + 4 + gap, yOf = n => (n.h === 'R' ? T + 4 - (n.at - 30) / 2 : B + 4 - (n.at - 18) / 2);
      for (let i = 0; i < 5; i++) out.push(ln(2, T + i, W - 1, T + i, .1), ln(2, B + i, W - 1, B + i, .1));
      out.push(ln(2, T, 2, B + 4, .18), `<path d="M1.6 ${T} C.2 ${T + 3} 1.9 ${T + 5} .5 ${(T + B + 4) / 2} C1.9 ${B - 1} .2 ${B + 1} 1.6 ${B + 4} C.7 ${B + 1} 2.3 ${B - 1.4} .5 ${(T + B + 4) / 2} C2.3 ${T + 5.4} .7 ${T + 3} 1.6 ${T}Z"/>`);
      out.push(g('clefG', 2.8, T + 3), g('clefF', 2.8, B + 1)); let x = 6.4;
      for (let i = 0; i < sharps; i++, x += 1.1) { out.push(g('sharp', x, T + 4 - ([38, 35, 39, 36, 33][i] - 30) / 2), g('sharp', x, B + 4 - ([24, 21, 25, 22, 19][i] - 18) / 2)); }
      if (sharps) x += .4;
      if (!r) { for (const S of [T, B]) out.push(g(beats === 3 ? 'n3' : 'n4', x + .3, S + 2), g('n4', x + .3, S + 4)); x += 2.4; }
      const first = r * per + 1, last = Math.min(bars, first + per - 1), left = x + .8, bw = (W - 1 - left) / per;
      for (let b = first; b <= last; b++) {
        const bx = left + (b - first) * bw, inner = bw - 3.4, X = t => bx + 1.5 + (t - (b - 1) * len) / len * inner;
        out.push(ln(bx + bw, T, bx + bw, B + 4, b === bars ? .5 : .18));
        for (const q of rests.filter(q => q.bar === b)) { const S = q.h === 'R' ? T : B; out.push(q.whole ? `<rect x="${(bx + bw / 2 - .75).toFixed(2)}" y="${S + 1}" width="1.5" height=".55"/>` : g('rest', X(q.time), S + 2)); }
        for (const h of ['R', 'L']) {
          const mine = notes.filter(n => n.bar === b && n.h === h), mid = h === 'R' ? 34 : 22, S = h === 'R' ? T : B, beams = new Map();
          mine.filter(n => n.d === 1 / 8).forEach(n => { const k = Math.floor(n.time * 4 + 1e-6); beams.set(k, [...(beams.get(k) || []), n]); });
          for (const n of mine) {
            const cx = X(n.time), y = yOf(n), kind = n.d >= 1 ? 'whole' : n.d >= .5 ? 'half' : 'quarter', wide = { whole: 1.96, half: 1.38, quarter: 1.3 }[kind];
            for (let d = h === 'R' ? 40 : 28; d <= n.at; d += 2) out.push(ln(cx - .4, S - (d - (h === 'R' ? 38 : 26)) / 2, cx + wide + .4, S - (d - (h === 'R' ? 38 : 26)) / 2, .14));
            for (let d = h === 'R' ? 28 : 16; d >= n.at; d -= 2) out.push(ln(cx - .4, S + 4 + ((h === 'R' ? 30 : 18) - d) / 2, cx + wide + .4, S + 4 + ((h === 'R' ? 30 : 18) - d) / 2, .14));
            out.push(g(kind, cx, y, ` class="n" data-t="${n.t}" data-g="0" data-p="${n.p}" data-h="${h}" data-y="${((S + 2 - y) * 2).toFixed(2)}"`));
            if (n.d === .75 || n.d === .375) out.push(`<circle cx="${(cx + wide + .7).toFixed(2)}" cy="${(y - (n.at % 2 === (h === 'R' ? 0 : 0) ? .5 : 0)).toFixed(2)}" r=".24"/>`);
            out.push(`<text class="name" x="${(cx + wide / 2).toFixed(2)}" y="${h === 'R' ? T - above + 1.5 : B + 4 + below - .4}" text-anchor="middle" font-size="1.9">${letter(n.at)}${SHARPS.slice(0, sharps).includes(n.at % 7) ? '♯' : ''}</text>`);
            if (n.d < 1 && n.d !== 1 / 8) { const up = n.at < mid; out.push(up ? ln(cx + wide - .08, y - .15, cx + wide - .08, y - 3.5, .16) : ln(cx + .08, y + .15, cx + .08, y + 3.5, .16)); }
          }
          const ends = new Map(mine.map(n => { const y = yOf(n), stem = n.d < 1 ? 3.5 : 0, up = n.at < mid; return [n, [y - (up ? stem : 0), y + (up ? 0 : stem)]]; }));
          for (const pair of beams.values()) {
            const up = pair.reduce((s, n) => s + n.at, 0) / pair.length < mid, ys = pair.map(yOf), end = up ? Math.min(...ys) - 3.2 : Math.max(...ys) + 3.2; pair.forEach((n, i) => ends.set(n, up ? [end, ys[i]] : [ys[i], end]));
            const xs = pair.map(n => X(n.time) + (up ? 1.22 : .08)); pair.forEach((n, i) => out.push(ln(xs[i], ys[i], xs[i], end, .16)));
            out.push(`<rect x="${(xs[0] - .08).toFixed(2)}" y="${(up ? end : end - .5).toFixed(2)}" width="${(xs.at(-1) - xs[0] + .16).toFixed(2)}" height=".5"/>`);
          }
          for (const n of mine) if (n.f) { const [hi, lo] = ends.get(n); out.push(`<text class="finger${n.moved ? ' moved' : ''}" x="${(X(n.time) + .65).toFixed(2)}" y="${(h === 'R' ? Math.min(T, hi - .3) - .7 : Math.max(B + 4, lo + .3) + 2).toFixed(2)}" text-anchor="middle" font-size="1.9">${n.f}</text>`); }
        }
      }
    }
    this.host.innerHTML = `<svg xmlns="${NS}" viewBox="0 0 ${W} ${(rows * (H + 1.5) - 1.5).toFixed(2)}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Sheet music" class="fresh" fill="currentColor" stroke="none"><g stroke="currentColor">${out.filter(s => s.startsWith('<line')).join('')}</g>${out.filter(s => !s.startsWith('<line')).join('')}</svg>`;
    this.svg = this.host.querySelector('svg'); this.svg.classList.toggle('named', this.names); this.svg.dataset.fingers = this.fingers;
    for (const e of this.svg.querySelectorAll('g.n')) this.heads.set(`${e.dataset.t}|0|${e.dataset.p}`, [e]);
    const old = [...this.marks]; this.marks.clear(); for (const [k, c] of old) this.paint(k, c);
    return true;
  }
  static key(n) { return `${n.t}|0|${n.p}`; }
  paint(k, c) { const was = this.marks.get(k); if (was === c) return; for (const g of this.heads?.get(k) || []) { if (was) g.classList.remove(was); if (c) g.classList.add(c); } c ? this.marks.set(k, c) : this.marks.delete(k); }
  set(n, c) { this.paint(Staff.key(n), c); }
  clear() { for (const k of [...this.marks.keys()]) this.paint(k, null); }
  frame() {}
  number(which) { this.fingers = which; if (this.svg) this.svg.dataset.fingers = which; } // all, some (only where the hand moves) or none
  show(names) { this.names = names; this.svg?.classList.toggle('named', names); }
}
