import './files.js';
import sample from './sample.js';
import { words } from './words.js';
import { Follow } from './follow.js';
import { arrange, ASK } from './arrange.js';
import * as mic from './mic.js';
const $ = s => document.querySelector(s), esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const keep = { get(k, d) { try { return JSON.parse(localStorage.getItem('aid.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('aid.' + k, JSON.stringify(v)); return true; } catch { toast('The phone could not save this. Its storage may be full.'); return false; } } };
let toastT, rec, tick; const toast = (t, ms = 4500) => { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), ms); };

// ---- Sermons ----
let sermons = keep.get('sermons') || [sample], id = keep.get('now', sermons[0].id), view = 'sermon', S = () => sermons.find(s => s.id === id) || sermons[0];
const PARTS = [['theme', 'Theme'], ['intro', 'Introduction'], ['body', 'Body'], ['end', 'Conclusion']];
const ORDER = ['sermon', 'kjv', 'bible', 'today', 'history', 'find', 'more']; // the order in which a slide of the finger moves
const PAGES = { bible: ['Bible examples', 'Write people and stories from the Bible that fit this sermon.'], today: ['The world today', 'Write examples of people living today: a testimony, a neighbour, something in the news. Check that each one is true.'], history: ['World history', 'Write examples from history that fit this sermon.'] };
let spans = [], fol, nowAt = -1, handsOff = 0, places = {};
const blocks = t => (t || '').split(/\n\s*\n|\n(?=#)|(?<=^#.*)\n/m).map(b => b.trim()).filter(Boolean);
const split = t => t.match(/[^.!?]+(?:[.!?]+["”’)]*(?:\s*\([^)]*\)[.]?)?\s*|$)/g) || [t];
function draw() {
  const s = S(), st = $('#stage'); spans = []; nowAt = -1;
  document.querySelectorAll('#tabs button,#find,#more').forEach(b => (b.dataset.v || b.id) === view ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  st.classList.toggle('tool', view === 'find' || view === 'more'); st.onclick = null; if (view === 'kjv' || view === 'find' || view === 'more') { ({ kjv: drawBible, find: drawFind, more: drawMore })[view](st); return showNext(); }
  const text = (t, live) => blocks(t).map(b => {
    const head = /^#+\s*/.test(b), x = b.replace(/^#+\s*/, ''); if (!live) return head ? `<h2>${esc(x)}</h2>` : `<p>${esc(x)}</p>`;
    const html = (head ? [x] : split(x)).map(q => { spans.push({ text: q, head }); return `<span class="s" data-i="${spans.length - 1}">${esc(q)}</span>`; }).join(''); return head ? `<h2>${html}</h2>` : `<p>${html}</p>`;
  }).join('');
  if (view === 'sermon') {
    st.innerHTML = `<h1>${esc(s.title)}</h1>` + PARTS.filter(([k]) => s[k]?.trim()).map(([k, n]) => `<div class="part">${n}</div>${text(s[k], true)}`).join('') || '';
    st.querySelectorAll('.s').forEach(e => spans[e.dataset.i].el = e); const at = fol?.of === s.id + s.edited ? fol.at : 0; fol = new Follow(spans); fol.of = s.id + s.edited; fol.at = at;
    if (!spans.length) st.innerHTML += '<p class="empty">This sermon is empty. Open More, then Make a sermon.</p>';
    if (at) mark(fol.t[Math.min(at, fol.t.length) - 1][1], true);
  } else st.innerHTML = `<h1>${PAGES[view][0]}</h1>` + (s[view]?.trim() ? text(s[view]) : `<p class="empty">${PAGES[view][1]}</p>`);
  if (view !== 'sermon' || nowAt < 0) st.scrollTo({ top: view === 'sermon' ? 0 : places[view] || 0, behavior: 'instant' }); showNext();
}
function mark(i, quick) {
  if (i < 0 || !spans[i]) return; if (i !== nowAt) { spans[nowAt]?.el.classList.remove('now'); spans[i].el.classList.add('now'); nowAt = i; }
  if (view === 'sermon' && Date.now() > handsOff) { const st = $('#stage'), y = spans[i].el.offsetTop - st.offsetTop - st.clientHeight * .24; if (Math.abs(st.scrollTop - y) > 12) st.scrollTo({ top: y, behavior: quick ? 'instant' : 'auto' }); }
  showNext();
}
function showNext() {
  const b = $('#next'); if (view !== 'sermon') { b.hidden = false; b.textContent = 'Back to my sermon'; return; }
  const n = spans.findIndex((s, i) => i > nowAt && s.head); b.hidden = n < 0; if (n >= 0) b.textContent = 'Next: ' + spans[n].text;
}
$('#next').onclick = () => { if (view !== 'sermon') return go('sermon'); const n = spans.findIndex((s, i) => i > nowAt && s.head); handsOff = 0; fol.jump(n); mark(n); };
const go = v => {
  if (v === view) return; const st = $('#stage'), way = ORDER.indexOf(v) > ORDER.indexOf(view) ? 'r' : 'l'; places[view] = st.scrollTop; view = v; handsOff = 0; draw();
  st.classList.remove('r', 'l'); void st.offsetWidth; st.classList.add(way);
};
{ // Slide the finger left or right to move from one page to the next.
  let x, y; const st = $('#stage');
  st.addEventListener('touchstart', e => { x = e.touches.length === 1 && !e.target.closest('input,audio') ? e.touches[0].clientX : null; y = e.touches[0].clientY; }, { passive: true });
  st.addEventListener('touchend', e => { if (x === null) return; const t = e.changedTouches[0], dx = t.clientX - x, dy = t.clientY - y; if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.7) return; const v = ORDER[ORDER.indexOf(view) + (dx < 0 ? 1 : -1)]; if (v) go(v); }, { passive: true });
}
$('#tabs').onclick = e => e.target.dataset.v && go(e.target.dataset.v);
for (const ev of ['touchmove', 'wheel']) $('#stage').addEventListener(ev, () => handsOff = Date.now() + 8000, { passive: true });
$('#stage').addEventListener('click', e => { const s = e.target.closest('.s'); if (s) { fol.jump(+s.dataset.i); handsOff = Date.now() + 1500; mark(+s.dataset.i); } });

// ---- Scriptures on the top part ----
let finder, fState = 'wait', names = [], chapters = [], asked = 0, nextAsk = null, cards = [], shown = [], since = 0, foundCb, openCb, tries = 0;
function startFinder() {
  finder?.terminate(); fState = 'wait'; asked = 0; finder = new Worker('find.js', { type: 'module' });
  finder.onmessage = ({ data }) => {
    if (data.ready) { fState = 'ok'; tries = 0; names = data.names; chapters = data.chapters; if (nextAsk) hearNow(); if (view === 'kjv' || view === 'more') draw(); drawCards(); }
    if (data.broken) broken(); if (data.heard) { if (!data.mind) asked = 0; if (data.mind) mindAt = Date.now(); if (data.mind || mState !== 'ok' || ['named', 'quote'].includes(data.heard[0]?.kind) || Date.now() - mindAt > 2500) suggest(data.heard); // the mind decides, unless he named the scripture or the mind is slow
      if (nextAsk) hearNow(); } if (data.found) foundCb?.(data); if (data.passage) openCb?.[data.tag]?.(data);
  };
  finder.onerror = broken;
}
function broken() { fState = 'bad'; drawCards(); if (tries++ < 3) setTimeout(startFinder, 1500 * tries); else if (view === 'more') draw(); }
/** Only the newest words are asked about, so that a slow phone never falls behind. If no answer comes, the finder is started again. */
function hearNow() {
  if (fState !== 'ok') return; if (asked && Date.now() - asked < 8000) return; if (asked) return startFinder(); asked = Date.now(); const t = nextAsk; nextAsk = null;
  // The words answer at once. The mind needs a moment longer; until it answers, its last answer is not used for new words.
  finder.postMessage({ hear: t, wait: mState === 'ok' }); if (mState === 'ok') mind.postMessage({ text: t, sizes: [10, 16, 24], tag: 'hear' });
}
// ---- The mind: finds scriptures by meaning ----
let mind, mState = 'none', mindAt = 0; const MIND = 'aid-mind-1', MFILES = ['mind/model.onnx', 'mind/vocab.txt', 'mind/verses.bin', 'mind/proj.bin'];
const haveMind = async () => { const c = await caches.open(MIND); return (await Promise.all(MFILES.map(f => c.match(f)))).every(Boolean); };
async function startMind() {
  if (mind || !await have() || !await haveMind()) return; mState = 'wait'; mind = new Worker('mind.js');
  mind.onmessage = ({ data }) => { if (data.ready) mState = 'ok'; if (data.broken) { mState = 'bad'; note('mind: ' + data.broken); mind.terminate(); mind = null; } if (data.z && fState === 'ok') finder.postMessage(data.tag === 'find' ? { search: data.text, z: data.z } : { hear: data.text, z: data.z }, data.z.map(x => x.buffer)); };
  mind.onerror = () => { mState = 'bad'; mind = null; };
}
openCb = {}; startFinder();
/** One scripture at a time, chosen by the finder. A sure one comes at once; a less sure one never pushes away a sure one that he may be reading. */
function suggest(list) {
  const x = list[0], a = cards[0]; if (!x) return; const age = Date.now() - since; if (a && label(a) === label(x)) { if (!x.maybe) a.maybe = false; return; }
  if (a && a.id === x.id) { if (!x.maybe) a.maybe = false; if (x.text !== a.text && age > 1200) { cards = [x]; since = Date.now(); note('SHOWN ' + label(x)); shown[0] = { ...x, t: since }; drawCards(); } return; }
  const part = a && a.kind === 'named' && x.kind === 'named' && age < 5000 && a.b === x.b; // "Romans 8" becoming "Romans 8:28"
  if (a && !part && (x.maybe ? age < (a.maybe ? 2500 : 9000) : age < 700)) return;
  if (part) shown.shift(); cards = [x]; since = Date.now(); shown = [{ ...x, t: since }, ...shown.filter(y => y.id !== x.id)].slice(0, 60); note(`SHOWN ${label(x)}${x.maybe ? ' (less sure)' : ''}`); $('#past').hidden = false; drawCards();
}
// What was heard and shown in the last minutes, so that he can send it when something goes wrong.
let log = []; const note = t => { log.push(new Date().toTimeString().slice(0, 8) + ' ' + t); if (log.length > 400) log.shift(); };
const label = c => c.kind === 'quote' ? c.by : c.spot || c.ref;
function drawCards() {
  const a = cards[0], box = $('#cards');
  if (!a) { box.innerHTML = `<p class="idle">${fState === 'bad' ? 'The Bible did not open. Trying again…' : fState === 'wait' ? 'Opening the Bible…' : ear.on ? 'Preach. The scripture will appear here.' : 'Press Listen, then preach. The scripture will appear here.'}</p>`; return; }
  document.body.classList.remove('wide'); box.innerHTML = cardHtml(a); fit();
}
const cardHtml = a => `<div class="lead" data-n="0" role="button" tabindex="0"><b>${esc(label(a))}${a.kind === 'quote' ? ` <em>${esc(a.from)}</em>` : a.title ? ` <em>${esc(a.title)}</em>` : ''}</b><span>${a.kv === undefined || a.kind === 'verse' ? '' : `<sup>${a.kv + 1}</sup>`}${esc(a.text)}</span></div>`;
/** The whole verse must be seen: the letters become as big as the space allows. */
function fit() { const l = $('#cards .lead'), t = l?.querySelector('span'); if (!t || document.body.classList.contains('wide')) return; let n = 26; do t.style.fontSize = n + 'px'; while (l.scrollHeight > l.clientHeight + 1 && --n > 12); }
addEventListener('resize', fit); document.fonts?.ready.then(fit);
// A tap makes the scripture bigger in the same place, with all its verses; another tap, or a new scripture, makes it small again. He never leaves the page.
$('#cards').onclick = () => {
  const a = cards[0]; if (!a || a.kind === 'quote') return; if (document.body.classList.contains('wide')) return drawCards();
  openCb.top = d => { if (cards[0] !== a) return; document.body.classList.add('wide'); const t = $('#cards .lead span'); t.style.fontSize = ''; t.innerHTML = d.passage.map(v => `<p${v.c === a.kc + 1 && v.v === a.kv + 1 && d.passage.length > 1 ? ' class="best"' : ''}><sup>${v.v}</sup>${esc(v.t)}</p>`).join(''); const k = t.querySelector('.best'), l = $('#cards .lead'); l.scrollTop = k ? k.offsetTop - l.offsetTop - 40 : 0; };
  finder.postMessage({ open: { b: a.b, c: a.c, v: a.v, v2: a.v2, c2: a.c2 }, tag: 'top' });
};
$('#cards').onkeydown = e => { if (e.key === 'Enter') $('#cards').onclick(); };
const sheet = $('#sheet'); let onShut;
function show(title, body, foot = '', vers) { sheet.innerHTML = `<div class="head"><h2>${esc(title)}</h2>${vers ? '<button class="x" id="vers">Versions</button>' : ''}<button class="x" data-shut>Close</button></div><div class="box">${body}</div>${foot && `<div class="foot">${foot}</div>`}`; if (!sheet.open) { sheet.showModal(); history.pushState({ sheet: 1 }, ''); } sheet.querySelector('.box').scrollTop = 0; }
const shut = () => { if (sheet.open) history.back(); };
addEventListener('popstate', () => { if (sheet.open) { sheet.close(); onShut?.(); onShut = null; } });
sheet.addEventListener('cancel', e => { e.preventDefault(); shut(); });
sheet.addEventListener('click', e => e.target.closest('[data-shut]') && shut());
function read(c, chapter) {
  if (c.kind === 'quote') return show(c.by, `<div class="verses"><p>${esc(c.text)}</p></div><p class="note">${esc(c.from)}</p>`, '<button class="btn main" data-shut>Back to my sermon</button>');
  openCb.sheet = d => { show(chapter ? c.ref.replace(/:.*/, '') : c.ref, `${c.title ? `<p class="note">${esc(c.title)}</p>` : ''}<div class="verses">${d.passage.map(v => `<p><span class="${chapter && v.on ? 'on' : ''}"><sup>${v.v}</sup>${esc(v.t)}</span></p>`).join('')}</div><p class="note">King James Version</p>`, `${chapter ? '' : '<button class="btn" id="whole">Whole chapter</button>'}<button class="btn main" data-shut>Back</button>`, 'vers'); $('#vers').onclick = () => versions(chapter ? c.ref.replace(/:.*/, '') : c.ref); if (chapter) sheet.querySelector('.on')?.scrollIntoView({ block: 'center' }); else $('#whole').onclick = () => read(c, true); };
  finder.postMessage({ open: { b: c.b, c: c.c, v: c.v, v2: c.v2, c2: c.c2 }, chapter, tag: 'sheet' });
}
const listOf = l => l.map((c, i) => `<div class="row"><button data-k="${i}"><b>${esc(label(c))}</b><small>${esc(c.title || c.text.slice(0, 90))}</small></button></div>`).join('');
$('#past').onclick = () => { const l = shown.slice(0, 40); show('Shown while you preached', listOf(l)); sheet.querySelectorAll('[data-k]').forEach(b => b.onclick = () => read(l[b.dataset.k])); };
$('#find').onclick = () => go('find'); $('#more').onclick = () => go('more');
let query = '';
function drawFind(st) {
  startMind();
  st.innerHTML = `<h1>Find a scripture</h1><div class="col1"><p class="note">For when you remember the story but not where it is. Write it, or press Speak and tell it. The best scripture appears at once.</p><label>Your words<input id="q" type="search" placeholder="David poured out the water" autocomplete="off" value="${esc(query)}"></label><button class="btn main" id="speak">${ear.on ? 'Speak now: I am listening' : 'Speak'}</button><div id="res"></div></div>`;
  const q = $('#q'); q.oninput = () => { query = q.value; ask(); }; $('#speak').onclick = async () => { query = ''; q.value = ''; $('#res').innerHTML = ''; if (!ear.on) { await startEar(); if (ear.on) ear.forFind = true; } if (view === 'find' && $('#speak')) $('#speak').textContent = ear.on ? 'Speak now: I am listening' : 'Speak'; };
  foundCb = d => {
    const r = $('#res'); if (!r || d.q !== query) return; let i = 0; if (!d.found.length) { r.innerHTML = '<p class="note">Not found yet. Say a little more, or the name of a person in the story.</p>'; return; }
    const put = () => { const x = d.found[i]; r.innerHTML = `<div class="answer"><b>${esc(label(x))}</b>${x.title ? `<em>${esc(x.title)}</em>` : ''}<p>${x.kv === undefined ? '' : `<sup>${x.kv + 1}</sup>`}${esc(x.text)}</p></div><div class="foot2"><button class="btn main" id="f-read">Read it all</button>${d.found.length > 1 ? '<button class="btn" id="f-next">Not this one</button>' : ''}</div>`; $('#f-read').onclick = () => read(x); if ($('#f-next')) $('#f-next').onclick = () => { i = (i + 1) % d.found.length; put(); }; }; put();
  }; if (query) ask();
}
let askT; function ask() { clearTimeout(askT); askT = setTimeout(() => { if (query.trim().length < 3) return; if (mState === 'ok') mind.postMessage({ text: query, sizes: [10, 16, 24], tag: 'find' }); else finder.postMessage({ search: query }); }, 250); }

// ---- The Bible ----
const INSIDE = [['KJV', 'King James Version'], ['BSB', 'Berean Standard Bible'], ['WEB', 'World English Bible']]; // free to copy, so they are in the app
let inside = keep.get('inside', 'KJV'); const texts = {};
const VERSIONS = [['KJV', 'King James Version'], ['NKJV', 'New King James Version'], ['NASB', 'New American Standard Bible'], ['NIV', 'New International Version'], ['NLT', 'New Living Translation'], ['AMP', 'Amplified Bible'], ['MSG', 'The Message'], ['GNT', 'Good News Bible']];
const gate = (ref, v) => `https://www.biblegateway.com/passage/?search=${encodeURIComponent(ref)}&version=${v}`;
let place = keep.get('place', { b: 42, c: 2 });
function drawBible(st) {
  if (fState !== 'ok') { st.innerHTML = '<p class="empty">Opening the Bible…</p>'; return; }
  const ref = `${names[place.b]} ${place.c + 1}`; st.innerHTML = `<div class="bnav"><button class="x grow" id="b-pick">${esc(ref)}</button><button class="x" id="b-vers">${inside}</button><button class="x" id="b-prev" aria-label="Chapter before">‹</button><button class="x" id="b-next" aria-label="Next chapter">›</button></div><div class="verses" id="b-text"></div>`;
  openCb.page = d => { const t = $('#b-text'); if (!t || d.of.b !== place.b || d.of.c !== place.c) return; t.innerHTML = d.passage.map(v => `<p><sup>${v.v}</sup>${esc(v.t)}</p>`).join(''); };
  if (inside === 'KJV') finder.postMessage({ open: { b: place.b, c: place.c, v: 0, v2: 999 }, tag: 'page' });
  else { const v = inside, p = place; (texts[v] ||= fetch(v.toLowerCase() + '.json').then(r => r.json())).then(d => { if (v === inside && p === place) openCb.page({ of: p, passage: d[v][p.b][p.c].map((t, i) => ({ v: i + 1, t })).filter(x => x.t) }); }).catch(() => { delete texts[v]; toast('This Bible could not open. Try again with internet.'); }); }
  st.scrollTo({ top: 0, behavior: 'instant' });
  const to = (b, c) => { place = { b, c }; keep.set('place', place); draw(); }, { b, c } = place;
  $('#b-prev').onclick = () => c ? to(b, c - 1) : b && to(b - 1, chapters[b - 1] - 1); $('#b-next').onclick = () => c + 1 < chapters[b] ? to(b, c + 1) : b < 65 && to(b + 1, 0);
  $('#b-vers').onclick = () => versions(ref); $('#b-pick').onclick = () => {
    const part = (t, from, n) => `<b>${t}</b><div class="books">${names.slice(from, n).map((x, i) => `<button class="x" data-b="${from + i}">${x}</button>`).join('')}</div>`; show('Choose a book', part('Old Testament', 0, 39) + part('New Testament', 39, 66));
    sheet.querySelector('.box').onclick = e => { const k = e.target.dataset.b; if (k === undefined) return; show(names[k], `<div class="grid">${Array.from({ length: chapters[k] }, (_, i) => `<button class="x" data-c="${i}">${i + 1}</button>`).join('')}</div>`); sheet.querySelector('.box').onclick = e => { if (e.target.dataset.c !== undefined) { to(+k, +e.target.dataset.c); shut(); } }; };
  };
}
function versions(ref) {
  show(ref, `<b>In the app, without internet</b>${INSIDE.map(([v, n]) => `<button class="btn${v === inside ? ' main' : ''}" data-in="${v}">${n}</button>`).join('')}<b>With internet, on Bible Gateway</b><p class="note">These belong to their publishers, so they cannot be put inside the app. Look at them before you preach: leaving this page can stop the microphone.</p>${VERSIONS.slice(1).map(([v, n]) => `<a class="btn" target="_blank" rel="noopener" href="${gate(ref, v)}">${n}</a>`).join('')}`, '<button class="btn main" data-shut>Close</button>');
  sheet.querySelector('.box').onclick = e => { const v = e.target.dataset.in; if (!v) return; inside = v; keep.set('inside', v); const m = ref.match(/^(.+) (\d+)/); if (m && names.includes(m[1])) place = { b: names.indexOf(m[1]), c: m[2] - 1 }; view = 'kjv'; draw(); shut(); };
}

// ---- Listening ----
const ear = { on: false, got: false }, EAR = 'aid-ear-1', FILES = ['ear/encoder.onnx', 'ear/decoder.onnx', 'ear/joiner.onnx', 'ear/model.json', 'ear/ort.wasm.min.js', 'ear/ort-wasm-simd-threaded.mjs', 'ear/ort-wasm-simd-threaded.wasm'];
const say = (t, msg = true) => { const e = $('#hear-t'); e.textContent = t; e.classList.toggle('msg', msg); };
const have = async () => { const c = await caches.open(EAR); return (await Promise.all(FILES.map(f => c.match(f)))).every(Boolean); };
async function fetchParts(bar, store, files, got = 0) {
  const c = await caches.open(store);
  for (const f of files) {
    if (await c.match(f)) continue; const r = await fetch(f, { cache: 'no-store' }); if (!r.ok) throw new Error(f); const parts = [], rd = r.body.getReader();
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; bar(got); }
    await c.put(f, new Response(new Blob(parts), { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } }));
  }
  return got;
}
let heardLog = '', logT; const flushLog = () => { if (heardLog.trim()) note('heard: ' + heardLog.trim()); heardLog = ''; };
let past = 0, tail = '', lastHeard = '', slow = 0, worst = 0;
function heard(said) {
  const fresh = said.slice(past); past = said.length; if (dict) return dictated(fresh, said);
  if (view === 'find' && !sheet.open) { query = (query + fresh).trimStart().slice(-300); const q = $('#q'); if (q) q.value = query; ask(); }
  tail = said.slice(-420); say(tail.slice(-90), false); if (tail === lastHeard) return; lastHeard = tail; heardLog += fresh; clearTimeout(logT); logT = setTimeout(flushLog, 1500); if (heardLog.length > 120) flushLog();
  nextAsk = tail; hearNow(); if (Date.now() >= handsOff || view !== 'sermon') { const i = fol.hear(words(tail)); if (i >= 0) mark(i); }
}
async function awake(on) { try { if (on) awake.lock = await navigator.wakeLock.request('screen'); else if (!ear.on && !rec) { await awake.lock?.release(); awake.lock = null; } } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && (ear.on || rec)) awake(true); });
const lost = w => { if (w === 'mute') { say('Another app or a call has taken the microphone.'); $('#dot').className = ''; toast('Another app or a call has taken the microphone. Close it, and listening will go on.', 9000); } else if (w === 'unmute') { say('Listening again'); $('#dot').className = 'on'; } else { if (ear.on) stopEar(); if (rec) stopRec(); toast('The microphone stopped. Press Listen or Record again.', 9000); } };
const micErr = e => e.name === 'NotAllowedError' ? 'The app may not use the microphone yet. Tap the sign beside the address, then Permissions, and allow the microphone.' : e.name === 'NotFoundError' ? 'No microphone was found on this device.' : 'The microphone did not open: ' + e.message;
async function startEar() {
  if (await have() && !await haveMind() && navigator.onLine && !ear.asked) { ear.asked = true; return askEar(true); }
  startMind();
  if (!await have()) { if (!navigator.onLine) return toast('The listening part is not on this phone yet. Connect to the internet once and press Listen to download it.', 9000); return askEar(); }
  const b = $('#listen'); b.disabled = true; say('Getting ready to listen…');
  try {
    if (!ear.w) ear.w = new Worker('ear/hear.js');
    let ready = false; const early = [];
    await mic.open('ear', d => { if (ready) ear.w.postMessage({ sound: d }); else early.push(d); }, lost);
    await new Promise((ok, no) => { ear.w.onerror = () => no(new Error('The listening part did not start.')); ear.w.onmessage = ({ data }) => { if (data.ready) ok(); if (data.error) no(new Error(data.error)); }; ear.w.postMessage({ start: 1, rate: mic.soundRate() }); });
    ear.w.onmessage = ({ data }) => { if (!ear.on) return; if (data.said) heard(data.said); if (data.cut) past -= data.cut; if (data.error) { stopEar(); toast('Listening stopped: ' + data.error, 9000); } if (data.wait > worst) { worst = data.wait; if (worst > 2) note(`the phone is ${worst.toFixed(1)} seconds behind`); } if (data.wait > 6 && Date.now() > slow) { slow = Date.now() + 60000; toast('This phone is ' + Math.round(data.wait) + ' seconds behind your voice.'); } };
    ear.on = true; ready = true; past = 0; worst = 0; note('listening started, sound ' + mic.soundRate()); early.splice(0).slice(-60).forEach(d => ear.w.postMessage({ sound: d })); lastHeard = ''; b.classList.add('on'); b.lastElementChild.textContent = 'Listening'; $('#dot').className = 'on'; say('Listening'); awake(true); if (!cards.length) drawCards();
  } catch (e) { await mic.close('ear'); ear.w?.terminate(); ear.w = null; say('Not listening'); toast(e.name?.startsWith('Not') ? micErr(e) : e.message, 9000); }
  b.disabled = false;
}
async function stopEar() { ear.on = false; if (view === 'find') setTimeout(draw); await mic.close('ear'); ear.w?.terminate(); ear.w = null; const b = $('#listen'); b.classList.remove('on'); b.lastElementChild.textContent = 'Listen'; $('#dot').className = ''; $('#dot').style.transform = ''; say('Not listening'); if (!cards.length) drawCards(); awake(false); }
$('#listen').onclick = () => ear.on ? stopEar() : startEar();
mic.setLevel(p => { if (ear.on || rec) $('#dot').style.transform = `scale(${.7 + Math.min(1, p * 2.5) * .7})`; });
/** Downloads the listening part and the meaning part, or only the meaning part. Always asks first, because it uses data. */
function askEar(only) {
  show(only ? 'Understand my own words better' : 'Get the listening part', `<p style="margin:0">${only ? 'This new part helps the app find a scripture by its meaning, when you tell it in your own words. It is downloaded once and uses about 20 MB of data.' : 'To hear and understand you without internet, the app must first download two parts. This happens once and uses about 65 to 80 MB of data.'}</p><p class="note">Your voice stays on this phone. Nothing you say is sent anywhere.</p><progress id="pb" max="1" value="0" hidden></progress><p class="note" id="pt"></p>`, `<button class="btn" id="later">${only ? 'Listen without it' : 'Not now'}</button><button class="btn main" id="get">Download</button>`);
  $('#later').onclick = () => { shut(); if (only) startEar(); };
  $('#get').onclick = async e => {
    e.target.disabled = true; $('#pb').hidden = false; $('#pt').textContent = 'Keep the app open.'; const total = only ? 28e6 : 87e6, bar = n => { if ($('#pb')) { $('#pb').value = Math.min(.99, n / total); $('#pt').textContent = Math.round(100 * Math.min(.99, n / total)) + '%. Keep the app open.'; } };
    try { let n = 0; if (!only) n = await fetchParts(bar, EAR, FILES); await fetchParts(bar, MIND, MFILES, n); toast('Ready. Press Listen.'); shut(); startMind(); tellOffline(); }
    catch { if ($('#pt')) { $('#pt').textContent = 'The download stopped. Check your internet and press Download again; finished files are kept.'; e.target.disabled = false; } }
  };
}

// ---- Recording ----
const clock = s => `${s >= 3600 ? Math.floor(s / 3600) + ':' : ''}${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const recFail = () => toast('The recording could not be saved. The phone may be full.', 9000);
async function startRec() {
  const b = $('#rec'); b.disabled = true;
  try { rec = await mic.record(S().title, lost, recFail); tick = setInterval(() => { const t = clock(rec?.secs || 0); b.lastElementChild.textContent = t; const e = $('#rec-t'); if (e) e.textContent = t; }, 500); awake(true); recBar(); } catch (e) { rec = null; toast(micErr(e), 9000); } b.disabled = false;
}
/** Recording: Pause. Paused: Continue, Play, Start again, Save or Delete. Nothing is saved or thrown away by one wrong tap. */
function recBar() {
  const e = $('#recbar'), b = $('#rec'); e.hidden = !rec; b.classList.toggle('on', !!rec && !rec.held); if (!rec) { b.lastElementChild.textContent = 'Record'; e.innerHTML = ''; return; }
  e.innerHTML = rec.held ? `<p>Paused <b id="rec-t">${clock(rec.secs)}</b><button class="x hot" data-r="go">Continue</button></p><div><button class="x" data-r="play">Play</button><button class="x" data-r="again">Start again</button><button class="x" data-r="save">Save</button><button class="x" data-r="drop">Delete</button></div>` : `<p>Recording <b id="rec-t">${clock(rec.secs)}</b><button class="x hot" data-r="pause">Pause</button></p>`;
}
async function endRec(how) { const r = rec; clearInterval(tick); rec = null; recBar(); const m = await r[how](); awake(false); return m; }
const stopRec = async () => { const m = await endRec('save'); toast(`Saved: ${clock(m.secs)}. Find it in More, Recordings.`); };
$('#recbar').onclick = async e => {
  const t = e.target, a = t.dataset.r; if (!a || !rec) return;
  if (a === 'pause') { rec.pause(); recBar(); } if (a === 'go') { rec.go(); recBar(); } if (a === 'save') stopRec();
  if (a === 'play') { const p = $('#recbar audio') || document.createElement('audio'); p.controls = true; p.src = URL.createObjectURL(await rec.hear()); $('#recbar').append(p); p.play().catch(() => {}); }
  if (a === 'drop' || a === 'again') { if (!t.dataset.sure) { t.dataset.sure = 1; t.textContent = 'Sure? Tap'; t.classList.add('hot'); setTimeout(() => t.isConnected && rec?.held && !$('#recbar audio') && recBar(), 4000); return; } await endRec('drop'); if (a === 'again') startRec(); else toast('Deleted. Nothing was saved.'); }
};
$('#rec').onclick = () => { if (!rec) return startRec(); if (rec.held) rec.go(); else rec.pause(); recBar(); };
const fname = r => `${r.title.replace(/[^\w -]/g, '')} ${new Date(r.id).toLocaleDateString('en-CA')}.mp3`;
async function recordings() {
  const l = (await mic.recs.list()).filter(r => r.id !== rec?.id); show('Recordings', l.length ? l.map(r => `<div class="row col" data-r="${r.id}"><div><b>${esc(r.title)}</b><small>${new Date(r.id).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} · ${clock(r.secs)} · ${(r.size / 1e6).toFixed(1)} MB</small></div><button class="x" data-do="play">Play</button><button class="x" data-do="save">Download</button><button class="x" data-do="share">Share</button><button class="x" data-do="del">Delete</button></div>`).join('') : '<p class="note">No recordings yet. Press Record when you begin to preach.</p>');
  sheet.querySelector('.box').onclick = async e => {
    const a = e.target.dataset.do; if (!a) return; const row = e.target.closest('[data-r]'), r = l.find(x => x.id == row.dataset.r);
    if (a === 'del') { if (e.target.textContent !== 'Tap again to delete') { e.target.textContent = 'Tap again to delete'; return; } await mic.recs.remove(r.id); return recordings(); }
    const blob = await mic.recs.blob(r.id), url = URL.createObjectURL(blob);
    if (a === 'play') { if (!row.querySelector('audio')) { const p = document.createElement('audio'); p.controls = true; p.src = url; row.append(p); p.play().catch(() => {}); } }
    if (a === 'save') { const x = document.createElement('a'); x.href = url; x.download = fname(r); x.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
    if (a === 'share') { const f = new File([blob], fname(r), { type: 'audio/mpeg' }); if (navigator.canShare?.({ files: [f] })) navigator.share({ files: [f] }).catch(e => e.name !== 'AbortError' && toast('It could not be shared. Download it, then share it from your files.')); else toast('This phone cannot share it from here. Download it, then share it from your files.'); }
  };
}

// ---- Without internet ----
/** Looks whether every file is saved on this phone, and fetches what is missing. */
async function offline(fix) {
  try {
    const { V, FILES } = self.AID, c = await caches.open(V); let gone = []; for (const f of FILES) if (!await c.match(f)) gone.push(f);
    if (gone.length && fix && navigator.onLine) { for (const f of gone) { const r = await fetch(f, { cache: 'reload' }); if (r.ok) await c.put(f, r); } return offline(); }
    const app = !gone.length && !!(await navigator.serviceWorker?.getRegistration('./'))?.active, listen = await have(); return { app, listen, all: app && listen };
  } catch { return { app: false, listen: false, all: false }; }
}
async function tellOffline() { const o = await offline(true); if (o.all) navigator.storage?.persist?.(); if (o.all && keep.get('ready') !== self.AID.V) { keep.set('ready', self.AID.V); toast('Everything is saved on this phone. You can now use it without internet.', 7000); } }

// ---- More ----
const save = () => keep.set('sermons', sermons) && keep.set('now', id);
function drawMore(st) {
  st.innerHTML = `<h1>More</h1><div class="col1"><button class="btn main" id="m-make">Make a sermon: speak or paste</button><button class="btn" id="m-edit">Change this sermon</button><button class="btn" id="m-all">My sermons</button><button class="btn" id="m-rec">Recordings</button><button class="btn" id="m-dark">${document.documentElement.dataset.dark === undefined ? 'Dark screen' : 'Light screen'}</button><div class="row"><div><b>Size of the letters</b></div><button class="x" id="m-less">Smaller</button><button class="x" id="m-big">Bigger</button></div><p class="note">Your sermons and recordings stay on this phone only. If you clear Chrome's data, they are lost, so download recordings that you want to keep.</p><p class="note">The scriptures shown are suggestions. Check them before you read them out.</p><button class="btn" id="m-log">Copy my last test</button><p class="note">This copies the words the app heard and the scriptures it showed. Paste them to whoever is helping you with the app.</p><p class="note">Version 7. Bible and scripture finder: ${{ ok: '<span class="ok">working</span>', wait: 'opening…', bad: '<span class="bad">not working</span>' }[fState]}. </p><p id="m-off" style="margin:0">Without internet: checking…</p><p id="m-mind" style="margin:0"></p>${fState === 'bad' ? '<button class="btn" id="m-fix">Open the finder again</button>' : ''}</div>`;
  $('#m-log').onclick = async () => { flushLog(); const t = `Preacher's Aid, version 7\n${navigator.userAgent}\nmemory ${navigator.deviceMemory || '?'} GB, cores ${navigator.hardwareConcurrency}, finder ${fState}, mind ${mState}\n` + log.join('\n'); try { await navigator.clipboard.writeText(t); toast('Copied. Now paste it in the chat.'); } catch { show('My last test', `<textarea style="min-height:60vh">${esc(t)}</textarea>`); } };
  haveMind().then(y => { const e = $('#m-mind'); if (!e) return; e.innerHTML = 'Finding by meaning: ' + (y ? (mState === 'bad' ? '<span class="bad">not working on this phone</span>' : '<span class="ok">on this phone</span>') : '<button class="x" id="m-get">Download (about 20 MB)</button>'); if ($('#m-get')) $('#m-get').onclick = () => askEar(true); });
  offline(true).then(o => { const e = $('#m-off'); if (e) e.innerHTML = 'Without internet: ' + (o.all ? '<span class="ok">ready</span>' : `<span class="bad">not ready.</span> ${o.app ? 'Press Listen and download the listening part.' : 'Keep the app open with internet for a minute, then look here again.'}`); }); if ($('#m-fix')) $('#m-fix').onclick = () => { tries = 0; startFinder(); draw(); };
  $('#m-make').onclick = make; $('#m-edit').onclick = () => edit(S()); $('#m-all').onclick = all; $('#m-rec').onclick = recordings;
  $('#m-dark').onclick = e => { const d = document.documentElement; if (d.dataset.dark === undefined) d.dataset.dark = ''; else delete d.dataset.dark; keep.set('dark', d.dataset.dark !== undefined); e.target.textContent = d.dataset.dark === undefined ? 'Dark screen' : 'Light screen'; };
  const size = n => { const v = Math.max(16, Math.min(38, keep.get('size', 21) + n)); keep.set('size', v); document.documentElement.style.setProperty('--size', v + 'px'); toast('Letters: ' + v, 1200); }; $('#m-less').onclick = () => size(-2); $('#m-big').onclick = () => size(2);
}
function all() {
  show('My sermons', sermons.map(s => `<div class="row"><button data-s="${esc(s.id)}"><b>${esc(s.title)}</b>${s.id === S().id ? '<small>Open now</small>' : ''}</button>${sermons.length > 1 ? `<button class="x" data-del="${esc(s.id)}">Delete</button>` : ''}</div>`).join(''), '<button class="btn main" id="new">New sermon</button>');
  $('#new').onclick = make;
  sheet.querySelector('.box').onclick = e => { const o = e.target.closest('[data-s]'), d = e.target.dataset.del; if (o) { id = o.dataset.s; save(); view = 'sermon'; draw(); shut(); } if (d) { if (e.target.textContent !== 'Tap again') { e.target.textContent = 'Tap again'; return; } sermons = sermons.filter(s => s.id !== d); if (id === d) id = sermons[0].id; save(); draw(); all(); } };
}
// ---- A whole sermon at once: spoken or pasted ----
let dict = null, lastWord = 0;
/** Words spoken into the sermon box. A pause begins a new point. */
function dictated(fresh, said) {
  say(said.slice(-90), false); const e = $('#raw'); if (!e || !fresh) return; const now = Date.now(), gap = lastWord && now - lastWord > 1800; lastWord = now;
  let t = e.value; const start = !t.trim() || gap || /\n\s*$/.test(t); if (gap && t.trim()) t = t.trimEnd() + (/[.!?:]$/.test(t.trimEnd()) ? '' : '.') + '\n\n';
  let f = fresh.replace(/\bi\b/g, 'I'); if (start && /^\s/.test(fresh)) f = f.trimStart().replace(/^./, c => c.toUpperCase()); e.value = t + f; e.scrollTop = e.scrollHeight; keep.set('draft', e.value);
}
function make() {
  show('Make a sermon', `<p class="note">Speak your sermon, or paste one that Claude has arranged. Then tap <b>Fill the places</b>, and it appears on the home page.</p><div class="foot2" style="margin:0"><button class="btn" id="mk-speak">Speak</button><button class="btn" id="mk-paste">Paste</button></div><textarea id="raw" style="flex:1;min-height:34vh" placeholder="Your words will appear here">${esc(keep.get('draft', ''))}</textarea><p class="note">While speaking, pause before a new point. Say a word such as "introduction", "body" or "conclusion" alone, and what follows goes there.</p><button class="btn" id="mk-ask">Copy for Claude to arrange</button><div class="foot2" style="margin:0"><button class="btn" id="mk-hand">Write by hand</button><button class="btn" id="mk-clear">Empty the box</button></div>`, '<button class="btn main" id="mk-fill">Fill the places</button>');
  const e = $('#raw'), b = $('#mk-speak'), store = () => keep.set('draft', e.value); e.oninput = store;
  const stop = async () => { if (!dict) return; const mine = dict.mine; dict = null; b.textContent = 'Speak'; b.classList.remove('main'); if (mine) await stopEar(); };
  b.onclick = async () => {
    if (dict) return stop(); if (!await have()) return askEar(); ear.asked = true; const mine = !ear.on; b.disabled = true; b.textContent = 'Getting ready…'; if (mine) await startEar(); b.disabled = false; if (!ear.on) { b.textContent = 'Speak'; return; }
    dict = { mine }; lastWord = 0; b.textContent = 'Stop: I am listening'; b.classList.add('main');
  };
  $('#mk-paste').onclick = async () => { try { const t = await navigator.clipboard.readText(); if (!t.trim()) throw 0; e.value = t; store(); toast('Pasted. Now tap Fill the places.'); } catch { e.focus(); toast('Hold your finger in the box, then choose Paste.', 6000); } };
  $('#mk-ask').onclick = async () => { if (e.value.trim().length < 20) return toast('Speak or write your sermon first.'); await stop(); try { await navigator.clipboard.writeText(ASK + e.value.trim()); toast('Copied. Paste it in Claude, copy the answer, then come back here and tap Paste.', 9000); } catch { e.select(); toast('Hold your finger on the words and choose Copy.'); } };
  let sure; $('#mk-clear').onclick = ev => { if (!sure) { sure = true; ev.target.textContent = 'Sure? Tap again'; return; } e.value = ''; store(); sure = false; ev.target.textContent = 'Empty the box'; };
  $('#mk-hand').onclick = async () => { await stop(); onShut = null; edit({ id: 's' + Date.now(), title: '' }, true); };
  $('#mk-fill').onclick = async () => {
    await stop(); if (e.value.trim().length < 20) return toast('Speak or paste your sermon first.'); const r = arrange(e.value), n = { id: 's' + Date.now(), edited: Date.now(), theme: '', intro: '', body: '', end: '', bible: '', today: '', history: '', ...r, title: r.title || 'Sermon of ' + new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) };
    sermons.unshift(n); id = n.id; if (!save()) { sermons.shift(); return; } keep.set('draft', ''); view = 'sermon'; draw(); onShut = null; shut(); toast('Your sermon is on the home page. Read it through before you preach.', 7000);
  };
  onShut = stop;
}
function edit(s, fresh) {
  const f = (k, n, h = '') => `<label>${n}${h && `<small>${h}</small>`}<textarea id="e-${k}">${esc(s[k] || '')}</textarea></label>`;
  show(fresh ? 'New sermon' : 'Change this sermon', `<label>Title<input id="e-title" value="${esc(s.title)}"></label><p class="note">Leave an empty line between points. Begin a line with # to make it a heading; headings show as "Next".</p>${PARTS.map(([k, n]) => f(k, n)).join('')}${Object.keys(PAGES).map(k => f(k, PAGES[k][0], PAGES[k][1])).join('')}`, '<button class="btn main" id="e-save">Save</button>');
  const take = () => { const o = { ...s, edited: Date.now(), title: $('#e-title').value.trim() || 'Sermon without a title' }; for (const k of [...PARTS.map(p => p[0]), ...Object.keys(PAGES)]) o[k] = $('#e-' + k).value; return o; }, first = JSON.stringify({ ...take(), edited: 0 });
  const put = () => { const o = take(); if (JSON.stringify({ ...o, edited: 0 }) === first) return; const i = sermons.findIndex(x => x.id === s.id); if (i < 0) sermons.unshift(o); else sermons[i] = o; id = o.id; if (save()) toast('Saved'); view = 'sermon'; draw(); };
  onShut = put; $('#e-save').onclick = shut; // closing in any way also saves, so that nothing he wrote is lost
}

document.documentElement.style.setProperty('--size', keep.get('size', 21) + 'px'); if (keep.get('dark')) document.documentElement.dataset.dark = '';
draw(); drawCards(); say('Not listening'); if (navigator.serviceWorker) { const old = navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js').catch(() => {}); navigator.serviceWorker.ready.then(() => setTimeout(tellOffline, 1500)); navigator.serviceWorker.addEventListener('controllerchange', () => { if (!old) return; if (ear.on || rec || sheet.open) toast('The app has a new version. Close it and open it again.', 12000); else location.reload(); }); }
