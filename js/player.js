// Listening to the Bible inside the app, in the KJV, BSB or WEB: plays only the verses of a reading, goes on to the next one, and can repeat.
// It can also play the full chapter, or verses that the listener chooses, and keep going into the chapters that follow.
// audio/kjv.json holds one recording for each chapter. audio/bsb.json and audio/web.json hold pieces of the days' recordings,
// each with its first verse. All of them hold the second at which each verse begins.
import { esc, dash } from './text.js';
import { find, audio, bookName, using } from './bible.js';
import { getPref, setPref } from './store.js';

const ICON = { play: 'M8 5v14l11-7z', pause: 'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z', back: 'M6 5v14M19 5l-9 7 9 7z', next: 'M18 5v14M5 5l9 7-9 7z', tune: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.500v5M8 14.500v5', close: 'M6 6l12 12M18 6L6 18' };
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const sound = new Audio();
export const playing = () => !sound.paused;
let data = { base: '', chapters: {} }, bar, voice = 'KJV', queue = [], at = 0, part = 0, wanted = 0;

const pieces = { BSB: {}, WEB: {} };
export const VOICES = { KJV: 'King James Version', BSB: 'Berean Standard Bible', WEB: 'World English Bible' };
const get = async name => { try { const r = await fetch(`audio/${name}.json`); return r.ok ? await r.json() : null; } catch { return null; /* no recordings: the Bible Gateway links still work */ } };
export async function loadAudio() {
  const [kjv, bsb, web] = await Promise.all(['kjv', 'bsb', 'web'].map(get));
  if (kjv) data = kjv;
  if (bsb) pieces.BSB = bsb;
  if (web) pieces.WEB = web;
}

/** The stretches of sound that make up a reading, or nothing if one of its chapters is not recorded in this version. */
function parts(ref, v = voice) {
  const { book, c1, v1, c2, v2 } = find(ref), last = c2 || c1, list = [];
  for (let c = c1; c <= last; c++) {
    const ch = data.chapters[`${book + 1}.${c}`];
    if (!ch) return null;
    const [file, times] = ch, end = times.length - 1; // the last number is where the chapter ends
    const first = c === c1 && v1 > 1 ? v1 : 1, final = c === last && v2 && v2 < end ? v2 : end;
    if (v === 'KJV') { list.push({ src: data.base + file, book: book + 1, c, times, from: first > 1 ? times[first - 1] : 0, to: final < end ? times[final] : times[end] }); continue; }
    let next = first;
    for (const [name, start, v0, t] of pieces[v].chapters?.[`${book + 1}.${c}`] || []) {
      const v9 = v0 + t.length - 2; // the last verse of this piece
      if (next < v0 || next > v9 || next > final) continue;
      list.push({ src: pieces[v].base + name, book: book + 1, c, times: [...Array(v0 - 1).fill(-1), ...t], from: next === v0 ? start : t[next - v0], to: final < v9 ? t[final - v0 + 1] : t.at(-1) });
      next = v9 + 1;
    }
    if (next <= final) return null;
  }
  return list;
}
export const canPlay = (refs, v = 'KJV') => refs.every(r => parts(r, v));

/** Plays in the version asked for, or the one on the page, or the one the reader chose. Where that is not recorded: the KJV. */
export function play(refs, start = 0, p = 0, ahead = 0, quiet = false, v = onPage().length ? using() : getPref('version', 'KJV')) {
  voice = VOICES[v] && canPlay(refs, v) ? v : 'KJV';
  queue = refs.map(ref => ({ ref, now: ref, kind: 'passage', parts: parts(ref) }));
  bar.hidden = false; document.documentElement.classList.add('playing');
  go(start, p, ahead, quiet);
}
/** Changes the version, and goes on from the verse that was being read. */
function speak(v) {
  const on = !sound.paused, [b, c, n] = shown.split('.').map(Number);
  voice = v;
  for (const x of queue) x.parts = parts(x.now);
  const list = queue[at].parts, p = shown ? list.findIndex(s => s.book === b && s.c === c && s.times[n - 1] >= s.from - .01 && s.times[n - 1] < s.to) : -1;
  go(at, Math.max(0, p), p < 0 ? 0 : list[p].times[n - 1] - list[p].from, !on);
}
/** Gets a reading ready, for the listener to press Play. A phone does not let a page play sound by itself. */
export const cue = refs => canPlay(refs) && play(refs, 0, 0, 0, true, 'KJV');

/* ---------- What to play, and what happens at the end ---------- */
const count = (b, c) => data.chapters[`${b}.${c}`]?.[1].length - 1 || 0;
/** Every verse of the chapters that a reading touches, as [chapter, verse]. */
function allVerses(ref) {
  const { book, c1, c2 } = find(ref), list = [];
  for (let c = c1; c <= (c2 || c1); c++) for (let v = 1; v <= count(book + 1, c); v++) list.push([c, v]);
  return list;
}
const wholeOf = ref => { const { book, c1, c2 } = find(ref); return `${bookName(book + 1)} ${c1}${c2 > c1 ? '-' + c2 : ''}`; };
/** Where a reading begins and ends, as places in allVerses. */
function ends(ref) {
  const { c1, v1, c2, v2 } = find(ref), list = allVerses(ref), last = c2 || c1;
  return [list.findIndex(x => x[0] === c1 && x[1] === v1), v2 ? list.findIndex(x => x[0] === last && x[1] === v2) : list.length - 1];
}
const isPart = ref => { const [a, z] = ends(ref); return a > 0 || z < allVerses(ref).length - 1; };
function between(ref, a, z) {
  const list = allVerses(ref), [c1, v1] = list[a], [c2, v2] = list[z], b = bookName(find(ref).book + 1);
  return c1 === c2 ? `${b} ${c1}:${v1}${v2 > v1 ? '-' + v2 : ''}` : `${b} ${c1}:${v1}-${c2}:${v2}`;
}
/** Changes what is played: the passage, the full chapter, or chosen verses. */
function choose(kind, now) {
  const x = queue[at]; Object.assign(x, { kind, now, parts: parts(now) }); finished = false;
  const on = !sound.paused; go(at, 0, 0, !on);
}
/** After this reading: the rest of its chapter, or the chapter after it. */
function following(ref) {
  const { book, c1, c2, v2 } = find(ref), b = book + 1, last = c2 || c1, n = count(b, last);
  const ref2 = v2 && v2 < n ? `${bookName(b)} ${last}:${v2 + 1}${n > v2 + 1 ? '-' + n : ''}`
    : count(b, last + 1) ? `${bookName(b)} ${last + 1}` : data.last?.[b] === last && count(b + 1, 1) ? `${bookName(b + 1)} 1` : '';
  return ref2 && canPlay([ref2], voice) ? ref2 : '';
}
/** off, one (repeat this), all (repeat all), on (keep going). One reading and several do not have the same choices. */
const END = { off: 'Stop', one: 'Repeat it', all: 'Repeat all', on: 'Keep going' };
const choices = () => queue.length > 1 ? ['off', 'one', 'all'] : ['off', 'one', 'on'];
function atEnd() { const m = getPref('repeat', 'off'); return choices().includes(m) ? m : m === 'all' ? 'one' : 'off'; }

function go(i, p = 0, ahead = 0, quiet = false) {
  at = i; part = p; finished = false;
  const s = queue[at].parts[part];
  wanted = s.from + ahead;
  if (loaded !== s.src) { const old = sound.src; loaded = s.src; sound.src = ready.get(s.src) || s.src; if (old.startsWith('blob:')) { URL.revokeObjectURL(old); for (const [k, v] of ready) if (v === old) ready.delete(k); } } else sound.currentTime = wanted;
  bar.querySelector('.wait').textContent = '';
  if (quiet) sound.pause(); else sound.play().catch(e => { if (e.name !== 'AbortError') draw(); });
  if (!moving) place(wanted);
  draw();
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: dash(queue[at].now), artist: 'Through The Whole Bible', album: VOICES[voice], artwork: [{ src: 'icons/ttwb-512.png', sizes: '512x512', type: 'image/png' }] });
}
/* ---------- While the phone is locked ----------
   A gap between two recordings can make a phone put the page to sleep, so the next one is fetched before this one ends. */
