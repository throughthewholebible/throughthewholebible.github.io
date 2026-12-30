// Listening to the KJV inside the app: plays only the verses of a reading, goes on to the next one, and can repeat.
// The recordings stay on their own website. audio/kjv.json holds the second at which each verse begins.
import { esc, dash } from './text.js';
import { find } from './bible.js';
import { getPref, setPref } from './store.js';

const ICON = { play: 'M8 5v14l11-7z', pause: 'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z', back: 'M6 5v14M19 5l-9 7 9 7z', next: 'M18 5v14M5 5l9 7-9 7z', repeat: 'M4 12V9a3 3 0 0 1 3-3h12M16 3l3 3-3 3M20 12v3a3 3 0 0 1-3 3H5M8 21l-3-3 3-3', close: 'M6 6l12 12M18 6L6 18' };
const REPEAT = { off: 'Repeat: off', one: 'Repeat: this reading', all: 'Repeat: all' };
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const sound = new Audio();
export const playing = () => !sound.paused;
let data = { base: '', chapters: {} }, bar, queue = [], at = 0, part = 0, wanted = 0;

export async function loadAudio() { try { const r = await fetch('audio/kjv.json'); if (r.ok) data = await r.json(); } catch { /* no recordings: the Bible Gateway links still work */ } }

/** The stretches of sound that make up a reading, or nothing if one of its chapters is not timed yet. */
function parts(ref) {
  const { book, c1, v1, c2, v2 } = find(ref), last = c2 || c1, list = [];
  for (let c = c1; c <= last; c++) {
    const ch = data.chapters[`${book + 1}.${c}`];
    if (!ch) return null;
    const [file, times] = ch, end = times.length - 1; // the last number is where the chapter ends
    list.push({ src: data.base + file, book: book + 1, c, times,
      from: c === c1 && v1 > 1 ? times[v1 - 1] : 0,
      to: c === last && v2 && v2 < end ? times[v2] : times[end] });
  }
  return list;
}
export const canPlay = refs => refs.every(parts);

export function play(refs, start = 0, p = 0, ahead = 0) {
  queue = refs.map(ref => ({ ref, parts: parts(ref) }));
  bar.hidden = false; document.documentElement.classList.add('playing');
  go(start, p, ahead);
}
function go(i, p = 0, ahead = 0) {
  at = i; part = p; finished = false;
  const s = queue[at].parts[part];
  wanted = s.from + ahead;
  if (sound.src !== new URL(s.src, location).href) sound.src = s.src; else sound.currentTime = wanted;
  bar.querySelector('.wait').textContent = '';
  sound.play().catch(e => { if (e.name !== 'AbortError') draw(); });
  if (!moving) place(wanted);
  draw();
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: dash(queue[at].ref), artist: 'Through The Whole Bible', album: 'King James Version', artwork: [{ src: 'icons/ttwb-512.png', sizes: '512x512', type: 'image/png' }] });
}
function ended() {
  const mode = getPref('repeat', 'off');
  if (part + 1 < queue[at].parts.length) return go(at, part + 1);
  if (mode === 'one') return go(at);
  if (at + 1 < queue.length) return go(at + 1);
  if (mode === 'all') return go(0);
  sound.pause(); wanted = queue[at].parts[part].from; part = 0; at = 0; finished = true; draw();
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
  const list = refs.map(parts), i = list.findIndex(l => l.some(holds)), p = list[i]?.findIndex(holds);
  function holds(s) { const t = s.times[v - 1]; return s.book === b && s.c === c && t >= s.from - .01 && t < s.to; }
  if (i < 0) return;
  play(refs, i, p, list[i][p].times[v - 1] - list[i][p].from);
}

function toggle() {
  if (finished) { finished = false; return go(0); }
  sound.paused ? sound.play().catch(() => {}) : sound.pause();
}
function stop() { sound.pause(); queue = []; finished = false; bar.hidden = true; document.documentElement.classList.remove('playing'); mark(''); }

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
  const mode = getPref('repeat', 'off'), on = !sound.paused;
  bar.querySelector('.title').textContent = dash(queue[at].ref);
  const b = bar.querySelector('[data-p=toggle]'); b.innerHTML = svg(on ? ICON.pause : ICON.play); b.setAttribute('aria-label', on ? 'Pause' : 'Play');
  const r = bar.querySelector('[data-p=repeat]'); r.querySelector('span').textContent = REPEAT[mode]; r.classList.toggle('set', mode !== 'off');
  bar.querySelector('[data-p=next]').disabled = at + 1 >= queue.length;
}

export function startPlayer() {
  document.querySelector('.tabs').insertAdjacentHTML('beforebegin', `<section class="player" aria-label="Player" hidden>
    <div class="ptop"><div><b class="title"></b><span class="wait" role="status"></span></div><button data-p="close" aria-label="Stop and close">${svg(ICON.close)}</button></div>
    <div class="seekrow"><span class="t0"></span><input class="seek" type="range" min="0" max="1000" value="0" aria-label="Place in the reading"><span class="t1"></span></div>
    <div class="pkeys"><button data-p="back" aria-label="Start again, or the reading before">${svg(ICON.back)}</button><button data-p="toggle" class="main"></button><button data-p="next" aria-label="Next reading">${svg(ICON.next)}</button><button data-p="repeat" class="rep">${svg(ICON.repeat)}<span></span></button></div></section>`);
  bar = document.querySelector('.player');
  const act = {
    toggle, close: stop,
    back: () => { finished = false; const s = queue[at].parts[0]; part === 0 && sound.currentTime - s.from < 3 && at ? go(at - 1) : go(at); },
    next: () => { finished = false; if (at + 1 < queue.length) go(at + 1); },
    repeat: () => { const m = Object.keys(REPEAT); setPref('repeat', m[(m.indexOf(getPref('repeat', 'off')) + 1) % m.length]); draw(); },
  };
  bar.addEventListener('click', e => act[e.target.closest('[data-p]')?.dataset.p]?.());
  const line = bar.querySelector('.seek');
  line.addEventListener('input', () => { moving = true; showPlace(line.value / 1000 * total()); });
  line.addEventListener('change', () => { moving = false; jump(line.value / 1000 * total()); });
  sound.addEventListener('loadedmetadata', () => { sound.currentTime = wanted; });
  sound.addEventListener('play', draw); sound.addEventListener('pause', draw);
  sound.addEventListener('waiting', () => { bar.querySelector('.wait').textContent = 'Loading…'; });
  sound.addEventListener('playing', () => { bar.querySelector('.wait').textContent = ''; });
  sound.addEventListener('error', () => { if (queue.length) { bar.querySelector('.wait').textContent = navigator.onLine ? 'The recording could not be opened. Try again later.' : 'Listening needs internet.'; draw(); } });
  sound.addEventListener('ended', () => queue.length && !finished && ended());
  sound.addEventListener('timeupdate', () => {
    if (!queue.length || finished || sound.seeking) return;
    const s = queue[at].parts[part], t = sound.currentTime;
    if (!sound.src.endsWith(s.src.split('/').pop())) return;
    if (t >= s.to) return ended();
    const v = s.times.findLastIndex((x, i) => i < s.times.length - 1 && x <= t + .15) + 1;
    mark(v ? `${s.book}.${s.c}.${v}` : '');
    if (!moving) place(t);
  });
  if ('mediaSession' in navigator) for (const [k, f] of [['play', toggle], ['pause', toggle], ['previoustrack', act.back], ['nexttrack', act.next]]) try { navigator.mediaSession.setActionHandler(k, f); } catch { /* not on this phone */ }
}
