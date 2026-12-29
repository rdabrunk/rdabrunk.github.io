// Note numbers to names, spelled with flats or sharps to suit the song's key.
const FLAT = ['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
const SHARP = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
export const noteName = (n, sharps) => (sharps ? SHARP : FLAT)[n % 12];
export const isBlack = n => [1,3,6,8,10].includes(n % 12);
export const pitchClass = name => { const f = FLAT.indexOf(name); return f >= 0 ? f : SHARP.indexOf(name); };
// True when every named note is being held, in any octave, and nothing else is.
export function holds(held, names) {
  const have = new Set([...held].map(n => n % 12)), want = new Set(names.map(pitchClass));
  return want.size > 0 && have.size === want.size && [...want].every(p => have.has(p));
}
