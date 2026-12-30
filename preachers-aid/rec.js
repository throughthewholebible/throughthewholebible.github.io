importScripts('ear/lame.min.js');
let enc, rate, out = [], n = 0, since = 0;
const send = (end, flush) => { postMessage({ d: new Blob(out), secs: n / rate, end, flush }); out = []; since = 0; };
onmessage = ({ data }) => {
  if (data.rate) { rate = data.rate; enc = new lamejs.Mp3Encoder(1, rate, 64); return; }
  if (data === 'end') { const b = enc.flush(); if (b.length) out.push(new Uint8Array(b)); return send(true); }
  if (data === 'flush') return send(false, true);
  const s = new Int16Array(data.length); for (let i = 0; i < s.length; i++) s[i] = Math.max(-1, Math.min(1, data[i])) * 32767;
  const b = enc.encodeBuffer(s); if (b.length) out.push(new Uint8Array(b)); n += s.length; since += s.length; if (since > rate * 5) send(false);
};
