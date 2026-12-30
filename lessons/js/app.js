import { Piano } from './piano.js';
import { Score } from './score.js';
import { Follower, prepare } from './follow.js';
import { noteName, holds } from './theory.js';
import { play } from './sound.js';
import { Staff } from './staff.js';
import { Keys } from './keys.js';
import { hint, tally, weakest, forget, fresh, five } from './reading.js';
import { load, save } from './store.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const data = load(); let warned = false;
let lesson, notes, engraved, id, n = 0, hand = 'both', run, drill = 0, learning = null, stop = null, connected = false, hush = 0;
const score = new Score($('score')), staff = new Staff($('score'));
let page = score, names = false, made = null, keysOn = false, keysAsked = null, fingersAsked = null; // the page is either engraved music or a fresh exercise

const say = (t, secs = 6) => { clearTimeout(hush); $('say').textContent = t; if (t && secs) hush = setTimeout(() => { $('say').textContent = ''; }, secs * 1000); };
const keep = () => { if (!save(data) && !warned) { warned = true; say('This browser isn’t saving your progress.'); } };
const step = () => lesson.steps[n];
const drawn = (s = step()) => !!(s?.make || s?.music); // written as text and drawn here, not an engraved picture
const called = p => noteName(p, (step()?.sharps ?? lesson?.sharps) > 0);
const mine = () => (data.pieces[id] ||= { at: 0, seen: [] });

/* ---- one step of a lesson ---- */
function show(k) {
  quiet(); n = Math.max(0, Math.min(k, lesson.steps.length - 1));
  const s = step(); hand = s.hand || 'both'; mine().at = n; keep();
  $('title').textContent = s.title; $('text').textContent = s.text;
  $('answer').hidden = !s.answer; $('hands').hidden = $('again').hidden = !!s.drills;
  $('next').textContent = n === lesson.steps.length - 1 ? 'Done' : 'Next';
  $('steps').replaceChildren(...lesson.steps.map((x, i) => {
    const b = el('button', { type: 'button', className: mine().seen.includes(i) ? 'seen' : '', ariaLabel: `Step ${i + 1}: ${x.title}`, onclick: () => show(i) });
    if (i === n) b.setAttribute('aria-current', 'step'); return b;
  }));
  if (drawn()) {
    if (s.make) made ||= s.make === 'five' ? five() : fresh(weakest(data.reading ||= {})?.gap, Math.random, s);
    page = staff; notes = staff.load(s.make ? made : s); hand = new Set(notes.map(x => x.h)).size > 1 ? 'both' : notes[0].h; $('hands').hidden = !s.make;
    score.shape = null; shape();
  } else { page = score; notes = engraved; staff.shape = null; score.pedal(!!s.pedal); shape(); score.frame(s.bars); }
  $('fresh').hidden = !s.make; $('names').hidden = !drawn(); $('names').setAttribute('aria-pressed', names); staff.show(names); drawFingers();
  restart();
}
function drawFingers() {
  const own = step().fingers || 'some', all = own === 'none' ? fingersAsked === n : fingersAsked === null ? own === 'all' : fingersAsked !== false; // a step that asks you to choose starts without numbers
  $('fingers').hidden = !page.fingered; $('fingers').setAttribute('aria-pressed', all); page.number(all ? 'all' : own === 'none' ? 'none' : 'some');
}
function newBars() { quiet(); if (step().fingers === 'none') fingersAsked = null; made = null; const h = hand; show(n); hand = h; restart(); }
const range = () => step().bars || [1, 99];
function restart() {
  quiet(); drill = 0; page.clear(); say('');
  for (const b of $('hands').children) b.setAttribute('aria-pressed', b.dataset.h === hand);
  const s = step(); run = s.drills ? null : new Follower(notes, { bars: range(), hand, free: lesson.free || [] });
  if (s.mark) for (const x of notes) if (x.p === s.mark && x.h === hand && x.bar >= s.bars[0] && x.bar <= s.bars[1]) score.set(x, 'point');
  drawDrills(); drawKeys(); want();
}
function drawKeys() {
  keysOn = keysAsked ?? (drawn() && !connected);
  $('strip').hidden = !keysOn; $('showkeys').setAttribute('aria-pressed', keysOn);
  if (!keysOn) return keys.lift();
  const d = step().drills; keys.latch = !!d; keys.lift();
  keys.range(d ? [55, 73] : run.notes.map(x => x.p));
}
function want() { if (run && (connected || keysOn)) for (const x of run.open()) page.set(x, 'want'); }
function drawDrills() {
  $('drills').replaceChildren(...(step().drills || []).map((d, i) => el('div', { className: i < drill ? 'done' : i === drill ? 'at' : '' }, el('b', { textContent: d.say }), d.notes.join(' '))));
}
const past = () => { if (!mine().seen.includes(n)) mine().seen.push(n); keep(); };
function forward() {
  past();
  if (n === lesson.steps.length - 1) { go('#/'); return; }
  show(n + 1);
}
function finish() {
  past();
  const r = run.report(), end = connected ? ` Lowest key: again. Highest key: ${step().make ? 'new bars' : 'next'}.` : '';
  const spot = x => `bar ${x.bar}, beat ${x.beat}`;
  let t;
  if (r.wrong[0]) t = `Look again at ${spot(r.wrong[0])}: ${r.wrong[0].notes.map(x => called(x.p)).join(' and ')}.`;
  else if (r.slow[0]) t = `Every note was right. You paused longest before ${spot(r.slow[0])}.`;
  else t = 'Every note was right, and it moved evenly.';
  if (step().make) made = null;
  if (step().make === true) { // keep a light record of which gaps are slow, and lean the next bars on them
    forget(data.reading ||= {}); tally(run, data.reading); keep(); const w = weakest(data.reading);
    t = w ? `${r.clean ? 'Every note was right. ' : ''}${w.name} ${w.how}, so the next bars will have more of them.` : r.clean ? 'Every note was right, and no gap held you up.' : t;
  }
  const x = r.wrong[0] || r.slow[0]; page.clear(); if (x) x.notes.forEach(m => page.set(m, 'want'));
  say(t + end, 0); run = null;
}

