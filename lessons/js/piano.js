// The piano, over USB. Needs a browser with Web MIDI on a secure (https) address.
export class Piano {
  constructor(on) { this.on = on; this.held = new Set(); this.pedal = false; }
  async connect() {
    if (!navigator.requestMIDIAccess) return this.on.status('none', 'This browser can’t hear a piano. On an iPad, open this page in MIDIWeb Browser.');
    try { this.access = await navigator.requestMIDIAccess(); }
    catch { return this.on.status('refused', 'The browser didn’t allow the piano. Tap to try again.'); }
    this.access.onstatechange = () => this.listen();
    this.listen();
  }
  get out() { return [...(this.access?.outputs?.values() || [])].find(o => o.state !== 'disconnected') || null; }
  listen() {
    const ins = [...this.access.inputs.values()].filter(i => i.state !== 'disconnected');
    for (const i of ins) i.onmidimessage = e => this.hear(e.data);
    if (!ins.length) { this.held.clear(); this.on.notes(); }
    this.on.status(ins.length ? 'ok' : 'waiting', ins.length ? ins.map(i => i.name || 'Piano').join(', ') : 'No piano found yet. Plug in the USB cable and switch it on.');
  }
  hear([status, n, v]) {
    const kind = status & 0xf0;
    if (kind === 0x90 && v > 0) { if (this.held.has(n)) return; this.held.add(n); this.on.press(n, v); this.on.notes(); } // some pianos send each key twice, once per layered voice
    else if (kind === 0x80 || kind === 0x90) { this.held.delete(n); this.on.notes(); }
    else if (kind === 0xb0 && n === 64) { this.pedal = v >= 64; this.on.notes(); }
  }
}
