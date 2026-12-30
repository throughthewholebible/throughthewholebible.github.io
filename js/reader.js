// Reading the Bible in the app: text size and font, choosing verses, highlights, notes, copying and sharing.
import { esc, dash, gateway } from './text.js';
import { getPref, setPref, marks, setMark } from './store.js';
import { bookName, verseText, INSIDE, using, loadBooks } from './bible.js';
import { canHear, hear } from './player.js';

const COLOURS = [['yellow', 'Yellow'], ['green', 'Green'], ['blue', 'Blue'], ['pink', 'Pink']];
const SIZES = [80, 90, 100, 115, 130, 150, 175, 200];
const FONTS = [['classic', 'Classic'], ['modern', 'Modern'], ['clear', 'Easy to read']];
const root = document.documentElement;
const chosen = new Set();
let bar, box, says, tagline = '', versions = {};

/* ---------- Text size and font ---------- */

const night = matchMedia('(prefers-color-scheme: dark)');
/** Light or dark for the whole app. Until the reader chooses, it follows the phone. */
const ground = () => { const g = getPref('ground', 'phone'); return g === 'phone' ? night.matches ? 'black' : 'white' : g; };
night.addEventListener('change', () => applyType());

export function applyType() {
  root.style.setProperty('--read', getPref('read', 100) / 100);
  root.dataset.font = getPref('font', 'classic');
  const dark = ground() === 'black';
  root.toggleAttribute('data-dark', dark); root.toggleAttribute('data-sepia', ground() === 'sepia');
  document.querySelector('meta[name=theme-color]').content = dark ? '#182138' : '#121729';
}
const THEMES = [['white', 'Light', 'White background'], ['black', 'Dark', 'Dark background, easier on the eyes at night'], ['sepia', 'Sepia', 'Like old paper, soft for long reading'], ['phone', 'Like my phone', 'Changes when your phone changes']];
/** The theme button at the top of every page. */
function openThemes(sheet) {
  const now = getPref('ground', 'phone'), tick = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>';
  sheet.innerHTML = `<form method="dialog"><div class="barhead"><h2>Theme</h2><button value="" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="vlist themes">${THEMES.map(([id, name, about]) => `<button value="${id}"${id === now ? ' aria-current="true"' : ''}><i class="sw ${id}"></i><span>${name}<small>${about}</small></span>${id === now ? tick : ''}</button>`).join('')}</div></form>`;
  sheet.returnValue = '';
  sheet.onclose = () => { if (sheet.returnValue) { setPref('ground', sheet.returnValue); applyType(); document.querySelectorAll('[name=ground]').forEach(x => x.checked = x.value === sheet.returnValue); } };
  sheet.showModal();
}
export function typeControls() {
  const size = getPref('read', 100), font = getPref('font', 'classic');
  return `<div class="type"><div class="sizes"><button class="btn" data-size="-1" aria-label="Smaller text"${size <= SIZES[0] ? ' disabled' : ''}><small>A</small></button><output>${size}%</output><button class="btn" data-size="1" aria-label="Larger text"${size >= SIZES.at(-1) ? ' disabled' : ''}><big>A</big></button></div>
    <div class="seg three" role="radiogroup" aria-label="Font">${FONTS.map(([id, name]) => `<label data-face="${id}"><input type="radio" name="font" value="${id}"${id === font ? ' checked' : ''}>${name}</label>`).join('')}</div>
    <div class="seg four" role="radiogroup" aria-label="Theme">${THEMES.map(([id, name]) => `<label><input type="radio" name="ground" value="${id}"${id === getPref('ground', 'phone') ? ' checked' : ''}>${name}</label>`).join('')}</div></div>`;
}
function changeSize(step) {
  const now = SIZES.indexOf(getPref('read', 100)), next = Math.min(SIZES.length - 1, Math.max(0, (now < 0 ? 2 : now) + step));
  setPref('read', SIZES[next]); applyType();
  document.querySelectorAll('.type output').forEach(o => o.textContent = SIZES[next] + '%');
  document.querySelectorAll('[data-size="-1"]').forEach(b => b.disabled = next === 0);
  document.querySelectorAll('[data-size="1"]').forEach(b => b.disabled = next === SIZES.length - 1);
}

/* ---------- Verses. A verse is known by book, chapter and verse: "42.2.10" is Luke 2:10 ---------- */