/* ---- playing ---- */
function press(p) {
  if (learning) {
    if (learning === 'again') { data.keys.again = p; learning = 'next'; keep(); return say(`${noteName(p)} is Again. Now press the key for Next.`, 0); }
    if (p === data.keys.again) return say('That key is already Again. Press a different one.', 0);
    data.keys.next = p; learning = null; keep(); return say(`${noteName(p)} is Next.`);
  }
  if ($('lesson').hidden) return;
  if (p === data.keys.again) return restart();
  if (p === data.keys.next) return step().make ? newBars() : forward();
  if (stop || !run) return;
  const r = run.press(p);
  if (r.kind === 'wrong') return say(`That was ${called(p)}. ${drawn() ? hint([...r.want].sort((a, b) => Math.abs(a.p - p) - Math.abs(b.p - p))[0], new Set(r.want.map(x => x.h)).size > 1) : `The page has ${[...new Set(r.want.map(x => called(x.p)))].join(' and ')}.`}`, drawn() ? 0 : 4);
  if (r.notes) { say(''); r.notes.forEach(x => page.set(x, 'done')); }
  r.kind === 'finished' ? finish() : want();
}
function held() {
  const h = [...new Set([...piano.held, ...keys.down])].sort((a, b) => a - b); $('heard').textContent = h.map(x => called(x)).join('  ');
  const d = lesson && step()?.drills; if (!d || $('lesson').hidden || drill >= d.length) return;
  if (holds(h, d[drill].notes)) { drill++; if (keys.latch) setTimeout(() => keys.lift(), 700); drawDrills(); if (drill === d.length) { past(); say(connected ? 'Highest key: next.' : '', 0); } }
}
function hear() {
  if (stop) return quiet();
  const pick = notes.filter(x => x.bar >= range()[0] && x.bar <= range()[1] && (hand === 'both' || x.h === hand));
  page.clear(); $('hear').textContent = 'Stop';
  let last = [];
  stop = play(pick, piano.out, { onNote: x => { if (last[0] && last[0].time !== x.time) { last.forEach(y => page.set(y, null)); last = []; } last.push(x); page.set(x, 'done'); }, onEnd: () => { stop = null; restart(); } });
}
function quiet() { if (stop) { stop(); stop = null; page.clear(); } $('hear').textContent = 'Hear it'; }

const piano = new Piano({
  status(kind, text) {
    connected = kind === 'ok';
    for (const b of [$('connect'), $('connect2')]) { b.textContent = connected ? 'Piano connected' : 'Connect piano'; b.classList.toggle('ok', connected); }
    if (lesson && !$('lesson').hidden) restart(); say(connected ? `Listening to ${text}.` : text);
  },
  press, notes: held
});

const keys = new Keys($('strip'), { press, held });

/* ---- screens ---- */
const shape = () => { const L = $('lesson'); page.draw((L.clientWidth || innerWidth) > (L.clientHeight || innerHeight) ? 'wide' : 'tall'); };
let here = location.hash;
const go = to => { here = to; try { window.history.pushState(null, '', to); } catch { /* some viewers don't allow it */ } return route(); };
async function pathScreen() {
  quiet(); $('lesson').hidden = true; $('path').hidden = false; $('lesson').after($('say')); say(''); document.title = 'Piano lessons';
  const list = await (await fetch('pieces/index.json', { cache: 'no-cache' })).json();
  const cell = (p, label, title) => {
    const d = data.pieces[p.id], box = el('div', { className: p.ready ? 'cell ready' : 'cell' }, el('p', { className: 'kind', textContent: label }), el('h3', { textContent: title }), el('p', { textContent: p.note }));
    box.append(p.ready ? el('button', { className: 'main', type: 'button', textContent: d?.seen.length ? 'Continue' : 'Start', onclick: () => go(`#/${p.id}`) }) : el('span', { className: 'later', textContent: 'Not written yet' }));
    return box;
  };
  $('pieces').replaceChildren(...list.map(s => el('li', {}, el('div', { className: 'skill' }, el('h2', { textContent: s.skill }), el('p', { textContent: s.why })), cell(s.prep, s.prep.kind, s.prep.title), cell(s.piece, s.piece.kind || 'Piece', s.piece.by ? `${s.piece.by}, ${s.piece.title}` : s.piece.title))));
}
async function lessonScreen(to) {
  const base = `pieces/${to}`, get = async f => (await fetch(`${base}/${f}`, { cache: 'no-cache' })).json();
  if (id !== to) {
    const l = await get('lesson.json'); let m = [];
    if (l.kind !== 'reading') [m] = await Promise.all([get('notes.json'), score.load(base)]);
    lesson = l; id = to; keysAsked = null; fingersAsked = null; made = null; notes = engraved = prepare(m, l.time);
  }
  $('path').hidden = true; $('lesson').hidden = false;
  $('name').textContent = lesson.title; $('words').after($('say')); $('credit').textContent = lesson.credit; document.title = lesson.title;
  show(mine().seen.length >= lesson.steps.length ? 0 : mine().at);
}
export async function route() {
  const to = here.slice(2);
  try { await (/^[a-z]+$/.test(to) ? lessonScreen(to) : pathScreen()); } catch { say('That page couldn’t load. Check the connection, then reload.', 0); }
}

$('connect').onclick = $('connect2').onclick = () => piano.connect();
$('again').onclick = restart; $('next').onclick = forward; $('hear').onclick = hear;
$('fresh').onclick = newBars; $('names').onclick = () => { names = !names; staff.show(names); $('names').setAttribute('aria-pressed', names); };
$('fingers').onclick = () => { const on = $('fingers').getAttribute('aria-pressed') !== 'true'; fingersAsked = on ? n : false; drawFingers(); };
$('showkeys').onclick = () => { keysAsked = !keysOn; restart(); };
$('answer').onclick = () => { $('text').textContent = step().answer; $('answer').hidden = true; };
for (const b of $('hands').children) b.onclick = () => { hand = b.dataset.h; restart(); };
$('keys').onclick = () => { if (!connected) return say('Connect the piano first.'); learning = 'again'; say('Press the piano key you want for Again.', 0); };
window.addEventListener('hashchange', () => { here = location.hash; route(); });
$('back').onclick = e => { e.preventDefault(); go('#/'); };
window.addEventListener('resize', () => { if (!$('lesson').hidden) shape(); });
const wake = () => navigator.wakeLock?.request('screen').catch(() => {}); wake();
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
export { go, show };
export const started = route();
