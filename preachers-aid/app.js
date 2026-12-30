import sample from './sample.js';
import { words } from './words.js';
import { Follow } from './follow.js';
import * as mic from './mic.js';
const $ = s => document.querySelector(s), esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const keep = { get(k, d) { try { return JSON.parse(localStorage.getItem('aid.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('aid.' + k, JSON.stringify(v)); return true; } catch { toast('The phone could not save this. Its storage may be full.'); return false; } } };
let toastT; const toast = (t, ms = 4500) => { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), ms); };

// ---- Sermons ----
let sermons = keep.get('sermons') || [sample], id = keep.get('now', sermons[0].id), view = 'sermon', S = () => sermons.find(s => s.id === id) || sermons[0];
const PARTS = [['theme', 'Theme'], ['intro', 'Introduction'], ['body', 'Body'], ['end', 'Conclusion']];
const PAGES = { bible: ['Bible examples', 'Write people and stories from the Bible that fit this sermon.'], today: ['The world today', 'Write examples of people living today: a testimony, a neighbour, something in the news. Check that each one is true.'], history: ['World history', 'Write examples from history that fit this sermon.'] };
let spans = [], fol, nowAt = -1, handsOff = 0, places = {};
const blocks = t => (t || '').split(/\n\s*\n|\n(?=#)|(?<=^#.*)\n/m).map(b => b.trim()).filter(Boolean);
const split = t => t.match(/[^.!?]+(?:[.!?]+["”’)]*(?:\s*\([^)]*\)[.]?)?\s*|$)/g) || [t];
function draw() {
  const s = S(), st = $('#stage'); spans = []; nowAt = -1;
  document.querySelectorAll('#tabs button').forEach(b => b.dataset.v === view ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  const text = (t, live) => blocks(t).map(b => {
    const head = /^#+\s*/.test(b), x = b.replace(/^#+\s*/, ''); if (!live) return head ? `<h2>${esc(x)}</h2>` : `<p>${esc(x)}</p>`;
    const html = (head ? [x] : split(x)).map(q => { spans.push({ text: q, head }); return `<span class="s" data-i="${spans.length - 1}">${esc(q)}</span>`; }).join(''); return head ? `<h2>${html}</h2>` : `<p>${html}</p>`;
  }).join('');
  if (view === 'sermon') {
    st.innerHTML = `<h1>${esc(s.title)}</h1>` + PARTS.filter(([k]) => s[k]?.trim()).map(([k, n]) => `<div class="part">${n}</div>${text(s[k], true)}`).join('') || '';
    st.querySelectorAll('.s').forEach(e => spans[e.dataset.i].el = e); const at = fol?.of === s.id + s.edited ? fol.at : 0; fol = new Follow(spans); fol.of = s.id + s.edited; fol.at = at;
    if (!spans.length) st.innerHTML += '<p class="empty">This sermon is empty. Open More, then Write or change this sermon.</p>';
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
const go = v => { places[view] = $('#stage').scrollTop; view = v; handsOff = 0; draw(); };
$('#tabs').onclick = e => e.target.dataset.v && go(e.target.dataset.v);
for (const ev of ['touchmove', 'wheel']) $('#stage').addEventListener(ev, () => handsOff = Date.now() + 8000, { passive: true });
$('#stage').addEventListener('click', e => { const s = e.target.closest('.s'); if (s) { fol.jump(+s.dataset.i); handsOff = Date.now() + 1500; mark(+s.dataset.i); } });

// ---- Scriptures on the top part ----
const finder = new Worker('find.js', { type: 'module' }); let cards = [], shown = [], since = 0, foundCb, openCb;
finder.onmessage = ({ data }) => { if (data.heard) suggest(data.heard); if (data.found) foundCb?.(data); if (data.passage) openCb?.(data); };
finder.onerror = () => toast('The Bible could not open. Connect to the internet once, then open the app again.');
const sure = { named: 3, quote: 2, story: 2, verse: 1 };
function suggest(list) {
  if (!list.length) return; const ids = cards.map(c => c.id);
  if (list.every(x => ids.includes(x.id)) && list[0].id === ids[0]) { since = Date.now(); return; }
  // Something he named aloud comes at once. A guess waits, so that the screen does not jump while he reads.
  if (cards.length && list[0].kind !== 'named' && Date.now() - since < (cards[0].kind === 'named' ? 9000 : 4000) && !(list[0].id === ids[0])) return;
  if (list[0].kind === 'named') { // "Romans 8", then "Romans 8:20", then "Romans 8:28": only the last stays
    const half = x => x.kind === 'named' && x.id !== list[0].id && x.b === list[0].b && Date.now() - (x.t || since) < 5000; shown = shown.filter(x => !half(x)); cards = cards.filter(x => !half(x));
  }
  cards = [...list, ...cards.filter(c => !list.some(x => x.id === c.id))].slice(0, 3); since = Date.now();
  for (const x of [...list].slice(0, 3).reverse()) { shown = shown.filter(y => y.id !== x.id); shown.unshift({ ...x, t: Date.now() }); } $('#past').hidden = false; drawCards();
}
const label = c => c.kind === 'quote' ? c.by : c.ref;
function drawCards() {
  const [a, ...r] = cards, box = $('#cards'); box.className = r.length ? 'many' : '';
  if (!a) { box.innerHTML = `<p class="idle">${ear.on ? 'Preach. The scriptures you speak about will appear here.' : 'Press Listen, then preach. The scriptures you speak about will appear here.'}</p>`; return; }
  box.innerHTML = `<button class="lead" data-n="0"><b>${esc(label(a))}${a.title ? ` <em>${esc(a.title)}</em>` : a.kind === 'quote' ? ` <em>${esc(a.from)}</em>` : ''}</b><span>${esc(a.text)}</span></button>` + (r.length ? `<div class="rest">${r.map((c, i) => `<button data-n="${i + 1}">${esc(label(c))}</button>`).join('')}</div>` : '');
}
$('#cards').onclick = e => { const b = e.target.closest('[data-n]'); if (b) read(cards[b.dataset.n]); };
const sheet = $('#sheet'); let onShut;
function show(title, body, foot = '') { sheet.innerHTML = `<div class="head"><h2>${esc(title)}</h2><button class="x" data-shut>Close</button></div><div class="box">${body}</div>${foot && `<div class="foot">${foot}</div>`}`; if (!sheet.open) { sheet.showModal(); history.pushState({ sheet: 1 }, ''); } sheet.querySelector('.box').scrollTop = 0; }
const shut = () => { if (sheet.open) history.back(); };
addEventListener('popstate', () => { if (sheet.open) { sheet.close(); onShut?.(); onShut = null; } });
sheet.addEventListener('cancel', e => { e.preventDefault(); shut(); });
sheet.addEventListener('click', e => e.target.closest('[data-shut]') && shut());
function read(c, chapter) {
  if (c.kind === 'quote') return show(c.by, `<div class="verses"><p>${esc(c.text)}</p></div><p class="note">${esc(c.from)}</p>`, '<button class="btn main" data-shut>Back to my sermon</button>');
  openCb = d => { show(chapter ? c.ref.replace(/:.*/, '') : c.ref, `${c.title ? `<p class="note">${esc(c.title)}</p>` : ''}<div class="verses">${d.passage.map(v => `<p><span class="${chapter && v.on ? 'on' : ''}"><sup>${v.v}</sup>${esc(v.t)}</span></p>`).join('')}</div><p class="note">King James Version</p>`, `${chapter ? '' : '<button class="btn" id="whole">Whole chapter</button>'}<button class="btn main" data-shut>Back to my sermon</button>`); if (chapter) sheet.querySelector('.on')?.scrollIntoView({ block: 'center' }); else $('#whole').onclick = () => read(c, true); };
  finder.postMessage({ open: { b: c.b, c: c.c, v: c.v, v2: c.v2, c2: c.c2 }, chapter });
}
const listOf = l => l.map((c, i) => `<div class="row"><button data-k="${i}"><b>${esc(label(c))}</b><small>${esc(c.title || c.text.slice(0, 90))}</small></button></div>`).join('');
$('#past').onclick = () => { const l = shown.slice(0, 40); show('Shown while you preached', listOf(l)); sheet.querySelectorAll('[data-k]').forEach(b => b.onclick = () => read(l[b.dataset.k])); };
$('#find').onclick = () => {
  show('Find a scripture', '<label>Tell the story, or write a few words<input id="q" type="search" placeholder="David poured the water" autocomplete="off"></label><div id="res"></div>'); const q = $('#q'); q.focus(); let t;
  q.oninput = () => { clearTimeout(t); t = setTimeout(() => q.value.trim().length > 2 && finder.postMessage({ search: q.value }), 250); };
  foundCb = d => { const r = $('#res'); if (!r || d.q !== q.value) return; r.innerHTML = d.found.length ? listOf(d.found) : '<p class="note">Nothing found. Try other words, or the name of a person in the story.</p>'; r.querySelectorAll('[data-k]').forEach(b => b.onclick = () => read(d.found[b.dataset.k])); };
};

// ---- Listening ----
const ear = { on: false, got: false }, EAR = 'aid-ear-1', FILES = ['ear/encoder.onnx', 'ear/decoder.onnx', 'ear/joiner.onnx', 'ear/model.json', 'ear/worker.js', 'ear/ort.wasm.min.js', 'ear/ort-wasm-simd-threaded.mjs', 'ear/ort-wasm-simd-threaded.wasm'], TOTAL = 60e6;
const say = (t, msg = true) => { const e = $('#hear-t'); e.textContent = t; e.classList.toggle('msg', msg); };
const have = async () => { const c = await caches.open(EAR); return (await Promise.all(FILES.map(f => c.match(f)))).every(Boolean); };
async function fetchEar(bar) {
  const c = await caches.open(EAR); let got = 0;
  for (const f of FILES) {
    if (await c.match(f)) continue; const r = await fetch(f, { cache: 'no-store' }); if (!r.ok) throw new Error(f); const parts = [], rd = r.body.getReader();
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; bar(got); }
    await c.put(f, new Response(new Blob(parts), { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } }));
  }
}
let past = 0, tail = '', lastHeard = '', slow = 0;
function heard(said) {
  if (said.length < past) past = 0; tail = said.slice(-420); say(tail.slice(-90), false); if (tail === lastHeard) return; lastHeard = tail;
  finder.postMessage({ hear: tail }); if (Date.now() >= handsOff || view !== 'sermon') { const i = fol.hear(words(tail)); if (i >= 0) mark(i); }
}
async function awake(on) { try { if (on) awake.lock = await navigator.wakeLock.request('screen'); else if (!ear.on && !rec) { await awake.lock?.release(); awake.lock = null; } } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && (ear.on || rec)) awake(true); });
const lost = w => { if (w === 'mute') { say('Another app or a call has taken the microphone.'); $('#dot').className = ''; toast('Another app or a call has taken the microphone. Close it, and listening will go on.', 9000); } else if (w === 'unmute') { say('Listening again'); $('#dot').className = 'on'; } else { if (ear.on) stopEar(); if (rec) stopRec(); toast('The microphone stopped. Press Listen or Record again.', 9000); } };
const micErr = e => e.name === 'NotAllowedError' ? 'The app may not use the microphone yet. Tap the sign beside the address, then Permissions, and allow the microphone.' : e.name === 'NotFoundError' ? 'No microphone was found on this device.' : 'The microphone did not open: ' + e.message;
async function startEar() {
  if (!await have()) return askEar();
  const b = $('#listen'); b.disabled = true; say('Getting ready to listen…');
  try {
    if (!ear.w) ear.w = new Worker('ear/worker.js');
    let ready = false; const early = [];
    await mic.open('ear', d => { if (ready) ear.w.postMessage({ sound: d }); else early.push(d); }, lost);
    await new Promise((ok, no) => { ear.w.onerror = () => no(new Error('The listening part did not start.')); ear.w.onmessage = ({ data }) => { if (data.ready) ok(); if (data.error) no(new Error(data.error)); }; ear.w.postMessage({ start: 1, rate: mic.soundRate() }); });
    ear.w.onmessage = ({ data }) => { if (!ear.on) return; if (data.said) heard(data.said); if (data.error) { stopEar(); toast('Listening stopped: ' + data.error, 9000); } if (data.wait > 6 && Date.now() > slow) { slow = Date.now() + 60000; toast('This phone is ' + Math.round(data.wait) + ' seconds behind your voice.'); } };
    ear.on = true; ready = true; early.splice(0).slice(-60).forEach(d => ear.w.postMessage({ sound: d })); lastHeard = ''; b.classList.add('on'); b.lastElementChild.textContent = 'Listening'; $('#dot').className = 'on'; say('Listening'); awake(true); if (!cards.length) drawCards();
  } catch (e) { await mic.close('ear'); ear.w?.terminate(); ear.w = null; say('Not listening'); toast(e.name?.startsWith('Not') ? micErr(e) : e.message, 9000); }
  b.disabled = false;
}
async function stopEar() { ear.on = false; await mic.close('ear'); ear.w?.terminate(); ear.w = null; const b = $('#listen'); b.classList.remove('on'); b.lastElementChild.textContent = 'Listen'; $('#dot').className = ''; $('#dot').style.transform = ''; say('Not listening'); if (!cards.length) drawCards(); awake(false); }
$('#listen').onclick = () => ear.on ? stopEar() : startEar();
mic.setLevel(p => { if (ear.on || rec) $('#dot').style.transform = `scale(${.7 + Math.min(1, p * 2.5) * .7})`; });
function askEar() {
  show('Get the listening part', `<p style="margin:0">To hear you without internet, the app must first download its listening part. This happens once and uses about 45 to 60 MB of data.</p><p class="note">Your voice stays on this phone. Nothing you say is sent anywhere.</p><progress id="pb" max="1" value="0" hidden></progress><p class="note" id="pt"></p>`, '<button class="btn" data-shut>Not now</button><button class="btn main" id="get">Download</button>');
  $('#get').onclick = async e => {
    e.target.disabled = true; $('#pb').hidden = false; $('#pt').textContent = 'Keep the app open.';
    try { await fetchEar(n => { if ($('#pb')) { $('#pb').value = Math.min(.99, n / TOTAL); $('#pt').textContent = Math.round(n / 1e6) + ' MB. Keep the app open.'; } }); toast('Ready. Press Listen.'); shut(); }
    catch { if ($('#pt')) { $('#pt').textContent = 'The download stopped. Check your internet and press Download again; finished files are kept.'; e.target.disabled = false; } }
  };
}

// ---- Recording ----
let rec, tick; const clock = s => `${s >= 3600 ? Math.floor(s / 3600) + ':' : ''}${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
async function startRec() {
  const b = $('#rec'); b.disabled = true;
  try { rec = await mic.record(S().title, lost, () => toast('The recording could not be saved. The phone may be full.', 9000)); const t0 = Date.now(); b.classList.add('on'); tick = setInterval(() => b.lastElementChild.textContent = clock((Date.now() - t0) / 1000), 500); awake(true); } catch (e) { rec = null; toast(micErr(e), 9000); } b.disabled = false;
}
async function stopRec() { const b = $('#rec'); b.disabled = true; clearInterval(tick); const m = await rec.stop(); rec = null; b.classList.remove('on'); b.lastElementChild.textContent = 'Record'; b.disabled = false; toast(`Saved: ${clock(m.secs)}. Find it in More, Recordings.`); awake(false); }
$('#rec').onclick = () => rec ? stopRec() : startRec();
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

// ---- More ----
const save = () => keep.set('sermons', sermons) && keep.set('now', id);
$('#more').onclick = () => {
  show('More', `<button class="btn main" id="m-edit">Write or change this sermon</button><button class="btn" id="m-all">My sermons</button><button class="btn" id="m-rec">Recordings</button><button class="btn" id="m-dark">${document.documentElement.dataset.dark === undefined ? 'Dark screen' : 'Light screen'}</button><div class="row"><div><b>Size of the letters</b></div><button class="x" id="m-less">Smaller</button><button class="x" id="m-big">Bigger</button></div><p class="note">Your sermons and recordings stay on this phone only. If you clear Chrome's data, they are lost, so download recordings that you want to keep.</p><p class="note">The scriptures shown are suggestions. Check them before you read them out.</p>`);
  $('#m-edit').onclick = () => edit(S()); $('#m-all').onclick = all; $('#m-rec').onclick = recordings;
  $('#m-dark').onclick = e => { const d = document.documentElement; if (d.dataset.dark === undefined) d.dataset.dark = ''; else delete d.dataset.dark; keep.set('dark', d.dataset.dark !== undefined); e.target.textContent = d.dataset.dark === undefined ? 'Dark screen' : 'Light screen'; };
  const size = n => { const v = Math.max(16, Math.min(38, keep.get('size', 21) + n)); keep.set('size', v); document.documentElement.style.setProperty('--size', v + 'px'); toast('Letters: ' + v, 1200); }; $('#m-less').onclick = () => size(-2); $('#m-big').onclick = () => size(2);
};
function all() {
  show('My sermons', sermons.map(s => `<div class="row"><button data-s="${esc(s.id)}"><b>${esc(s.title)}</b>${s.id === S().id ? '<small>Open now</small>' : ''}</button>${sermons.length > 1 ? `<button class="x" data-del="${esc(s.id)}">Delete</button>` : ''}</div>`).join(''), '<button class="btn main" id="new">New sermon</button>');
  $('#new').onclick = () => edit({ id: 's' + Date.now(), title: '' }, true);
  sheet.querySelector('.box').onclick = e => { const o = e.target.closest('[data-s]'), d = e.target.dataset.del; if (o) { id = o.dataset.s; save(); view = 'sermon'; draw(); shut(); } if (d) { if (e.target.textContent !== 'Tap again') { e.target.textContent = 'Tap again'; return; } sermons = sermons.filter(s => s.id !== d); if (id === d) id = sermons[0].id; save(); draw(); all(); } };
}
function edit(s, fresh) {
  const f = (k, n, h = '') => `<label>${n}${h && `<small>${h}</small>`}<textarea id="e-${k}">${esc(s[k] || '')}</textarea></label>`;
  show(fresh ? 'New sermon' : 'Change this sermon', `<label>Title<input id="e-title" value="${esc(s.title)}"></label><p class="note">Leave an empty line between points. Begin a line with # to make it a heading; headings show as "Next".</p>${PARTS.map(([k, n]) => f(k, n)).join('')}${Object.keys(PAGES).map(k => f(k, PAGES[k][0], PAGES[k][1])).join('')}`, '<button class="btn main" id="e-save">Save</button>');
  const take = () => { const o = { ...s, edited: Date.now(), title: $('#e-title').value.trim() || 'Sermon without a title' }; for (const k of [...PARTS.map(p => p[0]), ...Object.keys(PAGES)]) o[k] = $('#e-' + k).value; return o; }, first = JSON.stringify({ ...take(), edited: 0 });
  const put = () => { const o = take(); if (JSON.stringify({ ...o, edited: 0 }) === first) return; const i = sermons.findIndex(x => x.id === s.id); if (i < 0) sermons.unshift(o); else sermons[i] = o; id = o.id; if (save()) toast('Saved'); view = 'sermon'; draw(); };
  onShut = put; $('#e-save').onclick = shut; // closing in any way also saves, so that nothing he wrote is lost
}

document.documentElement.style.setProperty('--size', keep.get('size', 21) + 'px'); if (keep.get('dark')) document.documentElement.dataset.dark = '';
draw(); drawCards(); say('Not listening'); navigator.serviceWorker?.register('sw.js').catch(() => {});
