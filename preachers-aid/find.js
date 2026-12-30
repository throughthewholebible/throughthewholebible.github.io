// The finder: hears words, answers with scriptures. It runs beside the page so that the screen never waits for it.
import { stem, STOP, words } from './words.js';
let B, V = [], post = new Map(), idf, N, stories, quotes, sw = new Map();
const one = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const ten = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const ready = (async () => {
  const [k, s, q] = await Promise.all(['kjv.json', 'stories.json', 'quotes.json'].map(f => fetch(f).then(r => r.json())));
  B = k;
  k.books.forEach((b, i) => b.forEach((c, j) => c.forEach((t, v) => {
    const id = V.length, st = words(t).map(stem); V.push({ b: i, c: j, v, st });
    for (const w of new Set(st)) if (!STOP.has(w)) post.has(w) ? post.get(w).push(id) : post.set(w, [id]);
  })));
  N = V.length; idf = w => Math.log(N / (1 + (post.get(w)?.length ?? N / 40)));
  const prep = x => x.k.split(' ').map(g => g.split('/').map(stem));
  stories = s.map(x => ({ ...x, g: prep(x) })); quotes = q.map(x => ({ ...x, g: prep(x) }));
  for (const x of stories) for (const g of x.g) for (const w of new Set(g)) sw.set(w, (sw.get(w) || 0) + 1);
  postMessage({ ready: true });
})();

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
function follow(a, b) {
  let best = 0, hits = 0, prev = new Float32Array(b.length + 1), ph = new Uint8Array(b.length + 1), all = new Set();
  for (const x of a) {
    const cur = new Float32Array(b.length + 1), ch = new Uint8Array(b.length + 1), val = STOP.has(x) ? .5 : Math.min(7, idf(x));
    for (let j = 1; j <= b.length; j++) {
      const eq = x === b[j - 1], m = eq ? prev[j - 1] + val : -1, u = prev[j] - .8, l = cur[j - 1] - .5;
      if (m >= u && m >= l && m > 0) { all.add(j); cur[j] = m; ch[j] = ph[j - 1] + (STOP.has(x) ? 0 : 1); } else if (u > l && u > 0) { cur[j] = u; ch[j] = ph[j]; } else if (l > 0) { cur[j] = l; ch[j] = ch[j - 1]; }
      if (cur[j] > best) { best = cur[j]; hits = ch[j]; }
    }
    prev = cur; ph = ch;
  }
  return [best, hits, all.size / b.length];
}
function quoted(w, easy) {
  const st = w.slice(-26).map(stem), key = [...new Set(st)].filter(x => !STOP.has(x) && post.has(x)), sc = new Map();
  for (const x of key) { const p = post.get(x), g = idf(x); if (p.length < 4000) for (const id of p) sc.set(id, (sc.get(id) || 0) + g); }
  return [...sc].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([id]) => { const [s, h, part] = follow(st, V[id].st); return { id, s, h, part }; })
    .filter(x => easy ? x.s > 5 : (x.h >= 3 && x.s >= 15) || (x.part >= .8 && x.h >= 2 && x.s >= 11)).sort((a, b) => b.s - a.s).slice(0, 3)
    .map(({ id, s }) => ({ kind: 'verse', b: V[id].b, c: V[id].c, v: V[id].v, v2: V[id].v, s }));
}
const weight = w => Math.log(1 + stories.length / (sw.get(w) || 1));
function hits(g, set) { let s = 0, n = 0, top = 0; for (const alt of g) { const h = alt.find(x => set.has(x)); if (h) { const v = weight(h); s += v; n++; top = Math.max(top, v); } } return [s, n, top]; }
const parse = r => { const m = r.match(/^(.+) (\d+):(\d+)(?:-(?:(\d+):)?(\d+))?$/); return { b: B.names.indexOf(m[1]), c: m[2] - 1, v: m[3] - 1, c2: (m[4] || m[2]) - 1, v2: (m[5] || m[3]) - 1 }; };
function told(w, easy) {
  const now = new Set(w.slice(-14).map(stem)), set = new Set(w.map(stem));
  return stories.map(x => { const [s, n, top] = hits(x.g, set), [, fresh] = hits(x.g, now); return { x, s, n, top, fresh }; })
    .filter(r => easy ? r.s > 3 && r.top > 2.4 : r.fresh && r.top > 3.4 && r.n >= 3 && r.s >= 11).sort((a, b) => b.s - a.s)
    .filter((r, i, a) => r.s > a[0].s * .62).slice(0, 3).map(r => ({ kind: 'story', title: r.x.t, ref: r.x.r, ...parse(r.x.r), s: r.s }));
}
function saying(w) {
  const set = new Set(w.slice(-34).map(stem));
  return quotes.map(x => ({ x, n: x.g.filter(a => a.some(y => set.has(y))).length })).filter(r => r.n === r.x.g.length && r.n >= 4).map(r => ({ kind: 'quote', by: r.x.by, text: r.x.text, from: r.x.from, id: 'q:' + r.x.by }));
}
function dress(r) {
  if (r.kind === 'quote') return r;
  r.ref ||= r.whole ? name(r.b, r.c) : name(r.b, r.c, r.v, r.v2); r.id = r.ref; r.text = B.books[r.b][r.c][r.v]; return r;
}
const uniq = l => l.filter((x, i) => l.findIndex(y => y.id === x.id) === i);
let lastNamed = '';
onmessage = async ({ data }) => {
  await ready;
  if (data.hear) {
    const w = words(data.hear), n = named(w.slice(-16)).slice(-1);
    // While a reference is still being spoken ("John three ... sixteen") each longer form replaces the shorter one.
    const list = uniq([...n, ...saying(w), ...[...quoted(w), ...told(w.slice(-60))].sort((a, b) => b.s - a.s)].map(dress));
    if (n[0]) { const k = list[0].id; list[0].again = k === lastNamed; lastNamed = k; } else lastNamed = '';
    postMessage({ heard: list });
  } else if (data.search !== undefined) {
    const w = words(data.search); postMessage({ found: uniq([...named(w), ...[...told(w, true), ...quoted(w, true)].sort((a, b) => b.s / (b.kind === 'verse' ? 2 : 1) - a.s / (a.kind === 'verse' ? 2 : 1))].map(dress)).slice(0, 6), q: data.search });
  } else if (data.open) {
    const r = data.open, list = [], end = r.c2 ?? r.c;
    for (let c = r.c; c <= end; c++) B.books[r.b][c].forEach((t, v) => { const inside = (c > r.c || v >= r.v) && (c < end || v <= r.v2); if (inside || data.chapter) list.push({ c: c + 1, v: v + 1, t, on: inside }); });
    postMessage({ passage: list, of: r, chapter: !!data.chapter });
  }
};