const ready = new Map();
let loaded = '';
function nextSound() {
  const mode = atEnd(), list = queue[at].parts;
  if (part + 1 < list.length) return list[part + 1].src;
  if (mode === 'one') return list[0].src;
  if (at + 1 < queue.length) return queue[at + 1].parts[0].src;
  if (mode === 'all') return queue[0].parts[0].src;
  const ref = mode === 'on' && following(queue[at].now);
  return ref ? parts(ref)[0].src : '';
}
async function prepare() {
  const src = nextSound();
  if (!src || src === loaded || ready.has(src)) return;
  ready.set(src, '');
  try { const r = await fetch(src); if (!r.ok) throw 0; ready.set(src, URL.createObjectURL(await r.blob())); } catch { ready.delete(src); }
}
/** Tells the phone what is playing, so that it shows the controls on the lock screen and lets the sound go on. */
function tell() {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.playbackState = !queue.length ? 'none' : sound.paused ? 'paused' : 'playing';
  if (!queue.length) return;
  const all = total(), done = queue[at].parts.slice(0, part).reduce((n, x) => n + long(x), 0) + sound.currentTime - queue[at].parts[part].from;
  try { navigator.mediaSession.setPositionState({ duration: all, playbackRate: 1, position: Math.max(0, Math.min(all, done)) }); } catch { /* not on this phone */ }
}
function ended() {
  const mode = atEnd();
  const next = queue[at].parts[part + 1];
  // The next chapter follows in the same recording: let it run on, without a jump.
  if (next && next.src === loaded && !sound.ended && Math.abs(sound.currentTime - next.from) < 1) { part++; return draw(); }
  if (next) return go(at, part + 1);
  if (mode === 'one') return go(at);
  if (at + 1 < queue.length) return go(at + 1);
  if (mode === 'all') return go(0);
  if (mode === 'on') { const ref = following(queue[at].now); if (ref) return play([ref], 0, 0, 0, false, voice); }
  sound.pause(); wanted = queue[at].parts[part].from; part = 0; at = 0; finished = true; draw();
  if (mode === 'on') bar.querySelector('.wait').textContent = `The next chapter is not recorded yet${voice === 'KJV' ? '' : ' in the ' + voice}.`;
}
let finished = false;

/* ---------- The line: tap it or drag it to another place in the reading ---------- */
let moving = false;
const long = x => x.to - x.from;
const total = () => queue[at].parts.reduce((n, x) => n + long(x), 0);
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function showPlace(done) {
  const all = total(), line = bar.querySelector('.seek'), f = Math.max(0, Math.min(1, done / all));
  line.style.setProperty('--at', f * 100 + '%');
  line.setAttribute('aria-valuetext', clock(done) + ' of ' + clock(all));
  bar.querySelector('.t0').textContent = clock(Math.max(0, done)); bar.querySelector('.t1').textContent = clock(all);
  return f;
}
const place = t => { bar.querySelector('.seek').value = showPlace(queue[at].parts.slice(0, part).reduce((n, x) => n + long(x), 0) + t - queue[at].parts[part].from) * 1000; };
function jump(seconds) {
  const list = queue[at].parts;
  let p = 0, left = Math.min(seconds, total() - 1);
  while (p < list.length - 1 && left >= long(list[p])) left -= long(list[p++]);
  go(at, p, Math.max(0, left));
}

/* ---------- Listening from a verse that the reader chose on the page ---------- */
const onPage = () => document.querySelector('.kjv[data-refs]')?.dataset.refs.split('|') || [];
export const canHear = () => { const refs = onPage(); return refs.length > 0 && canPlay(refs); };
export function hear(key) {
  const [b, c, v] = key.split('.').map(Number), refs = onPage();
  const v0 = canPlay(refs, using()) ? using() : 'KJV', list = refs.map(r => parts(r, v0)), i = list.findIndex(l => l.some(holds)), p = list[i]?.findIndex(holds);
  function holds(s) { const t = s.times[v - 1]; return s.book === b && s.c === c && t >= s.from - .01 && t < s.to; }
  if (i < 0) return;
  play(refs, i, p, list[i][p].times[v - 1] - list[i][p].from, false, v0);
}

