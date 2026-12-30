// The mind of the Preacher's Aid: it compares the meaning of the last words spoken with the meaning of every verse, on the phone itself.
// Model: all-MiniLM-L6-v2 (Apache 2.0). Each verse of the Berean Standard Bible was turned into 128 numbers beforehand.
importScripts('ear/ort.wasm.min.js');
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = new URL('ear/', location.href).href;
let run, voc, V, mu, M, N, next = null, busy = false; const D = 128, H = 384;
const load = (async () => {
  const get = f => fetch('mind/' + f).then(r => { if (!r.ok) throw new Error(f); return r; });
  const [m, v, b, p] = await Promise.all([get('model.onnx').then(r => r.arrayBuffer()), get('vocab.txt').then(r => r.text()), get('verses.bin').then(r => r.arrayBuffer()), get('proj.bin').then(r => r.arrayBuffer())]);
  voc = new Map(v.split('\n').map((w, i) => [w, i])); V = new Int8Array(b); N = V.length / D; const f = new Float32Array(p); mu = f.subarray(0, H); M = f.subarray(H);
  run = await ort.InferenceSession.create(new Uint8Array(m), { executionProviders: ['wasm'] }); postMessage({ ready: true });
})();
load.catch(e => postMessage({ broken: String(e) }));
function ids(words) {
  const o = [101];
  for (const w of words) { let i = 0; const r = []; while (i < w.length) { let j = w.length, k; while (j > i && (k = voc.get((i ? '##' : '') + w.slice(i, j))) === undefined) j--; if (j === i) { r.length = 0; r.push(100); break; } r.push(k); i = j; } o.push(...r); }
  return [...o.slice(0, 63), 102];
}
async function think(q) {
  const w = q.text.toLowerCase().replace(/[’']/g, ' ').match(/[a-z0-9]+/g) || [], list = q.sizes.map(n => ids(w.slice(-n))), L = Math.max(...list.map(x => x.length)), B = list.length;
  const a = new BigInt64Array(B * L), m = new BigInt64Array(B * L); list.forEach((x, r) => x.forEach((t, i) => { a[r * L + i] = BigInt(t); m[r * L + i] = 1n; }));
  const T = d => new ort.Tensor('int64', d, [B, L]), h = Object.values(await run.run({ input_ids: T(a), attention_mask: T(m), token_type_ids: T(new BigInt64Array(B * L)) }))[0].data;
  return list.map((x, r) => {
    const e = new Float32Array(H); let n = 0; for (let i = 0; i < x.length; i++) for (let k = 0; k < H; k++) e[k] += h[(r * L + i) * H + k]; for (let k = 0; k < H; k++) n += e[k] * e[k]; n = Math.sqrt(n);
    const p = new Float32Array(D); for (let k = 0; k < H; k++) { const y = e[k] / n - mu[k]; for (let d = 0; d < D; d++) p[d] += y * M[k * D + d]; }
    n = 0; for (const y of p) n += y * y; n = Math.sqrt(n) * 127; for (let d = 0; d < D; d++) p[d] /= n;
    const s = new Float32Array(N); let a1 = 0, a2 = 0; for (let i = 0, o = 0; i < N; i++) { let y = 0; for (let d = 0; d < D; d++) y += p[d] * V[o++]; s[i] = y; a1 += y; a2 += y * y; }
    const mean = a1 / N, sd = Math.sqrt(a2 / N - mean * mean); for (let i = 0; i < N; i++) s[i] = (s[i] - mean) / sd; return s;
  });
}
async function pump() { if (busy) return; busy = true; try { await load; while (next) { const q = next; next = null; const z = await think(q); postMessage({ z, tag: q.tag, text: q.text }, z.map(x => x.buffer)); } } catch (e) { postMessage({ broken: String(e) }); } busy = false; }
onmessage = ({ data }) => { next = data; pump(); };
