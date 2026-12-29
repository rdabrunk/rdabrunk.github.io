// Progress stays in this browser, on this device. Nothing is sent anywhere.
const KEY = 'piano-lessons.v1';
const blank = () => ({ pieces: {}, keys: { again: 21, next: 108 } });
let memory;
export function load() { try { memory = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { memory ||= blank(); } return memory; }
export function save(d) { memory = d; try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } }
