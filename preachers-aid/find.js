// The finder: hears words, answers with scriptures. It runs beside the page so that the screen never waits for it.
import { stem, STOP, words } from './words.js';
let B, vs, tok, vb, vc, vv, ids = new Map(), stop = [], rare = [], low = new Set(), post = new Map(), idf, N, stories, quotes, known, sw = new Map(), like = new Map();
const one = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const ten = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const ready = (async () => {
  const [k, s, q, f] = await Promise.all(['kjv.json', 'stories.json', 'quotes.json', 'verses.json'].map(f => fetch(f).then(r => { if (!r.ok) throw new Error(f); return r.json(); })));
  B = k;
  const T = [], start = [0], lists = new Map(), cache = new Map(); vb = []; vc = []; vv = [];
  const st = w => { let x = cache.get(w); if (x === undefined) cache.set(w, x = stem(w)); return x; };
  k.books.forEach((b, i) => b.forEach((c, j) => c.forEach((t, v) => {
    const at = vb.length; vb.push(i); vc.push(j); vv.push(v);
    for (const w of words(t)) { const x = st(w); let n = ids.get(x); if (n === undefined) { n = ids.size; ids.set(x, n); lists.set(x, []); } T.push(n); const l = lists.get(x); if (l[l.length - 1] !== at) l.push(at); }
    for (const w of t.match(/\b[a-z][a-z']+/g) || []) low.add(st(w)); start.push(T.length);
  })));
  tok = Uint16Array.from(T); vs = Int32Array.from(start); vb = Uint8Array.from(vb); vc = Uint8Array.from(vc); vv = Uint8Array.from(vv);
  N = vb.length; for (const [w, l] of lists) post.set(w, STOP.has(w) ? { length: l.length } : Int32Array.from(l));
  idf = w => Math.log(N / (1 + (post.get(w)?.length ?? N / 40)));
  for (const [w, n] of ids) { stop[n] = STOP.has(w); rare[n] = stop[n] ? .5 : Math.min(7, idf(w)); }
  const prep = x => x.k.split(' ').map(g => g.split('/').map(stem));
  stories = s.map(x => ({ ...x, g: prep(x) })); quotes = q.map(x => ({ ...x, g: prep(x) })); known = f.map(x => ({ ...x, g: prep(x) }));
  for (const x of stories) for (const g of x.g) for (const w of new Set(g)) sw.set(w, (sw.get(w) || 0) + 1);
  for (const x of [...stories, ...known]) for (const w of x.g.flat()) if (w.length > 3) { const b = bones(w), nm = !low.has(w), was = like.get(b); if (b.length < (nm ? 2 : 3)) continue; if (was === undefined || (was !== w && nm && (was === '' || low.has(was)))) like.set(b, w); else if (was !== w && nm === !low.has(was)) like.set(b, ''); }
  postMessage({ ready: true, names: k.names, chapters: k.books.map(b => b.length) });
})();
ready.catch(e => postMessage({ broken: String(e) }));
/** The sound of a word without its vowels: "Zakius" and "Zacchaeus", "Golayath" and "Goliath" come out alike. */
const bones = w => w[0].replace(/[aeiou]/, 'a').replace(/[ckq]/, 'k').replace('z', 's') + w.slice(1).replace(/ph/g, 'f').replace(/ch|ck|c|q|x/g, 'k').replace(/z/g, 's').replace(/v/g, 'f').replace(/d/g, 't').replace(/b/g, 'p').replace(/[aeiouyhw]/g, '').replace(/(.)\1+/g, '$1');
/** The words heard, made comparable. A word that is not in the Bible at all is read as the name or word it sounds like. */
const ear = w => { const s = stem(w); if (s.length < 4 || post.has(s) || STOP.has(s) || sw.has(s)) return s; return like.get(bones(s)) || s; };

const name = (b, c, v, v2) => `${B.names[b]} ${c + 1}${v === undefined ? '' : ':' + (v + 1) + (v2 > v ? '-' + (v2 + 1) : '')}`;
const alias = { psalms: 'psalm', revelations: 'revelation', songs: 'song', canticles: 'song', proverb: 'proverbs', act: 'acts', roman: 'romans', corinthian: 'corinthians', galatian: 'galatians', ephesian: 'ephesians', philippian: 'philippians', colossian: 'colossians', hebrew: 'hebrews', number: 'numbers', philemon: 'philemon', habakuk: 'habakkuk', judge: 'judges', king: 'kings', samuels: 'samuel', thessalonian: 'thessalonians', isiah: 'isaiah', exedus: 'exodus', "peter's": 'peter' };
const rank = { first: 1, one: 1, '1': 1, second: 2, two: 2, '2': 2, third: 3, three: 3, '3': 3 };

/** Reads one number from the words at i: [value, next i], or nothing. */
function num(w, i) {
  if (/^\d+$/.test(w[i])) return [+w[i], i + 1];
  let n = one.indexOf(w[i]), j = i + 1;
  if (n > 0 && w[j] === 'hundred') { n *= 100; j++; if (w[j] === 'and') j++; const r = num(w, j); if (r && r[0] < 100) return [n + r[0], r[1]]; return [n, w[j - 1] === 'and' ? j - 1 : j]; }
  if (n > 0 && n < 10 && ['oh', 'o', 'zero'].includes(w[j]) && one.indexOf(w[j + 1]) > 0 && one.indexOf(w[j + 1]) < 10) return [n * 100 + one.indexOf(w[j + 1]), j + 2];
  if (n > 0) return [n, j];
  if (ten[w[i]]) { const u = one.indexOf(w[j]); return u > 0 && u < 10 ? [ten[w[i]] + u, j + 1] : [ten[w[i]], j]; }
}
/** Scriptures named aloud: "second Samuel chapter twenty three verse fifteen", "John three sixteen", "Psalm 23". */
function named(w) {
  const out = [];
  for (let i = 0; i < w.length; i++) {
    let t = alias[w[i]] || w[i], j = i + 1; if (t === 'song' && w[j] === 'of') j += 2;
    const full = B.names.findIndex(n => n.toLowerCase().split(' ')[0] === t), nth = B.names.some(n => n.toLowerCase().endsWith(' ' + t) && /^\d/.test(n)) && rank[w[i - 1]];
    const b = nth ? B.names.findIndex(n => n.toLowerCase() === nth + ' ' + t) : full; if (b < 0) continue;
    const said = w[j] === 'chapter'; if (said) j++;
    const c = num(w, j); if (!c) continue; let [ch, n] = c;
    if (b === 18 && ch === 1 && !said) { const r = num(w, n); if (r && r[0] >= 10 && r[0] <= 50) { ch = 100 + r[0]; n = r[1]; } }
    const single = B.books[b].length === 1 && ch > 1; let v, v2;
    if (single) { v = ch; ch = 1; }
    else {
      const mark = ['verse', 'verses', 'versus', 'thus', 'worse', 'first', 'vs'].includes(w[n]); let k = mark ? n + 1 : n; if (mark && ['from', 'number'].includes(w[k])) k++;
      const r = num(w, k); if (r) { v = r[0]; n = r[1]; if (['to', 'through', 'and'].includes(w[n])) { const e = num(w, w[n + 1] === 'verse' ? n + 2 : n + 1); if (e && e[0] > v && e[0] < v + 40) v2 = e[0]; } }
    }
    const C = B.books[b][ch - 1]; if (!C) continue; if (v > C.length) v = undefined; if (v2 > C.length) v2 = C.length;
    if (v === undefined && !said && !/^\d/.test(B.names[b]) && ['mark', 'job', 'numbers', 'acts', 'john', 'james', 'judges'].includes(t) && b !== 18 && num(w, j)[0] < 3) continue; // "Mark one", "John two of them"
    out.push({ kind: 'named', at: i, b, c: ch - 1, v: v ? v - 1 : 0, v2: v ? (v2 || v) - 1 : C.length - 1, whole: !v });
  }
  return out;
}

/** How well the end of the speech follows a verse, word after word in order. */
function follow(a, id) {
  const from = vs[id], len = vs[id + 1] - from, all = new Set(); let best = 0, hits = 0, prev = new Float32Array(len + 1), ph = new Uint8Array(len + 1);
  for (const x of a) {
    const cur = new Float32Array(len + 1), ch = new Uint8Array(len + 1), val = x < 0 ? 0 : rare[x];
    for (let j = 1; j <= len; j++) {
      const m = x === tok[from + j - 1] ? prev[j - 1] + val : -1, u = prev[j] - .8, l = cur[j - 1] - .5;
      if (m >= u && m >= l && m > 0) { all.add(j); cur[j] = m; ch[j] = ph[j - 1] + (stop[x] ? 0 : 1); } else if (u > l && u > 0) { cur[j] = u; ch[j] = ph[j]; } else if (l > 0) { cur[j] = l; ch[j] = ch[j - 1]; }
      if (cur[j] > best) { best = cur[j]; hits = ch[j]; }
    }
    prev = cur; ph = ch;
  }
  return [best, hits, all.size / len];
}
function quoted(w, easy) {
  const st = w.slice(-26).map(ear), key = [...new Set(st)].filter(x => !STOP.has(x) && post.has(x)), sc = new Map(), num = st.map(x => ids.get(x) ?? -1);
  for (const x of key) { const p = post.get(x), g = idf(x); if (p.length < 4000) for (const id of p) sc.set(id, (sc.get(id) || 0) + g); }
  return [...sc].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([id]) => { const [s, h, part] = follow(num, id); return { id, s, h, part }; })
    .filter(x => easy ? x.s > 5 : (x.h >= 3 && x.s >= 15) || (x.part >= .8 && x.h >= 2 && x.s >= 11)).sort((a, b) => b.s - a.s).slice(0, 3)
    .map(({ id, s }) => ({ kind: 'verse', b: vb[id], c: vc[id], v: vv[id], v2: vv[id], s }));
}
const weight = w => Math.log(1 + stories.length / (sw.get(w) || 1));
/** A keyword counts in full when it was heard, and for about half when only something that sounds like it was heard ("walter" for "water"). */
function hits(g, set, val) {
  let s = 0, n = 0, top = 0, soft = 0;
  for (const alt of g) {
    const h = alt.find(x => set.has(x)); if (h) { const v = val(h); s += v; n++; top = Math.max(top, v); continue; }
    const k = alt.find(x => x.length > 3 && set.sound.has(bone(x))); if (k) { s += val(k) * .55; soft++; }
  }
  return [s, n + soft * .6, top];
}
const boneOf = new Map(), bone = w => { let b = boneOf.get(w); if (b === undefined) { b = bones(w); boneOf.set(w, b = b.length > 2 ? b : '-' + w); } return b; };
const setOf = l => { const x = new Set(l); x.sound = new Set(l.filter(w => w.length > 3 && !STOP.has(w)).map(bone)); return x; };
const parse = r => { const m = r.match(/^(.+) (\d+):(\d+)(?:-(?:(\d+):)?(\d+))?$/); return { b: B.names.indexOf(m[1]), c: m[2] - 1, v: m[3] - 1, c2: (m[4] || m[2]) - 1, v2: (m[5] || m[3]) - 1 }; };
const HALF = globalThis.HALF || [6, 9.3], FAM = globalThis.FAM || [.6, 8]; // how much proof a scripture needs before it is shown
/** Bible stories told in his own words. */
function told(w, easy) {
  const st = w.map(ear), now = setOf(st.slice(-14)), set = setOf(st.slice(-38)), near = setOf(st.slice(-26));
  const name = x => x.g.some(g => g.some(y => near.has(y) && ids.has(y) && !low.has(y) && weight(y) > 2.6)); // he has said the name of someone in the story
  return stories.map(x => { const [s, n, top] = hits(x.g, set, weight), [s2, n2] = hits(x.g, near, weight), [, fresh] = hits(x.g, now, weight); return { x, s, n, top, sure: top > 3.4 && n >= 2.6 && s >= 10, half: n2 >= 1.6 && s2 >= HALF[0] && name(x) || n2 >= 2.6 && s2 >= HALF[1], fresh }; })
    .filter(r => easy ? r.s > 3 && r.top > 2.4 : r.fresh && (r.sure || r.half)).sort((a, b) => b.s - a.s)
    .filter((r, i, a) => r.s > a[0].s * .62).slice(0, 3).map(r => ({ kind: 'story', title: r.x.t, ref: r.x.r, ...parse(r.x.r), s: r.s, maybe: !r.sure }));
}
/** Well-known verses said in everyday English: "seek first the kingdom, and these things will be added". */
const plain = w => STOP.has(w) ? .8 : Math.min(6, idf(w));
function famous(w, easy) {
  const st = w.slice(-19).map(ear), set = setOf(st), now = setOf(st.slice(-7));
  return known.map(x => { const [s, n] = hits(x.g, set, plain), [, fresh] = hits(x.g, now, plain), part = n / x.g.length; return { x, s, n, part, fresh, sure: (part >= .99 && s >= 8.5) || (part >= .7 && n >= 2.6 && s >= 11.5) }; })
    .filter(r => easy ? r.part >= .5 && r.s > 5 : r.fresh && (r.sure || (r.part >= .99 && r.n > 2 && r.s >= 6.2) || (r.part >= .99 && r.n > 4 && r.s >= 5.6) || (r.part >= .5 && r.s >= 10.5) || (r.part >= FAM[0] && r.n >= 2.2 && r.s >= FAM[1]))).sort((a, b) => b.s * b.part - a.s * a.part).slice(0, 2)
    .map(r => ({ kind: 'story', title: r.x.t, ref: r.x.r, ...parse(r.x.r), s: r.s * r.part + 2, maybe: !r.sure }));
}
function saying(w) {
  const set = new Set(w.slice(-34).map(stem));
  return quotes.map(x => ({ x, n: x.g.filter(a => a.some(y => set.has(y))).length })).filter(r => r.n === r.x.g.length && r.n >= 4).map(r => ({ kind: 'quote', by: r.x.by, text: r.x.text, from: r.x.from, id: 'q:' + r.x.by }));
}
function dress(r) {
  if (r.kind === 'quote') return r;
  r.ref ||= r.whole ? name(r.b, r.c) : name(r.b, r.c, r.v, r.v2); r.id = r.ref; r.text = B.books[r.b][r.c][r.v]; return r;
}
/** Of a longer passage, the verse that fits the words best: that is the one to read on the small screen. */
function key(r, w) {
  if (r.kind === 'quote' || r.whole) return r; const c2 = r.c2 ?? r.c, got = new Set(w.slice(-60).map(ear)); let best = -1;
  for (let c = r.c; c <= c2; c++) { const l = B.books[r.b][c]; for (let v = c > r.c ? 0 : r.v; v < (c < c2 ? l.length : r.v2 + 1); v++) { let s = 0; for (const x of new Set(words(l[v]).map(stem))) if (got.has(x) && !STOP.has(x)) s += idf(x); if (s > best + .01) { best = s; r.kc = c; r.kv = v; } } }
  r.text = B.books[r.b][r.kc][r.kv]; return r;
}
const uniq = l => l.filter((x, i) => l.findIndex(y => y.id === x.id) === i);
let lastNamed = '';
onmessage = async ({ data }) => {
  try { await ready; } catch { return; }
  if (data.hear) {
    const w = words(data.hear), n = named(w.slice(-16)).slice(-1);
    // While a reference is still being spoken ("John three ... sixteen") each longer form replaces the shorter one.
    const list = uniq([...n, ...saying(w), ...[...quoted(w), ...famous(w), ...told(w)].sort((a, b) => !!a.maybe - !!b.maybe || b.s - a.s)].map(dress)).slice(0, 1).map(x => key(x, w));
    if (n[0]) { const k = list[0].id; list[0].again = k === lastNamed; lastNamed = k; } else lastNamed = '';
    postMessage({ heard: list, n: data.n });
  } else if (data.search !== undefined) {
    const w = words(data.search); postMessage({ found: uniq([...named(w), ...[...told(w, true), ...famous(w, true), ...quoted(w, true)].sort((a, b) => b.s / (b.kind === 'verse' ? 2 : 1) - a.s / (a.kind === 'verse' ? 2 : 1))].map(dress)).slice(0, 5).map(x => key(x, w)), q: data.search });
  } else if (data.open) {
    const r = data.open, list = [], end = r.c2 ?? r.c;
    for (let c = r.c; c <= end; c++) B.books[r.b][c].forEach((t, v) => { const inside = (c > r.c || v >= r.v) && (c < end || v <= r.v2); if (inside || data.chapter) list.push({ c: c + 1, v: v + 1, t, on: inside }); });
    postMessage({ passage: list, of: r, tag: data.tag });
  }
};