function toggle() {
  if (finished) { finished = false; return go(0); }
  sound.paused ? sound.play().catch(() => {}) : sound.pause();
}
function stop() { sound.pause(); queue = []; tell(); finished = false; bar.hidden = true; document.documentElement.classList.remove('playing'); mark(''); }

let shown = '';
/** Shows which verse is being read, on the page and in the bar. */
function mark(key) {
  if (key === shown) return;
  shown = key;
  document.querySelectorAll('.now-heard').forEach(x => x.classList.remove('now-heard'));
  if (key) document.querySelector(`[data-v="${key}"]`)?.classList.add('now-heard');
}
export const remark = () => { const k = shown; shown = ''; mark(k); };

function draw() {
  if (!queue.length) return;
  const x = queue[at], on = !sound.paused;
  bar.querySelector('.title').textContent = `${dash(x.now)}, ${voice}`;
  const b = bar.querySelector('[data-p=toggle]'); b.innerHTML = svg(on ? ICON.pause : ICON.play); b.setAttribute('aria-label', on ? 'Pause' : 'Play');
  const open = getPref('panel', 'open') === 'open', o = bar.querySelector('[data-p=panel]');
  o.setAttribute('aria-expanded', open); o.querySelector('span').textContent = open ? 'Hide choices' : 'Choices';
  bar.querySelector('.choices').hidden = !open;
  if (open) drawChoices(x);
  bar.querySelector('[data-p=next]').disabled = at + 1 >= queue.length;
}

let drawn = '';
function drawChoices(x) {
  const key = [at, queue.length, x.ref, x.now, x.kind, atEnd(), part, voice].join('|');
  if (key === drawn) return;
  drawn = key;
  const pick = (name, value, text, on) => `<button data-${name}="${esc(value)}" aria-pressed="${on}">${esc(text)}</button>`;
  const bibles = Object.keys(VOICES).filter(v => queue.every(q => parts(q.now, v)));
  const list = allVerses(x.ref), [a, z] = ends(x.now), many = find(x.ref).c2 > find(x.ref).c1;
  const options = now => list.map(([c, v], i) => `<option value="${i}"${i === now ? ' selected' : ''}>${many ? c + ':' : ''}${v}</option>`).join('');
  const chapter = audio(x.now)[Math.min(part, audio(x.now).length - 1)];
  bar.querySelector('.choices').innerHTML = `${bibles.length > 1 ? `<fieldset><legend>Bible</legend><div>${bibles.map(v => pick('voice', v, v, v === voice)).join('')}</div></fieldset>` : ''}<fieldset><legend>Play</legend><div>${pick('kind', 'passage', dash(x.ref), x.kind === 'passage')}${isPart(x.ref) && canPlay([wholeOf(x.ref)], voice) ? pick('kind', 'chapter', many ? 'Full chapters' : 'Full chapter', x.kind === 'chapter') : ''}${canPlay([wholeOf(x.ref)], voice) ? pick('kind', 'verses', 'Choose verses', x.kind === 'verses') : ''}</div>
    ${x.kind === 'verses' ? `<p class="range"><label>From verse <select data-end="a">${options(a)}</select></label><label>to verse <select data-end="z">${options(z)}</select></label></p>` : ''}</fieldset>
    <fieldset><legend>At the end</legend><div>${choices().map(m => pick('after', m, m === 'one' && queue.length > 1 ? 'Repeat this one' : END[m], m === atEnd())).join('')}</div></fieldset>
    <a class="mclean" href="${esc(chapter.href)}" target="_blank" rel="noopener">Hear all of ${esc(chapter.name)} read by Max McLean, on Bible Gateway</a>`;
}

