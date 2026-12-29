// A strip of piano keys on the screen, for when the real piano isn't connected.
import { tone } from './sound.js';
const black = n => [1, 3, 6, 8, 10].includes(n % 12);
export class Keys {
  constructor(host, on) { this.host = host; this.on = on; this.down = new Set(); this.latch = false; }
  range(notes) { // whole white-key span around the notes, never less than an octave and a half
    let lo = Math.min(...notes) - 1, hi = Math.max(...notes) + 1; while (hi - lo < 18) { lo--; hi++; }
    while (black(lo)) lo--; while (black(hi)) hi++; if (lo === this.lo && hi === this.hi) return; this.lo = lo; this.hi = hi; this.draw();
  }
  draw() {
    this.lift(); const whites = []; for (let n = this.lo; n <= this.hi; n++) if (!black(n)) whites.push(n);
    const w = 100 / whites.length, key = (n, style) => { const b = document.createElement('button'); b.type = 'button'; b.className = `${black(n) ? 'bk' : 'wk'}${n === 60 ? ' mid' : ''}`; b.dataset.n = n; b.style.cssText = style; b.setAttribute('aria-label', n === 60 ? 'Middle C' : `Piano key ${n - this.lo + 1}`); return b; };
    this.host.replaceChildren(...whites.map((n, i) => key(n, `left:${i * w}%;width:${w}%`)), ...Array.from({ length: this.hi - this.lo }, (_, i) => this.lo + i).filter(black).map(n => key(n, `left:${(whites.indexOf(n - 1) + 1) * w - w * 0.31}%;width:${w * 0.62}%`)));
    for (const b of this.host.children) {
      const n = Number(b.dataset.n);
      b.onpointerdown = e => { e.preventDefault(); this.latch && this.down.has(n) ? this.up(n) : this.press(n); };
      b.onpointerup = b.onpointercancel = b.onpointerleave = () => { if (!this.latch && this.down.has(n)) this.up(n); };
      b.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); this.latch && this.down.has(n) ? this.up(n) : this.press(n); } };
      b.onkeyup = () => { if (!this.latch && this.down.has(n)) this.up(n); };
    }
  }
  el(n) { return this.host.querySelector(`[data-n="${n}"]`); }
  press(n) { this.down.add(n); this.el(n)?.classList.add('on'); try { tone(n, 0.6); } catch { /* no sound here */ } this.on.press(n); this.on.held(); }
  up(n) { this.down.delete(n); this.el(n)?.classList.remove('on'); this.on.held(); }
  lift() { for (const n of [...this.down]) this.up(n); }
}
