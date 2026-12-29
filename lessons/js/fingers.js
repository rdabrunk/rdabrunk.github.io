// Suggests fingers for one hand's line. The spans and most of the costs follow Parncutt and others,
// "An ergonomic model of keyboard fingering for melodic fragments" (1997). It is one way that works, not the only one.
const SPAN = { // semitones from the lower finger to the higher: hardest, comfortable and relaxed limits, right hand
  12: [-5, -3, 1, 5, 8, 10], 13: [-4, -2, 3, 7, 10, 12], 14: [-3, -1, 5, 9, 12, 14], 15: [-1, 1, 7, 10, 13, 15],
  23: [1, 1, 1, 2, 3, 5], 24: [1, 1, 3, 4, 5, 7], 25: [2, 2, 5, 6, 8, 10], 34: [1, 1, 1, 2, 2, 4], 35: [1, 1, 3, 4, 5, 7], 45: [1, 1, 1, 2, 3, 5] };
const black = p => [1, 3, 6, 8, 10].includes(p % 12), F = [1, 2, 3, 4, 5];
export function span(a, b, up) { // how far apart two fingers are when the second plays `up` semitones above the first (left hand: below)
  if (a === b) return null; return a < b ? { by: up, to: SPAN[a * 10 + b] } : { by: -up, to: SPAN[b * 10 + a] };
}
function move(a, b, up, p, q) {
  if (a === b) return up ? 24 : 0; if (!up) return 1.5; // the same key with a new finger is a way to travel, not a default
  const { by, to: [hardLo, lo, easyLo, easyHi, hi, hardHi] } = span(a, b, up), thumb = a === 1 || b === 1, k = thumb ? 1 : 2; let c = 0;
  if (by < hardLo || by > hardHi) return 40;
  c += 2 * (Math.max(0, by - hi) + Math.max(0, lo - by)) + k * (Math.max(0, by - easyHi) + Math.max(0, easyLo - by));
  if (thumb && by < 0) c += black(a === 1 ? p : q) && !black(a === 1 ? q : p) ? 3 : 1;
  return c;
}
export function suggest(notes, h) { // notes: [{ p, at, d }] in order, one at a time; returns a finger for each
  const s = h === 'R' ? 1 : -1, cost = (n, f) => (f > 3 ? 0.5 : 0) + (f === 1 && black(n.p) ? 3 : 0);
  if (!notes.length) return []; if (notes.length === 1) return [3];
  let best = new Map(); for (const f of F) best.set(`0${f}`, { c: cost(notes[0], f), path: [f] });
  for (let i = 1; i < notes.length; i++) {
    const now = new Map(), [y, x] = [notes[i - 1], notes[i]], up = s * (x.p - y.p), ease = y.d >= 0.5 ? 0.5 : 1; // a long note leaves time to move
    for (const [k, w] of best) for (const f of F) {
      const [e, g] = [Number(k[0]), Number(k[1])]; const travel = Math.abs(home({ ...x, h, f }) - home({ ...y, h, f: g }));
      let c = w.c + cost(x, f) + ease * (move(g, f, up, y.p, x.p) + 1.2 * Math.min(4, travel)); // a hand that stays put is easier to read with
      if (e && i > 1) { const z = notes[i - 2], far = s * (x.p - z.p), sp = span(e, f, far); // does the whole hand have to travel?
        if (e === f ? far : sp.by < sp.to[1] || sp.by > sp.to[4]) c += ease * (1 + Math.min(4, e === f ? Math.abs(far) : Math.max(sp.to[1] - sp.by, sp.by - sp.to[4]))); }
      const key = `${g}${f}`; if (!now.has(key) || c < now.get(key).c) now.set(key, { c, path: [...w.path, f] });
    }
    best = now;
  }
  return [...best.values()].sort((a, b) => a.c - b.c)[0].path;
}
// Where the thumb would sit, counted in staff places. When this changes, the hand has moved.
export const home = n => n.h === 'R' ? n.at - n.f + 1 : n.at + n.f - 1;
