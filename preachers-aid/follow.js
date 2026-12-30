// The moving sermon: finds the place in the sermon that matches the last words spoken, forward or back.
import { stem, STOP, words } from './words.js';
export class Follow {
  /** spans: [{ el, text }] in the order of the sermon */
  constructor(spans) {
    this.t = []; const count = new Map();
    spans.forEach((s, i) => words(s.text).forEach(w => { const x = stem(w); this.t.push([x, i]); count.set(x, (count.get(x) || 0) + 1); }));
    this.val = x => STOP.has(x) ? .35 : 1 + 1 / (count.get(x) || 1); this.at = 0;
  }
  /** said: the last words heard. Returns the number of the sentence, or -1 if he is not in his notes now. */
  hear(said) {
    const a = said.slice(-12).map(stem), n = this.t.length; if (!n) return -1;
    let prev = new Float32Array(n + 1), pc = new Uint8Array(n + 1);
    for (const x of a) {
      const cur = new Float32Array(n + 1), cc = new Uint8Array(n + 1), v = this.val(x);
      for (let j = 1; j <= n; j++) {
        const eq = this.t[j - 1][0] === x, m = eq ? prev[j - 1] + v : -1, u = prev[j] - .45, l = cur[j - 1] - .45;
        if (m >= u && m >= l && m > 0) { cur[j] = m; cc[j] = pc[j - 1] + !STOP.has(x); } else if (u >= l && u > 0) { cur[j] = u; cc[j] = pc[j]; } else if (l > 0) { cur[j] = l; cc[j] = cc[j - 1]; }
      }
      prev = cur; pc = cc;
    }
    let best = 0, at = -1;
    for (let j = 1; j <= n; j++) {
      const d = j - this.at, near = d >= -12 && d <= 60, need = near ? 3 : 4.6; // a far jump needs more proof than the next line
      if (pc[j] < (near ? 2 : 3) || prev[j] < need) continue;
      const s = prev[j] + (near ? 2.2 - Math.abs(d) * .015 : 0); if (s > best) { best = s; at = j; }
    }
    if (at < 0) return -1; this.at = at; return this.t[at - 1][1];
  }
  jump(span) { const j = this.t.findIndex(x => x[1] === span); if (j >= 0) this.at = j; }
}
