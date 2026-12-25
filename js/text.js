// Dates, references and Bible Gateway addresses.
export const MONTHS = 'January February March April May June July August September October November December'.split(' ');
export const WEEK = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** The date on the reader's own phone, as 2027-01-31. */
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const longDate = s => `${+s.slice(8)} ${MONTHS[+s.slice(5, 7) - 1]}`;
/** A proper dash between numbers. The hidden character after it keeps "15:1–28" on one line. */
export const dash = s => s.replace(/(\d)-(?=\d)/g, '$1–\u2060');
export const shortRefs = d => dash([...d.psalm, ...d.proverbs].join(' · '));
/** One reference, or several joined with "; ". */
export const gateway = (refs, version) =>
  'https://www.biblegateway.com/passage/?search=' + encodeURIComponent(refs).replace(/%20/g, '+') + '&version=' + version;
