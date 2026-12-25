// What the reader has done, kept on this phone. Days are saved by date, so new plans never disturb old ticks.
const DAYS = 'ttwb.days', PREFS = 'ttwb.prefs', MARKS = 'ttwb.marks';
const memory = {};
const read = (key, empty) => { try { return JSON.parse(localStorage.getItem(key)) ?? empty; } catch { return memory[key] ?? empty; } };
const write = (key, value) => { memory[key] = value; try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };

const days = () => new Set(read(DAYS, []));
export const isDone = date => days().has(date);
export const doneSet = days;
export function toggle(date) {
  const s = days();
  s.has(date) ? s.delete(date) : s.add(date);
  write(DAYS, [...s].sort());
  try { navigator.storage?.persist?.(); } catch {}
}
export const doneIn = plan => { const s = days(); return plan.days.filter(d => s.has(d.date)).length; };
export const getPref = (name, fallback) => read(PREFS, {})[name] ?? fallback;
export const setPref = (name, value) => write(PREFS, { ...read(PREFS, {}), [name]: value });

/** Highlights and notes, by verse: { "42.2.10": { c: "yellow", n: "my note", r: "Luke 2:8-10" } } */
export const marks = () => read(MARKS, {});
export function setMark(key, change) {
  const all = marks(), m = { ...all[key], ...change };
  for (const k in m) if (!m[k]) delete m[k];
  if (m.c || m.n) all[key] = m; else delete all[key];
  write(MARKS, all);
  try { navigator.storage?.persist?.(); } catch {}
}
