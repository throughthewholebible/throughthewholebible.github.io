// One microphone, two uses. The sound goes to the ear (listening) and to the recorder (MP3) at the same time.
const DB = 'preachers-aid';
const db = new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { r.result.createObjectStore('recs', { keyPath: 'id' }); r.result.createObjectStore('parts', { keyPath: ['id', 'n'] }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (store, mode, f) => { const t = (await db).transaction(store, mode), r = f(t.objectStore(store)); return new Promise((ok, no) => { t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
const range = id => IDBKeyRange.bound([id, 0], [id, Infinity]);
export const recs = {
  list: async () => (await run('recs', 'readonly', s => s.getAll())).sort((a, b) => b.id - a.id),
  blob: async id => new Blob((await run('parts', 'readonly', s => s.getAll(range(id)))).map(p => p.d), { type: 'audio/mpeg' }),
  remove: async id => { await run('parts', 'readwrite', s => s.delete(range(id))); await run('recs', 'readwrite', s => s.delete(id)); },
};
let ctx, stream, node, users = new Set(), onSound = {}, level = () => {};
export const setLevel = f => level = f;
export const soundRate = () => ctx.sampleRate;
let opening; // Listen and Record may be tapped at the same moment: only one of them opens the microphone
export async function open(use, f, lost) {
  while (opening) await opening.catch(() => {});
  if (!ctx) { opening = start(lost); try { await opening; } finally { opening = null; } }
  onSound[use] = f; users.add(use);
}
async function start(lost) {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
    const c = new AudioContext(); await c.resume();
    const code = `registerProcessor('tap',class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(4096);this.n=0}process(i){const c=i[0][0];if(c){this.b.set(c,this.n);this.n+=c.length;if(this.n>=4096){this.port.postMessage(this.b);this.b=new Float32Array(4096);this.n=0}}return true}})`;
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })); await c.audioWorklet.addModule(url); URL.revokeObjectURL(url);
    node = new AudioWorkletNode(c, 'tap', { numberOfOutputs: 0 }); c.createMediaStreamSource(stream).connect(node);
    node.port.onmessage = ({ data }) => { let p = 0; for (let i = 0; i < data.length; i += 8) p = Math.max(p, Math.abs(data[i])); level(p); for (const u of users) onSound[u](data); };
    const track = stream.getAudioTracks()[0]; track.onended = () => lost?.('ended'); track.onmute = () => lost?.('mute'); track.onunmute = () => lost?.('unmute'); ctx = c;
}
export async function close(use) { users.delete(use); if (!users.size && ctx) { const c = ctx; stream.getTracks().forEach(t => { t.onended = t.onmute = null; t.stop(); }); ctx = null; await c.close(); } }

/** Starts an MP3 recording. It is saved on the phone every few seconds, so a flat battery does not lose the sermon. */
export async function record(title, lost, failed) {
  const id = Date.now(), w = new Worker('rec.js'); let n = 0, chain = Promise.resolve(), done, flushed, held = false, ready = false, sound = 0;
  const meta = { id, title, secs: 0, size: 0 }, end = new Promise(r => done = r);
  await open('rec', d => { if (!held && ready) { sound += d.length; w.postMessage(d); } }, lost);
  const rate = soundRate(); w.postMessage({ rate }); ready = true; await run('recs', 'readwrite', s => s.put(meta));
  w.onmessage = ({ data }) => {
    if (data.d?.size) { meta.secs = data.secs; meta.size += data.d.size; const part = { id, n: n++, d: data.d }; chain = chain.then(() => run('parts', 'readwrite', s => s.put(part))).then(() => run('recs', 'readwrite', s => s.put(meta))).catch(failed); }
    if (data.flush) chain.then(() => flushed?.()); if (data.end) chain.then(done);
  };
  w.onerror = failed; navigator.storage?.persist?.();
  const finish = async () => { await close('rec'); w.postMessage('end'); await end; w.terminate(); };
  return {
    id, get secs() { return sound / rate; }, get held() { return held; },
    pause: () => { held = true; }, go: () => { held = false; },
    async hear() { const p = new Promise(r => flushed = r); w.postMessage('flush'); await p; return recs.blob(id); },
    async save() { await finish(); return meta; }, async drop() { await finish(); await recs.remove(id); },
  };
}