const parts = key => key.split('.').map(Number);
const order = (a, b) => { const x = parts(a), y = parts(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };
const picked = () => [...chosen].sort(order);

/** ["42.2.8","42.2.9","42.2.12"] -> "Luke 2:8-9, 12" */
export function label(keys) {
  let out = '', book = 0, chapter = 0, end = 0, run = false;
  const close = () => { if (run) out += '-' + end; run = false; };
  for (const [b, c, v] of keys.map(parts)) {
    if (b === book && c === chapter && v === end + 1) { end = v; run = true; continue; }
    close();
    out += b !== book ? `${out && '; '}${bookName(b)} ${c}:${v}` : c !== chapter ? `; ${c}:${v}` : `, ${v}`;
    [book, chapter, end] = [b, c, v];
  }
  close();
  return out;
}
const plain = s => s.replace(/_/g, '');
function wording(keys) {
  const many = keys.length > 1;
  return `“${keys.map(k => (many ? parts(k)[2] + ' ' : '') + plain(verseText(k))).join(' ')}”\n${label(keys)} (${using()})`;
}

/** Shows the highlights and notes on the page that is open. */
export function paint() {
  const all = marks();
  document.querySelectorAll('.kjv .usernote').forEach(n => n.remove());
  document.querySelectorAll('[data-v]').forEach(p => {
    const key = p.dataset.v, m = all[key];
    m?.c ? p.dataset.c = m.c : delete p.dataset.c;
    p.classList.toggle('on', chosen.has(key));
    p.querySelector('.vn').setAttribute('aria-pressed', chosen.has(key));
    if (m?.n) p.insertAdjacentHTML('afterend', noteButton(key, m));
  });
}
const noteButton = (key, m) => `<button class="usernote" data-note="${key}"><b>My note${m.r && m.r !== label([key]) ? ' on ' + esc(dash(m.r)) : ''}</b><span>${esc(m.n)}</span></button>`;

export function clear() { chosen.clear(); if (bar) bar.hidden = true; root.classList.remove('choosing'); }

function choose(key) {
  chosen.has(key) ? chosen.delete(key) : chosen.add(key);
  if (!chosen.size) clear();
  else {
    const all = marks(), keys = picked();
    bar.hidden = false; root.classList.add('choosing');
    bar.querySelector('.what').textContent = dash(label(keys));
    bar.querySelector('[data-do=plain]').hidden = !keys.some(k => all[k]?.c);
    bar.querySelector('[data-do=hear]').hidden = !canHear();
    bar.querySelector('[data-do=note]').lastChild.textContent = keys.some(k => all[k]?.n) ? 'Edit note' : 'Note';
  }
  paint();
}

/* ---------- Copy and share ---------- */

function say(text) { says.textContent = text; says.classList.add('up'); clearTimeout(say.t); say.t = setTimeout(() => says.classList.remove('up'), 2600); }
export async function copy(text, done = 'Copied. You can paste it anywhere.') {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const t = Object.assign(document.createElement('textarea'), { value: text });
    (box.open ? box : document.body).append(t); t.select();
    const ok = document.execCommand('copy'); t.remove();
    if (!ok) return say('This phone did not allow copying.');
  }
  say(done);
}
export async function share(text) {
  if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
}

/* ---------- Notes ---------- */

function writeNote(keys) {
  const all = marks(), key = keys.findLast(k => all[k]?.n) || keys.at(-1), old = all[key];
  const ref = old?.n ? old.r || label([key]) : label(keys);
  box.innerHTML = `<form method="dialog"><h2>${old?.n ? 'Edit note' : 'Write a note'}</h2><p class="key" id="noteref">${esc(dash(ref))}</p>
    <textarea aria-labelledby="noteref" rows="6" placeholder="What did you learn?">${esc(old?.n || '')}</textarea>
    <button class="btn main" value="save">Save note</button><div class="stack duo"><button class="btn" value="">Cancel</button>${old?.n ? '<button class="btn" value="delete">Delete note</button>' : ''}</div></form>`;
  box.returnValue = '';
  box.onclose = () => {
    const text = box.querySelector('textarea').value.trim();
    if (box.returnValue === 'save') { setMark(key, { n: text, r: text ? ref : '' }); say(text ? 'Note saved.' : 'Note removed.'); }
    else if (box.returnValue === 'delete') { setMark(key, { n: '', r: '' }); say('Note removed.'); }
    else return;
    clear(); paint(); dispatchEvent(new Event('marks'));
  };
  box.showModal(); box.querySelector('textarea').focus();
}

/* ---------- The same verse in other versions ---------- */

/** The chosen verses in the versions inside the app, one under another, with a button for each other version. Those open on Bible Gateway, at these verses only. */
async function otherVersions(keys) {
  const ref = label(keys), one = keys.length === 1 && 'https://www.biblegateway.com/verse/en/' + encodeURIComponent(ref);
  const out = (href, text, cls) => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener">${text}</a>`;
  const books = keys.map(k => parts(k)[0] - 1), first = using(), order3 = [first, ...Object.keys(INSIDE).filter(v => v !== first)];
  const have = await Promise.all(order3.map(v => loadBooks(books, v).then(() => true, () => false)));
  const said = v => esc(keys.map(k => plain(verseText(k, v))).join(' ').trim()) || '<em>This version leaves it out of its text.</em>';
  box.innerHTML = `<form method="dialog"><h2>${esc(dash(ref))}</h2>${order3.map((v, i) => have[i] ? `<p class="same"><b>${v}</b> ${said(v)}</p>` : '').join('')}
    <p class="key">See the same ${keys.length > 1 ? 'verses' : 'verse'} in</p><div class="others">${Object.entries(versions).filter(([v]) => !INSIDE[v]).map(([v, n]) => out(gateway(ref, v), n, 'btn')).join('')}</div>
    ${one ? out(one, 'All versions on one page', 'btn main') : ''}<p class="vnote">These open on Bible Gateway and need internet. Come back here to choose another version.</p><button class="btn" value="">Close</button></form>`;
  box.onclose = null; box.showModal(); box.scrollTop = 0;
}

