// The ear of the Preacher's Aid. It turns speech into words on the phone itself; no sound leaves the phone.
// Model: streaming zipformer (k2-fsa / sherpa-onnx, English, 20M). Engine: ONNX Runtime Web.
importScripts('ort.wasm.min.js');
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL('./', location.href).href;
const RATE = 16000, HOP = 160, WIN = 400, FFT = 512, MEL = 80;
let M, enc, dec, joi, states, decOut, hyp, said, frames, pcm, pcmAt, frameNo, busy = false, queue = [], rate = RATE, down;

// ---- Sound to mel frames, the way Kaldi does it (Povey window, no dither, frames centred on the hop) ----
const win = Float32Array.from({ length: WIN }, (_, i) => Math.pow(.5 - .5 * Math.cos(2 * Math.PI * i / (WIN - 1)), .85));
const mel = f => 1127 * Math.log(1 + f / 700);
const banks = (() => {
  const lo = mel(20), hi = mel(RATE / 2 - 400), d = (hi - lo) / (MEL + 1), out = [];
  for (let b = 0; b < MEL; b++) {
    const l = lo + b * d, c = l + d, r = c + d, w = []; let from = -1;
    for (let i = 0; i < FFT / 2; i++) { const m = mel(i * RATE / FFT); if (m > l && m < r) { if (from < 0) from = i; w.push(m <= c ? (m - l) / (c - l) : (r - m) / (r - c)); } }
    out.push([from, Float32Array.from(w)]);
  }
  return out;
})();
const rev = Uint16Array.from({ length: FFT }, (_, i) => { let r = 0; for (let b = 0; b < 9; b++) r |= ((i >> b) & 1) << (8 - b); return r; });
const cos = Float64Array.from({ length: FFT / 2 }, (_, i) => Math.cos(2 * Math.PI * i / FFT)), sin = Float64Array.from({ length: FFT / 2 }, (_, i) => -Math.sin(2 * Math.PI * i / FFT));
const re = new Float64Array(FFT), im = new Float64Array(FFT), buf = new Float64Array(WIN);
function melFrame(at) { // at = first sample of the window inside pcm
  let mean = 0; for (let i = 0; i < WIN; i++) mean += buf[i] = at(i); mean /= WIN;
  for (let i = 0; i < WIN; i++) buf[i] -= mean;
  for (let i = WIN - 1; i > 0; i--) buf[i] -= .97 * buf[i - 1]; buf[0] -= .97 * buf[0];
  re.fill(0); im.fill(0); for (let i = 0; i < WIN; i++) re[rev[i]] = buf[i] * win[i];
  for (let s = 2; s <= FFT; s <<= 1) { const h = s >> 1, k = FFT / s; for (let i = 0; i < FFT; i += s) for (let j = 0; j < h; j++) { const a = i + j, b = a + h, c = cos[j * k], d = sin[j * k], x = re[b] * c - im[b] * d, y = re[b] * d + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
  const out = new Float32Array(MEL);
  for (let b = 0; b < MEL; b++) { const [f, w] = banks[b]; let e = 0; for (let i = 0; i < w.length; i++) { const k = f + i; e += w[i] * (re[k] * re[k] + im[k] * im[k]); } out[b] = Math.log(Math.max(e, 1.1920929e-7)); }
  return out;
}
function addSound(x) {
  const n = new Float32Array(pcm.length + x.length); n.set(pcm); n.set(x, pcm.length); pcm = n;
  for (;;) {
    const start = frameNo * HOP + HOP / 2 - WIN / 2; // may be before the first sample: mirror it
    if (start + WIN > pcmAt + pcm.length) break;
    frames.push(melFrame(i => { let p = start + i; if (p < 0) p = -p - 1; return pcm[p - pcmAt] || 0; }));
    frameNo++;
  }
  const keep = frameNo * HOP + HOP / 2 - WIN / 2 - pcmAt;
  if (keep > 0) { pcm = pcm.slice(keep); pcmAt += keep; }
}

// ---- Phone microphones give 44100 or 48000 samples a second: bring them to 16000 ----
class Down {
  constructor(from) { this.k = from / RATE; this.pos = 0; this.half = Math.ceil(8 * this.k); this.rest = new Float32Array(this.half * 2); }
  run(x) {
    const a = new Float32Array(this.rest.length + x.length); a.set(this.rest); a.set(x, this.rest.length);
    const out = [], c = Math.min(1, 1 / this.k) * .95;
    while (this.pos + this.half * 2 < a.length) {
      const mid = this.pos + this.half, i0 = Math.ceil(mid - this.half), i1 = Math.floor(mid + this.half); let s = 0;
      for (let i = i0; i <= i1; i++) { const t = i - mid, p = Math.PI * t * c; s += a[i] * (t ? Math.sin(p) / p : 1) * c * (.5 + .5 * Math.cos(Math.PI * t / this.half)); }
      out.push(s); this.pos += this.k;
    }
    const cut = Math.floor(this.pos); this.rest = a.slice(cut); this.pos -= cut; return Float32Array.from(out);
  }
}

const F = (d, s) => new ort.Tensor('float32', d, s);
async function runDec() { decOut = (await dec.run({ [dec.inputNames[0]]: new ort.Tensor('int64', BigInt64Array.from(hyp.slice(-2).map(BigInt)), [1, 2]) }))[dec.outputNames[0]]; }
async function reset() {
  pcm = new Float32Array(0); pcmAt = 0; frameNo = 0; frames = []; hyp = [0, 0]; said = ''; states = {};
  for (const [n, s, t] of M.states) { const len = s.reduce((a, b) => a * b, 1); states[n] = new ort.Tensor(t, t === 'int64' ? new BigInt64Array(len) : new Float32Array(len), s); }
  await runDec(); addSound(new Float32Array(RATE)); // a second of silence first, or the first words are missed
}
async function step() {
  const x = new Float32Array(M.T * MEL); for (let i = 0; i < M.T; i++) x.set(frames[i], i * MEL); frames.splice(0, M.step);
  const r = await enc.run({ x: F(x, [1, M.T, MEL]), ...states }), e = r[enc.outputNames[0]], [, n, d] = e.dims;
  for (const [k] of M.states) states[k] = r['new_' + k];
  for (let i = 0; i < n; i++) {
    const o = (await joi.run({ [joi.inputNames[0]]: F(e.data.slice(i * d, i * d + d), [1, d]), [joi.inputNames[1]]: decOut }))[joi.outputNames[0]].data;
    let b = 0; for (let j = 1; j < o.length; j++) if (o[j] > o[b]) b = j;
    if (b !== 0 && b !== 2) { hyp.push(b); if (hyp.length > 40) hyp.splice(0, 20); said += M.tokens[b].replace(/▁/g, ' '); await runDec(); }
  }
}
async function pump() {
  if (busy) return; busy = true;
  try {
    while (queue.length) {
      const q = queue.shift();
      if (q === 'reset') { await reset(); continue; }
      addSound(down ? down.run(q) : q);
      let moved = false; while (frames.length >= M.T) { const b = said.length; await step(); moved ||= said.length > b; }
      if (moved) { postMessage({ said: said.toLowerCase() }); if (said.length > 3000) { const cut = said.indexOf(' ', 2000); said = said.slice(cut); postMessage({ cut }); } }
      postMessage({ wait: queue.reduce((a, b) => a + (b.length || 0), 0) / rate });
    }
  } catch (err) { postMessage({ error: String(err) }); }
  busy = false;
}
onmessage = async ({ data }) => {
  if (data.start) {
    try {
      const get = f => fetch(f).then(r => { if (!r.ok) throw new Error(f); return r; }), opt = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
      if (!M) {
        M = await (await get('model.json')).json();
        [enc, dec, joi] = await Promise.all(['encoder', 'decoder', 'joiner'].map(async f => ort.InferenceSession.create(new Uint8Array(await (await get(f + '.onnx')).arrayBuffer()), opt)));
      }
      rate = data.rate; down = rate === RATE ? null : new Down(rate); queue = ['reset']; await pump(); postMessage({ ready: true });
    } catch (err) { M = null; postMessage({ error: String(err) }); }
  } else if (data.sound) { queue.push(data.sound); pump(); }
};