export function startPlayer() {
  document.querySelector('.tabs').insertAdjacentHTML('beforebegin', `<section class="player" aria-label="Player" hidden>
    <div class="ptop"><div><b class="title"></b><span class="wait" role="status"></span></div><button data-p="close" aria-label="Stop and close">${svg(ICON.close)}</button></div>
    <div class="seekrow"><span class="t0"></span><input class="seek" type="range" min="0" max="1000" value="0" aria-label="Place in the reading"><span class="t1"></span></div>
    <div class="pkeys"><button data-p="back" aria-label="Start again, or the reading before">${svg(ICON.back)}</button><button data-p="toggle" class="main"></button><button data-p="next" aria-label="Next reading">${svg(ICON.next)}</button><button data-p="panel" class="rep">${svg(ICON.tune)}<span></span></button></div><div class="choices"></div></section>`);
  bar = document.querySelector('.player');
  const act = {
    toggle, close: stop,
    back: () => { finished = false; const s = queue[at].parts[0]; part === 0 && sound.currentTime - s.from < 3 && at ? go(at - 1) : go(at); },
    next: () => { finished = false; if (at + 1 < queue.length) go(at + 1); },
panel: () => { setPref('panel', getPref('panel', 'open') === 'open' ? 'closed' : 'open'); drawn = ''; draw(); },
  };
  bar.addEventListener('click', e => {
    act[e.target.closest('[data-p]')?.dataset.p]?.();
    const k = e.target.closest('[data-kind]')?.dataset.kind, end = e.target.closest('[data-after]')?.dataset.after, x = queue[at];
    const say = e.target.closest('[data-voice]')?.dataset.voice;
    if (say && say !== voice) { finished = false; speak(say); bar.querySelector(`[data-voice="${say}"]`)?.focus({ preventScroll: true }); }
    if (k) choose(k, k === 'passage' ? x.ref : k === 'chapter' ? wholeOf(x.ref) : x.now);
    if (end) { setPref('repeat', end); bar.querySelector('.wait').textContent = ''; draw(); }
    if (k || end) bar.querySelector(k ? `[data-kind="${k}"]` : `[data-after="${end}"]`)?.focus({ preventScroll: true });
  });
  bar.addEventListener('change', e => {
    const end = e.target.dataset.end; if (!end) return;
    let [a, z] = ['a', 'z'].map(n => +bar.querySelector(`[data-end=${n}]`).value);
    if (a > z) end === 'a' ? z = a : a = z;
    choose('verses', between(queue[at].ref, a, z)); bar.querySelector(`[data-end=${end}]`)?.focus({ preventScroll: true });
  });
  const line = bar.querySelector('.seek');
  line.addEventListener('input', () => { moving = true; showPlace(line.value / 1000 * total()); });
  line.addEventListener('change', () => { moving = false; jump(line.value / 1000 * total()); });
  sound.addEventListener('loadedmetadata', () => { sound.currentTime = wanted; });
  for (const e of ['play', 'pause', 'seeked']) sound.addEventListener(e, () => { draw(); tell(); });
  sound.addEventListener('waiting', () => { bar.querySelector('.wait').textContent = 'Loading…'; });
  sound.addEventListener('playing', () => { bar.querySelector('.wait').textContent = ''; tell(); });
  sound.addEventListener('error', () => { if (queue.length) { loaded = ''; bar.querySelector('.wait').textContent = navigator.onLine ? 'The recording could not be opened. Try again later.' : 'Listening needs internet.'; draw(); } });
  sound.addEventListener('ended', () => queue.length && !finished && ended());
  sound.addEventListener('timeupdate', () => {
    if (!queue.length || finished || sound.seeking) return;
    const s = queue[at].parts[part], t = sound.currentTime;
    if (loaded !== s.src) return;
    if (t >= s.to) return ended();
    if (s.to - t < 90) prepare();
    const v = s.times.findLastIndex((x, i) => i < s.times.length - 1 && x <= t + .15) + 1;
    mark(v ? `${s.book}.${s.c}.${v}` : '');
    if (!moving) place(t);
  });
  if ('mediaSession' in navigator) for (const [k, f] of [['play', () => sound.paused && toggle()], ['pause', () => sound.pause()], ['stop', stop], ['previoustrack', act.back], ['nexttrack', act.next], ['seekto', d => jump(d.seekTime)], ['seekbackward', () => jump(Math.max(0, line.value / 1000 * total() - 10))], ['seekforward', () => jump(line.value / 1000 * total() + 10)]]) try { navigator.mediaSession.setActionHandler(k, f); } catch { /* not on this phone */ }
}
