// Draws the printed music and colours notes on it. Each shape (tall, wide) is engraved ahead of time.
const NS = 'http://www.w3.org/2000/svg';
export class Score {
  constructor(host) { this.host = host; this.marks = new Map(); this.fingers = 'some'; this.foot = false; }
  async load(base) {
    const get = f => fetch(`${base}/${f}`, { cache: 'no-cache' });
    const [tall, wide, bars] = await Promise.all([get('tall.svg').then(r => r.text()), get('wide.svg').then(r => r.text()), get('bars.json').then(r => r.json())]);
    this.fingered = /class="finger/.test(tall); this.art = { tall, wide }; this.bars = bars; this.shape = this.range = null; this.marks.clear();
  }
  draw(shape) {
    if (shape === this.shape) return false;
    this.shape = shape; this.host.innerHTML = this.art[shape]; this.svg = this.host.querySelector('svg');
    this.svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    this.svg.setAttribute('role', 'img'); this.svg.setAttribute('aria-label', 'Sheet music');
    this.svg.dataset.fingers = this.fingers; this.svg.classList.toggle('foot', this.foot); this.heads = new Map();
    for (const g of this.svg.querySelectorAll('g.n')) {
      const k = `${g.dataset.t}|${g.dataset.g}|${g.dataset.p}`; this.heads.set(k, [...(this.heads.get(k) || []), g]);
    }
    this.band = this.svg.insertBefore(document.createElementNS(NS, 'g'), this.svg.firstChild); this.band.setAttribute('class', 'band');
    if (this.range) this.frame(this.range);
    const old = [...this.marks]; this.marks.clear(); for (const [k, c] of old) this.paint(k, c);
    return true;
  }
  static key(n) { return `${n.t}|${n.g ? 1 : 0}|${n.p}`; }
  paint(k, c) {
    const was = this.marks.get(k); if (was === c) return;
    for (const g of this.heads.get(k) || []) { if (was) g.classList.remove(was); if (c) g.classList.add(c); }
    c ? this.marks.set(k, c) : this.marks.delete(k);
  }
  set(n, c) { this.paint(Score.key(n), c); }
  clear() { for (const k of [...this.marks.keys()]) this.paint(k, null); }
  number(which) { this.fingers = which; if (this.svg) this.svg.dataset.fingers = which; } // all, some (only where the hand moves) or none
  pedal(on) { this.foot = on; this.svg?.classList.toggle('foot', on); }
  frame(range) { // a tint behind the bars you're working on
    this.range = range; this.band.replaceChildren();
    const rows = [];
    for (let b = range[0]; b <= range[1]; b++) {
      const [x0, y0, x1, y1] = this.bars[this.shape][b]; const r = rows.at(-1);
      if (r && r[1] === y0) r[2] = x1; else rows.push([x0, y0, x1, y1]);
    }
    for (const [x0, y0, x1, y1] of rows) {
      const r = document.createElementNS(NS, 'rect');
      for (const [k, v] of Object.entries({ x: x0, y: y0, width: x1 - x0, height: y1 - y0, rx: 0.8 })) r.setAttribute(k, v);
      this.band.append(r);
    }
  }
}
