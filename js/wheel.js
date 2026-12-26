// The year as a wheel of rays, one for each day. A day that is read lights its ray in the colour of its season.
import { doneSet } from './store.js';

export function wheel(plan, { small = false, now = '' } = {}) {
  const n = plan.days.length, done = doneSet(), few = n < 60;
  const inner = few ? 74 : 84, width = few ? 9 : 1.7;
  const at = (i, r) => { const a = 2 * Math.PI * (i + .5) / n - Math.PI / 2; return `${(150 + r * Math.cos(a)).toFixed(1)} ${(150 + r * Math.sin(a)).toFixed(1)}`; };
  const line = (i, r1, r2, colour, o) => { const [x1, y1] = at(i, r1).split(' '), [x2, y2] = at(i, r2).split(' '); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${colour}" stroke-opacity="${o}"/>`; };
  const rays = plan.days.map((d, i) => done.has(d.date) ? line(i, inner, 136, d.colour, 1) : line(i, inner, few ? 104 : 112, '#FFF8E9', .42)).join('');
  const dot = (i, r, c) => { const [x, y] = at(i, 145).split(' '); return `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`; };
  const dots = plan.days.map((d, i) => d.date === now ? dot(i, small ? 7 : 4.5, '#FFD166') : d.special && !small ? dot(i, 2.4, '#FFF8E9') : '').join('');
  const count = plan.days.filter(d => done.has(d.date)).length;
  return `<svg class="wheel" viewBox="0 0 300 300" ${small ? 'aria-hidden="true"' : `role="img" aria-label="${count} of ${n} days read"`}>
    <g stroke-width="${width}" stroke-linecap="${few ? 'round' : 'butt'}">${rays}</g>${dots}
    <text x="150" y="${small ? 172 : 164}" text-anchor="middle" fill="#FFF8E9" font-family="STIX Two Text,Georgia,serif" font-size="${small ? 64 : 48}">${count}</text></svg>`;
}
