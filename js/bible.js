// The King James Version inside the app: finding a passage, showing it, and saving it for use without internet.
import { esc } from './text.js';

const NAMES = 'Genesis,Exodus,Leviticus,Numbers,Deuteronomy,Joshua,Judges,Ruth,1 Samuel,2 Samuel,1 Kings,2 Kings,1 Chronicles,2 Chronicles,Ezra,Nehemiah,Esther,Job,Psalm,Proverbs,Ecclesiastes,Song of Solomon,Isaiah,Jeremiah,Lamentations,Ezekiel,Daniel,Hosea,Joel,Amos,Obadiah,Jonah,Micah,Nahum,Habakkuk,Zephaniah,Haggai,Zechariah,Malachi,Matthew,Mark,Luke,John,Acts,Romans,1 Corinthians,2 Corinthians,Galatians,Ephesians,Philippians,Colossians,1 Thessalonians,2 Thessalonians,1 Timothy,2 Timothy,Titus,Philemon,Hebrews,James,1 Peter,2 Peter,1 John,2 John,3 John,Jude,Revelation'.split(',');
// Bible Gateway's short names for the books, used in the addresses of its audio pages.
const CODES = 'Gen,Exod,Lev,Num,Deut,Josh,Judg,Ruth,1Sam,2Sam,1Kgs,2Kgs,1Chr,2Chr,Ezra,Neh,Esth,Job,Ps,Prov,Eccl,Song,Isa,Jer,Lam,Ezek,Dan,Hos,Joel,Amos,Obad,Jonah,Mic,Nah,Hab,Zeph,Hag,Zech,Mal,Matt,Mark,Luke,John,Acts,Rom,1Cor,2Cor,Gal,Eph,Phil,Col,1Thess,2Thess,1Tim,2Tim,Titus,Phlm,Heb,Jas,1Pet,2Pet,1John,2John,3John,Jude,Rev'.split(',');
const STORE = 'ttwb-bible-kjv2'; // the same name is in sw.js
export const TOTAL = NAMES.length;
const file = i => `bible/kjv/${String(i + 1).padStart(2, '0')}.json`;
const books = new Map();
let saved = 0;

/** "Luke 23:44-24:12" -> book number, first chapter and verse, last chapter and verse (0 = to the end). */
export function find(ref) {
  const m = ref.match(/^((?:\d )?[A-Za-z ]+?)(?: (\d+)(?::(\d+))?(?:-(\d+)(?::(\d+))?)?)?$/);
  const book = m ? NAMES.indexOf(m[1] === 'Psalms' ? 'Psalm' : m[1]) : -1;
  if (book < 0) throw new Error('Unknown reading: ' + ref);
  const [c1, v1, a, b] = [2, 3, 4, 5].map(i => +m[i] || 0);
  if (!c1) return { book, c1: 1, v1: 1, c2: 0, v2: 0 };              // Philemon
  if (!v1) return { book, c1, v1: 1, c2: a || c1, v2: b };           // Isaiah 65-66
  if (b) return { book, c1, v1, c2: a, v2: b };                      // Luke 23:44-24:12
  return { book, c1, v1, c2: c1, v2: a || v1 };                      // Luke 2:8-20
}

/** The chapters a reading touches, each with the page where Bible Gateway plays it, whole chapters: read by Max McLean, and dramatized. */
export function audio(ref) {
  const { book, c1, c2 } = find(ref), list = [];
  for (let c = c1; c <= (c2 || c1); c++) list.push({ name: `${NAMES[book]} ${c}`, href: `https://www.biblegateway.com/audio/mclean/kjv/${CODES[book]}.${c}`, drama: `https://www.biblegateway.com/audio/dramatized/kjv/${CODES[book]}.${c}` });
  return list;
}

export const bookName = n => NAMES[n - 1];
export const verseText = key => { const [b, c, v] = key.split('.'); return books.get(b - 1).chapters[c - 1][v - 1]; };
/** The reading for one whole chapter, or nothing if there is no such chapter. The book must be loaded. */
export const chapterRef = (b, c) => books.get(b - 1)?.chapters[c - 1] && `${NAMES[b - 1]} ${c}`;
export const loaded = list => list.every(i => books.has(i));
export const loadBooks = list => Promise.all([...new Set(list)].filter(i => !books.has(i)).map(async i => {
  const r = await fetch(file(i));
  if (!r.ok) throw new Error(file(i));
  books.set(i, await r.json());
}));

/** Every verse of a passage, as [chapter, verse, text]. */
export function verses(ref) {
  const { book, c1, v1, c2, v2 } = find(ref), { chapters } = books.get(book), list = [];
  const lastC = c2 || chapters.length;
  for (let c = c1; c <= lastC; c++) {
    const ch = chapters[c - 1], end = c === lastC && v2 ? v2 : ch.length;
    for (let v = c === c1 ? v1 : 1; v <= end; v++) list.push([c, v, ch[v - 1]]);
  }
  return list;
}

/** The chapters that a reading covers only in part. */
export function partChapters(ref) {
  const { book } = find(ref), count = {};
  for (const [c] of verses(ref)) count[c] = (count[c] || 0) + 1;
  return Object.keys(count).map(Number).filter(c => count[c] < books.get(book).chapters[c - 1].length);
}

export function passage(ref) {
  const { book } = find(ref), { titles = {}, letters = [], chapters } = books.get(book), list = verses(ref);
  const many = list[0][0] !== list.at(-1)[0];
  let html = '', at = 0;
  for (const [c, v, text] of list) {
    if (c !== at) {
      at = c;
      if (many) html += `<h2>${esc(NAMES[book])} ${chapters.length > 1 ? c : ''}</h2>`;
      if (titles[c] && v === 1) html += `<p class="title">${words(titles[c])}</p>`;
    }
    if (book === 18 && c === 119 && v % 8 === 1) html += `<h3>${esc(letters[(v - 1) / 8])}</h3>`;
    html += `<p data-v="${book + 1}.${c}.${v}"><button class="vn" aria-label="Verse ${v}">${v}</button><span>${words(text)}</span></p>`;
  }
  return html;
}
const words = s => esc(s).replace(/_(.+?)_/g, '<i>$1</i>');

export const kept = () => saved;
/** Save every book that is not on the phone yet, one after another. */
export async function keep(changed) {
  try {
    const store = await caches.open(STORE);
    for (let i = 0; i < TOTAL; i++) {
      if (!await store.match(file(i))) {
        const r = await fetch(file(i));
        if (!r.ok) return;
        await store.put(file(i), r);
      }
      saved = i + 1;
      changed();
    }
  } catch { /* no internet, or no room: the next visit goes on from here */ }
}