/* ---------- The page of highlights and notes ---------- */

export const markBooks = () => [...new Set(Object.keys(marks()).map(k => parts(k)[0] - 1))];
export function markList() {
  const all = marks();
  return Object.keys(all).sort(order).map(key => {
    const m = all[key];
    return `<li><a href="#kjv-${key.replaceAll('.', '-')}">${esc(dash(label([key])))}</a><p class="said"${m.c ? ` data-c="${m.c}"` : ''}><span>${esc(plain(verseText(key)))}</span></p>${m.n ? noteButton(key, m) : ''}</li>`;
  }).join('');
}
const allMarks = () => 'My highlights and notes\n\n' + Object.keys(marks()).sort(order).map(k => wording([k]) + (marks()[k].n ? `\nMy note${marks()[k].r && marks()[k].r !== label([k]) ? ' on ' + marks()[k].r : ''}: ${marks()[k].n}` : '')).join('\n\n');

/* ---------- Starting ---------- */

export function start(name, hashtag, names) {
  versions = names;
  tagline = `\n\n${name}\n${hashtag}`;
  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  document.querySelector('.tabs').insertAdjacentHTML('beforebegin', `<section class="bar" aria-label="Chosen verses" hidden>
    <div class="barhead"><b class="what" aria-live="polite"></b><button data-do="close" aria-label="Close">${icon('M6 6l12 12M18 6L6 18')}</button></div>
    <div class="paints">${COLOURS.map(([id, n]) => `<button data-paint="${id}" aria-label="Highlight in ${n.toLowerCase()}"><i></i></button>`).join('')}<button data-do="plain" class="text" hidden>Remove colour</button></div>
    <div class="acts"><button data-do="hear">${icon('M4 10v4h4l5 4V6l-5 4zM16.500 9a4 4 0 0 1 0 6')}Listen</button><button data-do="note">${icon('M5 19l1-4L16 5l3 3L9 18zM14 7l3 3')}Note</button><button data-do="copy">${icon('M9 9h11v11H9zM5 15H4V4h11v1')}Copy</button><button data-do="share">${icon('M12 15V4M8 8l4-4 4 4M5 12v8h14v-8')}Share</button></div><button data-do="versions" class="more">See in other versions</button></section>
    <dialog class="sheet"></dialog><dialog class="sheet low" id="versions"></dialog><p class="says" role="status"></p>`);
  bar = document.querySelector('.bar'); box = document.querySelector('.sheet:not(.low)'); says = document.querySelector('.says');
  bar.addEventListener('click', e => {
    const b = e.target.closest('button'), keys = picked(); if (!b) return;
    const c = b.dataset.paint ?? (b.dataset.do === 'plain' ? '' : null);
    if (c !== null) { keys.forEach(k => setMark(k, { c })); clear(); paint(); return; }
    if (b.dataset.do === 'close') { clear(); paint(); }
    if (b.dataset.do === 'hear') { hear(keys[0]); clear(); paint(); }
    if (b.dataset.do === 'note') writeNote(keys);
    if (b.dataset.do === 'versions') otherVersions(keys);
    if (b.dataset.do === 'copy') { copy(wording(keys)); clear(); paint(); }
    if (b.dataset.do === 'share') share(wording(keys) + tagline);
  });
  document.querySelector('[data-theme-open]').addEventListener('click', () => openThemes(document.getElementById('versions')));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && chosen.size && !box.open) { clear(); paint(); } });
  document.getElementById('main').addEventListener('click', e => {
    const s = e.target.closest('[data-size]'); if (s) return changeSize(+s.dataset.size);
    const n = e.target.closest('[data-note]'); if (n) return writeNote([n.dataset.note]);
    const a = e.target.closest('[data-all]'); if (a) return a.dataset.all === 'copy' ? copy(allMarks()) : share(allMarks() + tagline);
    const v = e.target.closest('[data-v]');
    if (v && String(getSelection()) === '') choose(v.dataset.v);
  });
  document.getElementById('main').addEventListener('change', e => { if (['font', 'ground'].includes(e.target.name)) { setPref(e.target.name, e.target.value); applyType(); } });
}
