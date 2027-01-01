// Through The Whole Bible. The app holds no plan text: it reads plans/ and content/.
import { esc, iso, parse, dash, longDate, shortRefs, gateway, MONTHS, WEEK } from './text.js';
import { isDone, toggle, doneIn, getPref, setPref } from './store.js';
import { wheel } from './wheel.js';
import { find, loadBooks, loaded, passage, keep, kept, TOTAL, INSIDE, use, using, bookName, chapterRef, partChapters, audio } from './bible.js';
import { loadAudio, canPlay, play, cue, startPlayer, remark, playing, VOICES } from './player.js';
import { copy, share, applyType, typeControls, paint, clear, start, markBooks, markList } from './reader.js';

// Bible Gateway's short name for each version, and the name shown on its button.
const VERSIONS = { KJV: 'KJV', BSB: 'BSB', WEB: 'WEB', NKJV: 'NKJV', NASB: 'NASB', NIV: 'NIV', NLT: 'NLT', AMP: 'AMP', MSG: 'MSG', GNT: 'GNB' };
const FULL = { KJV: 'King James Version', BSB: 'Berean Standard Bible', WEB: 'World English Bible', NKJV: 'New King James Version', NASB: 'New American Standard Bible', NIV: 'New International Version', NLT: 'New Living Translation', AMP: 'Amplified Bible', MSG: 'The Message', GNT: 'Good News Bible' };
const main = document.getElementById('main');
const I = {
  out: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/></svg>',
  tick: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>',
  star: '<svg class="ico star" viewBox="0 0 24 24" role="img" aria-label="Quoted in the New Testament"><path d="M12 2l3 6.900 7.500.7-5.700 5 1.700 7.400L12 18.100 5.500 22l1.700-7.400-5.700-5L9 8.900z"/></svg>',
  to: '<svg class="ico" viewBox="0 0 24 24" role="img" aria-label="is answered in"><path d="M4 12h16M14 6l6 6-6 6"/></svg>',
  ear: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6l-5 4zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/></svg>',
  go: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  back: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  down: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  close: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  phones: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4M5 12v8h14v-8"/></svg>',
};
let plans = [], site = {}, byDate = new Map(), installEvent = null, shownDay = null, atVerse = null;

const today = () => iso(new Date());
const out = (href, text, cls = '') => `<a href="${esc(href)}" target="_blank" rel="noopener"${cls && ` class="${cls}"`}>${text}</a>`;
const colour = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#7F9FFF';
const band = (title, text = '', extra = '') => `<div class="band"><div class="in"><h1>${title}</h1>${text && `<p>${text}</p>`}${extra}</div></div>`;
const currentPlan = () => plans.find(p => p.end >= today()) || plans.at(-1);
const planFor = id => plans.find(p => p.id === id) || currentPlan();
const planWith = key => (currentPlan()[key] ? currentPlan() : plans.filter(p => p[key]).find(p => p.end >= today()) || plans.findLast(p => p[key]));

async function load() {
  const get = async f => { const r = await fetch(f); if (!r.ok) throw new Error(f); return r.json(); };
  const [index, content] = await Promise.all([get('plans/index.json'), get('content/site.json')]);
  site = content;
  plans = await Promise.all(index.map(async p => ({ ...p, ...await get('plans/' + p.file) })));
  for (const plan of plans) for (const day of plan.days) {
    const block = plan.blocks.findLast(b => b.from <= day.date);
    byDate.set(day.date, Object.assign(day, { plan, block: block.name, colour: colour(block.colour) }));
  }
}

/* ---------- Pages ---------- */

function dayPage(date, isToday) {
  const d = byDate.get(date);
  if (!d) return noDay(date);
  const v = getPref('version', 'KJV'), all = [...d.ot, ...d.nt, ...d.psalm, ...d.proverbs], done = isDone(date);
  const step = n => { const x = parse(date); x.setDate(x.getDate() + n); return iso(x); };
  const inside = !!INSIDE[v];
  const open = (r, i) => inside ? `<a href="#read-${date}-${i}"><span>${esc(dash(r))}</span>${I.go}</a>`
    : `<a href="${esc(gateway(r, v))}" target="_blank" rel="noopener" data-read="${date}-${i}"><span>${esc(dash(r))}</span>${I.out}</a>`;
  const row = (label, refs, theme) => `<li><span class="lab">${label}</span>${refs.map(r => open(r, all.indexOf(r))).join('')}${theme ? `<p class="theme">${esc(theme)}</p>` : ''}</li>`;
  const asked = plans.flatMap(p => p.questions || []).filter(q => q.days.includes(date));
  // The week of this day, Monday to Sunday, with a way to the week before and the week after.
  const monday = -((parse(date).getDay() + 6) % 7);
  const week = [0, 1, 2, 3, 4, 5, 6].map(n => { const x = step(monday + n), has = byDate.has(x), read = isDone(x); return `<a${has ? ` href="#day-${x}"` : ''} aria-label="${WEEK[parse(x).getDay()]} ${longDate(x)}${read ? ', read' : ''}"${x === date ? ' aria-current="date"' : ''} class="${x === today() ? 'now' : ''}${read ? ' did' : ''}"><small>${WEEK[parse(x).getDay()][0]}</small>${+x.slice(8)}</a>`; }).join('');
  const near = (n, label, icon) => { const x = [n, ...[1, 2, 3, 4, 5, 6].map(k => n - Math.sign(n) * k)].map(step).find(y => byDate.has(y)); return x && Math.sign(n) * (parse(x) - parse(step(n > 0 ? monday + 6 : monday))) > 0 ? `<a class="wk" href="#day-${x}" aria-label="${label}">${icon}</a>` : '<span class="wk"></span>'; };
  return `<nav class="week" aria-label="Days">${near(-7, 'The week before', I.back)}${week}${near(7, 'The week after', I.go)}</nav>
  <div class="body day" style="--c:${d.colour}">
    <div class="dayhead"><div><p class="soft">${isToday ? 'Today, ' : ''}${WEEK[parse(date).getDay()]}</p><h1>${longDate(date)}</h1></div>${versionButton()}
      </div><a class="seas" href="#seasons"><i></i><span><small>${d.reading ? 'We are reading' : 'Season'}</small>${esc(d.reading ? d.reading + (d.special ? `: ${d.special}` : '') : d.special || d.season)}</span>${I.go}</a>
    <section class="card" aria-label="Readings">
      <ul class="read">${row('Old Testament', d.ot)}${row('New Testament', d.nt)}${row('Psalm', d.psalm)}${row('Proverbs', d.proverbs, d.theme)}</ul>
      ${inside ? `<a class="btn main" href="#read-${date}-all">Read them all in ${v}</a>` : `<a class="btn main" href="${esc(gateway(all.join('; '), v))}" target="_blank" rel="noopener" data-read="${date}-all">Read them all in ${VERSIONS[v]}</a><p class="vnote">${VERSIONS[v]} opens on Bible Gateway and needs internet. KJV, BSB and WEB are inside the app and need none.</p>`}
      <div class="quick">${canPlay(all) ? `<button data-play="${esc(all.join('|'))}">${I.phones}Listen to all</button>` : `<a href="#listen-${date}">${I.phones}Listen</a>`}<button data-tick="${date}" aria-pressed="${done}">${I.tick}${done ? 'Read' : 'Mark as read'}</button><button data-day="${date}">${I.share}Share</button></div>
      ${canPlay(all) ? `<p class="key mid"><a href="#listen-${date}">${canPlay(all, 'BSB') ? 'Listen in KJV, BSB or WEB, or to Max McLean' : 'Listen to one reading, or to Max McLean'}</a></p>` : ''}
    </section>
    ${d.focus ? `<section class="think"><small>Think about it</small><p>${esc(d.focus)}</p></section>` : ''}
    <section class="sec join"><h2>Old Testament meets New</h2><p class="key">Where Old Testament prophecies are fulfilled in the New, and where the New Testament quotes or explains the Old.</p><ul class="meets">${d.links.map(meets).join('')}</ul>
      <details><summary>What the signs mean</summary><p class="key">${signs()}</p></details></section>
    ${asked.length ? `<section class="sec"><h2>You may ask</h2><div>${asked.map(question).join('')}</div></section>` : ''}
    ${studyCard()}
    ${blogCard(date)}
    ${onPhone() ? '' : `<a class="getapp" href="#install"><b>Put this app on your phone</b><span>Free. Opens without internet.</span>${I.go}</a>`}
  </div>`;
}

/* ---------- Choosing a Bible version ---------- */

const versionButton = (refs = '') => `<button class="ver" data-versions="${esc(refs)}" aria-haspopup="dialog" aria-label="Bible version: ${refs ? using() : VERSIONS[getPref('version', 'KJV')]}. Change">${refs ? using() : VERSIONS[getPref('version', 'KJV')]}${I.down}</button>`;
/** On a day: choose the version in which the readings open. While reading: change to another version inside the app, or open this passage on Bible Gateway. */
function openVersions(refs) {
  const now = refs ? using() : getPref('version', 'KJV'), box = document.getElementById('versions');
  const row = (v, tag, end) => `<${tag}><b>${VERSIONS[v]}</b><span>${FULL[v]}${INSIDE[v] ? '<small>In the app. No internet needed.</small>' : ''}</span>${v === now ? I.tick : refs && !INSIDE[v] ? I.out : ''}</${end}>`;
  box.innerHTML = `<form method="dialog"><div class="barhead"><h2>Bible version</h2><button value="" aria-label="Close">${I.close}</button></div>
    <div class="vlist">${Object.keys(VERSIONS).map(v => refs && !INSIDE[v] ? row(v, `a href="${esc(gateway(refs, v))}" target="_blank" rel="noopener"`, 'a') : row(v, `button value="${v}"${v === now ? ' aria-current="true"' : ''}`, 'button')).join('')}</div>
    <p class="vnote">The other versions open on Bible Gateway and need internet.</p></form>`;
  box.returnValue = '';
  box.onclose = () => { if (box.returnValue) { forced = ''; setPref('version', box.returnValue); redraw('.ver'); } };
  box.showModal();
}

/** A button for our own player, inside the app, which plays only the verses of the reading. */
const inApp = refs => `<button class="btn" data-play="${esc(refs.join('|'))}">${I.phones}<span>Listen to ${esc(dash(refs.join('; ')))}</span></button>`;
/** Under a text: the full chapters read by Max McLean. */
const mclean = refs => `<details class="more-voices"><summary>Full chapters, read by Max McLean</summary><p class="key">These open on Bible Gateway, where you can also turn on Continuous Play.</p>${chapters(refs)}</details>${using() === 'KJV' ? '' : `<p class="key">${canPlay(refs, using()) ? `Max McLean reads the King James Version. The Listen button plays the ${using()}.` : 'What you hear is the King James Version.'}</p>`}`;
/** Buttons that play whole chapters on Bible Gateway: read by Max McLean, or dramatized. */
const chapters = (refs, voice = 'href') => { const seen = new Map(refs.flatMap(audio).map(a => [a.name, a])); return `<div class="plays">${[...seen.values()].map(a => out(a[voice], I.ear + `<span>Listen to ${esc(a.name)}</span>`, 'btn')).join('')}</div>`; };

/** Everything there is to hear for one day. arg: the date */
function listenPage(date) {
  const d = byDate.get(date);
  if (!d) return noDay(today());
  const all = [...d.ot, ...d.nt, ...d.psalm, ...d.proverbs];
  const own = canPlay(all), row = (label, refs) => `<li><span class="lab">${label}</span>${refs.map(r => canPlay([r]) ? inApp([r]) : `<h2>${esc(dash(r))}</h2>${chapters([r])}`).join('')}</li>`;
  const each = voice => `<ul class="hear">${all.map(r => `<li><h3>${esc(dash(r))}</h3>${chapters([r], voice)}</li>`).join('')}</ul>`;
  return band('Listen', longDate(date), `<div class="steps"><a href="#day-${date}">Back to ${longDate(date)}</a></div>`) + `<div class="body">
    ${own ? `<h2>Listen to all of them</h2>${Object.keys(VOICES).filter(v => canPlay(all, v)).map(v => `<button class="btn main" data-play="${esc(all.join('|'))}" data-voice="${v}">${I.phones}${VOICES[v]} (${v})</button>`).join('')}<p class="key">${canPlay(all, 'BSB') ? 'Barry Hays reads the Berean Standard Bible. ' : ''}In the player you can change the version, choose the passage, the full chapter or the verses you want, and repeat them or keep going. Listening needs internet.</p>` : ''}
    <ul class="hear">${row('Old Testament', d.ot)}${row('New Testament', d.nt)}${row('Psalm', d.psalm)}${row('Proverbs', d.proverbs)}</ul>
    ${own ? `<details><summary>Full chapters, read by Max McLean</summary><p class="key">These open on Bible Gateway, where you can also turn on Continuous Play.</p>${each('href')}</details>` : ''}
    <details><summary>Dramatized, with many voices</summary><p class="key">These open on Bible Gateway and play the whole chapter.</p>${each('drama')}</details></div>`;
}

/** After a reading: the rest of a chapter it only partly covers, or, if it covers whole chapters, the chapter that follows. */
function onward(ref, alone = true) {
  const f = find(ref), b = f.book + 1, last = f.c2 || f.c1;
  const go = (c, text) => chapterRef(b, c) ? `<a class="btn" href="#kjv-${b}-${c}">${text} ${esc(chapterRef(b, c))}</a>` : '';
  const cut = partChapters(ref);
  return `<div class="stack onward">${cut.length ? cut.map(c => go(c, 'Read the full chapter:')).join('') : alone ? go(last + 1, 'Continue to') : ''}</div>`;
}
let cameFrom = null; // the reading that the reader left to read more of its book

/** The text of one reading (0, 1, 2…) or of the whole day ("all"), from inside the app. */
function readPage(arg) {
  const date = arg.slice(0, 10), which = arg.slice(11), d = byDate.get(date);
  if (!d) return noDay(today());
  const all = [...d.ot, ...d.nt, ...d.psalm, ...d.proverbs], i = +which, one = which !== 'all' && all[i];
  const refs = one ? [one] : all, done = isDone(date), next = one && all[i + 1];
  const books = refs.map(r => find(r).book);
  if (!loaded(books)) waitFor(books, 'read-' + arg);
  cameFrom = { hash: 'read-' + arg, name: one ? dash(one) : longDate(date), books: books.map(b => b + 1) };
  const text = loaded(books) ? refs.map(r => (one ? '' : `<h2 class="ref">${esc(dash(r))}</h2>`) + passage(r) + (one ? '' : onward(r, false))).join('') : '<p class="wait">Opening the reading…</p>';
  const brief = r => dash(r.replace(/:.*$/, ''));
  const link = (n, text, cls, icon) => `<a class="${cls}" href="#read-${date}-${n}">${icon === 'back' ? I.back : ''}<span>${text}</span>${icon === 'go' ? I.go : ''}</a>`;
  return readBar(`day-${date}`, date === today() ? 'Today' : longDate(date), refs, `listen-${date}`) + `<div class="body reader">
    <div><p class="soft">${one ? `Reading ${i + 1} of ${all.length}` : longDate(date)}, ${FULL[using()]}</p><h1>${one ? esc(dash(one)) : 'All the readings'}</h1></div>
    <article class="kjv" data-refs="${esc(refs.join('|'))}">${text}</article>
    <p class="key">Tap a verse to highlight it, write a note, copy it or share it.</p>
    ${one && loaded(books) ? onward(one) : ''}
    ${next ? '' : `<button class="btn main" data-tick="${date}" aria-pressed="${done}">${done ? I.tick + 'Read' : 'Mark this day as read'}</button>`}
    ${mclean(refs)}
    ${shareDay(d)}</div>
  ${one ? `<nav class="nextbar" aria-label="Readings">${i ? link(i - 1, esc(brief(all[i - 1])), 'was', 'back') : '<span></span>'}${next ? link(i + 1, 'Next: ' + esc(brief(next)), 'then', 'go') : `<a class="then" href="#day-${date}"><span>Back to the day</span>${I.go}</a>`}</nav>` : ''}`;
}

/** The bar above Scripture: the way back, the version, how the text looks, and listening. */
function readBar(back, name, refs, others) {
  const first = refs.flatMap(audio)[0];
  return `<header class="rt"><a class="bk" href="#${back}">${I.back}<span>${esc(name)}</span></a>${versionButton(refs.join('; '))}<details class="aa"><summary aria-label="Text size, font and colours">Aa</summary><div class="pop">${typeControls()}</div></details>${canPlay(refs) ? `<button class="hp" data-play="${esc(refs.join('|'))}" aria-label="Listen">${I.phones}</button>` : others ? `<a class="hp" href="#${others}" aria-label="Listen">${I.phones}</a>` : first ? out(first.href, I.phones, 'hp" aria-label="Listen on Bible Gateway') : ''}</header>`;
}

/** One whole chapter. arg: book-chapter, or book-chapter-verse to open at a verse. */
function chapterPage(arg) {
  const [b, c] = arg.split('-').map(Number);
  if (!bookName(b)) return morePage();
  if (!loaded([b - 1])) { waitFor([b - 1], 'kjv-' + arg); return band(`${bookName(b)} ${c}`, FULL[using()]) + '<p class="wait">Opening the chapter…</p>'; }
  const ref = chapterRef(b, c);
  if (!ref) return morePage();
  const came = cameFrom?.books.includes(b);
  return readBar(came ? cameFrom.hash : 'marks', came ? cameFrom.name : 'My notes', [ref], '') + `<div class="body reader"><div><p class="soft">${FULL[using()]}</p><h1>${esc(ref)}</h1></div>
    <article class="kjv" data-refs="${esc(ref)}">${passage(ref)}</article><p class="key">Tap a verse to highlight it, write a note, copy it or share it.</p>${mclean([ref])}</div>
    <nav class="nextbar" aria-label="Chapters">${c > 1 ? `<a class="was" href="#kjv-${b}-${c - 1}">${I.back}<span>Chapter ${c - 1}</span></a>` : '<span></span>'}${chapterRef(b, c + 1) ? `<a class="then" href="#kjv-${b}-${c + 1}"><span>Chapter ${c + 1}</span>${I.go}</a>` : ''}</nav>`;
}

function marksPage() {
  const books = markBooks();
  const head = text => band('My highlights and notes', text);
  if (!books.length) return head('') + '<div class="body"><p>You have none yet. Open a reading in KJV, BSB or WEB and tap a verse. You can then highlight it or write a note.</p><a class="btn main" href="#today">Open today’s readings</a></div>';
  if (!loaded(books)) { waitFor(books, 'marks'); return head('') + '<p class="wait">Opening your notes…</p>'; }
  return head('In the order of the Bible. Tap a reference to open its chapter.') + `<div class="body"><ul class="marks">${markList()}</ul>
    <div class="stack duo"><button class="btn" data-all="copy">Copy all</button><button class="btn" data-all="share">Share all</button></div>
    <p class="key">These are kept on this phone only. Clearing the browser’s data removes them, so copy them somewhere safe from time to time.</p></div>`;
}

/** Loads books of the Bible, then draws the page again if it is still the one open. */
function waitFor(books, hash) {
  loadBooks(books).then(() => { if (location.hash === '#' + hash) show(false); }, () => {
    if (location.hash === '#' + hash) main.querySelector('.wait').textContent = 'This book is not on your phone yet. Connect to the internet once and open the app, and it will save the whole Bible to this phone.';
  });
}

function noDay(date) {
  const last = plans.at(-1), first = plans[0];
  const text = date > last.end ? `This day is not in the app yet. Each new month is added before it begins. Open the app again when you have internet.`
    : `There is no reading for this date. The plan begins on ${longDate(first.start)} ${first.start.slice(0, 4)}.`;
  return band(longDate(date) + ' ' + date.slice(0, 4), text) + `<div class="body"><a class="btn main" href="#plan">Open the plan</a>${groupLinks()}</div>`;
}

const meets = l => `<li><p class="say">${esc(l.note)}</p><div class="pair">${l.kind === 'star' ? I.star : ''}${l.kind === 'compare' ? 'Compare ' : ''}<b>${esc(l.old)}</b>${l.kind === 'compare' ? 'with' : I.to}<b>${esc(l.new)}</b></div></li>`;
const signs = () => `${I.star} The New Testament itself quotes that passage, or refers to it or its event.<br>${I.to} with no star: a link found in a published Bible cross-reference list.<br><b>Compare</b>: a teaching comparison made for this plan, to be tested by Scripture.`;
const question = q => `<details><summary>${esc(q.q)}</summary><p>${esc(q.a)}</p>${q.days.length ? `<div class="links">${q.days.map(x => `<a href="#day-${x}">${longDate(x)}</a>`).join('')}</div>` : ''}</details>`;
const dayLines = d => {
  const short = (refs, name) => dash(refs.join('; ')).replace(name, '');
  return `${WEEK[parse(d.date).getDay()]} ${longDate(d.date)}\n\n${dash(d.ot.join('; '))}\n${dash(d.nt.join('; '))}\nPsalm ${short(d.psalm, /^Psalms? /)}\nProverbs ${short(d.proverbs, /^Proverbs /)}\n\n`;
};
const shareText = d => `*Through The Whole Bible*\n${d.plan.hashtag}\n\nDaily scriptures: ${dayLines(d)}`
    + (postOut(d.date) ? `Read them here, and join us every day:\n${postUrl(d.date)}\n\n` : '') + 'Our free app:\nhttps://throughthewholebible.github.io';
/** WhatsApp shows the picture of the first link above the words: the day's blog post, or else the app itself. */
const shareDay = d => `<button class="btn" data-day="${d.date}">${I.share}Share these readings</button>`;
const groupLinks = () => `<div class="stack two">${out(site.whatsappGroup, 'Join our WhatsApp group', 'btn main')}${out(site.telegram, 'Join us on Telegram', 'btn')}</div>`;

function planPicker(plan, route) {
  return plans.length < 2 ? '' : `<nav class="pick" aria-label="Choose a plan">${plans.map(p => `<a href="#${route}-${p.id}"${p === plan ? ' aria-current="true"' : ''}>${esc(p.short)}</a>`).join('')}</nav>`;
}

function planPage(arg) {
  // arg: nothing, a plan ("2027") or a month ("2027-03")
  const now = today();
  const month = /^\d{4}-\d\d$/.test(arg) && [...byDate.keys()].some(d => d.startsWith(arg)) ? arg : null;
  const plan = plans.find(p => p.id === arg) || (month && byDate.get([...byDate.keys()].find(d => d.startsWith(month))).plan) || currentPlan();
  const months = [...new Set(plan.days.map(d => d.date.slice(0, 7)))];
  const m = month || months.find(x => now.startsWith(x)) || months[0];
  let last = null;
  const rows = plan.days.filter(d => d.date.startsWith(m)).map(d => {
    const head = d.block !== last ? `<li class="block" style="--c:${d.colour}"><h2><i class="dot"></i>${esc(last = d.block)}</h2></li>` : '';
    return head + `<li class="${d.special ? 'special' : ''}${d.date === now ? ' now' : ''}" style="--c:${d.colour}">
      <button class="box" data-tick="${d.date}" aria-pressed="${isDone(d.date)}" aria-label="${longDate(d.date)} read"><i>${I.tick}</i></button>
      <a href="#day-${d.date}"><h3>${+d.date.slice(8)}<small>${WEEK[parse(d.date).getDay()].slice(0, 3)}</small></h3><div>${d.date === now ? '<p class="sn">Today</p>' : ''}${d.special ? `<p class="sn">${esc(d.special)}</p>` : ''}
      <p class="ot">${esc(dash(d.ot.join('; ')))}</p><p>${esc(dash(d.nt.join('; ')))} · ${esc(shortRefs(d))}</p></div></a></li>`;
  }).join('');
  const picker = months.length > 1 ? `<nav class="pick months" aria-label="Choose a month">${months.map(x => `<a href="#plan-${x}"${x === m ? ' aria-current="true"' : ''} aria-label="${MONTHS[+x.slice(5) - 1]}">${MONTHS[+x.slice(5) - 1].slice(0, 3)}</a>`).join('')}</nav>` : '';
  return band(`${MONTHS[+m.slice(5) - 1]} ${m.slice(0, 4)}`, 'Tap a day to open it. Tap the circle when you have read it.', planPicker(plan, 'plan') + picker)
    + `<div class="body"><ul class="days">${rows}</ul></div>`;
}

function progressPage(arg) {
  const plan = planFor(arg), n = doneIn(plan), total = plan.days.length, now = today();
  const months = [...new Set(plan.days.map(d => d.date.slice(0, 7)))];
  const missed = plan.days.filter(d => d.date < now && !isDone(d.date));
  const text = n === 0 ? 'Each day you mark as read lights one ray.' : n === total ? 'You have read every day of this plan.' : `${total - n} ${total - n === 1 ? 'day' : 'days'} to go.`;
  return band('My progress', '', planPicker(plan, 'progress')) + `<div class="body">
    <div class="hero">${wheel(plan, { now })}<p class="soft">${text}</p></div>
    <section class="sec"><h2>${months.length > 1 ? 'Month by month' : 'This plan'}</h2><ul class="bars">${months.map(m => { const ds = plan.days.filter(d => d.date.startsWith(m)), k = ds.filter(d => isDone(d.date)).length; return `<li><a href="#plan-${m}"><span>${MONTHS[+m.slice(5) - 1]}</span><span class="bar"><i style="width:${100 * k / ds.length}%"></i></span><span>${k} of ${ds.length}</span></a></li>`; }).join('')}</ul></section>
    ${missed.length ? `<section class="sec"><h2>Days you can return to</h2><p>Read today’s portion and carry on. ${missed.length === 1 ? 'This one' : `These ${missed.length}`} can wait until you have time.</p><div class="links">${missed.slice(-6).map(d => `<a href="#day-${d.date}">${longDate(d.date)}</a>`).join('')}</div></section>` : ''}
    <p class="key">Your progress is kept on this phone only. Clearing the browser’s data removes it.</p>
  </div>`;
}

function seasonsPage() {
  const p = planWith('seasons'), y = p.start.slice(0, 4);
  return band(`The seasons of ${y}`, 'For Easter, Ascension and Pentecost, Christmas and Crossing over, both Testaments pause and we read scriptures that fit the season. For the feasts of Israel, we add a short study note.')
    + `<div class="body">${p.seasons.map(s => `<section class="season" style="--c:${colour(s.colour)}"><h2><i class="dot"></i>${esc(s.name)}</h2><p class="when">${esc(s.when)}</p>
      <dl><div><dt>Scriptures</dt><dd>${esc(s.read)}</dd></div><div><dt>Points to</dt><dd>${esc(s.to)}</dd></div></dl>
      <div class="links" style="padding:8px 0 0">${byDate.has(s.from) ? `<a href="#day-${s.from}">Study begins ${longDate(s.from)}${s.fromNote ? `, ${esc(s.fromNote)}` : ''}</a>` : ''}${s.day !== s.from && byDate.has(s.day) ? `<a href="#day-${s.day}">Open ${longDate(s.day)}</a>` : ''}</div></section>`).join('')}<p class="key">Hebrew feasts begin at sunset on the evening before the date shown, except Hanukkah, where the evening itself is given. We ask no one to keep them (Colossians 2:16–17). The readings and notes are added before each season begins.</p></div>`;
}

function questionsPage() {
  const qs = planWith('questions').questions;
  return band('Questions you may have', 'Short answers to what a group often asks. Where faithful teachers differ, both views are named.')
    + `<div class="body">${[...new Set(qs.map(q => q.topic))].map(t => `<section class="sec"><h2>${esc(t)}</h2><div>${qs.filter(q => q.topic === t).map(question).join('')}</div></section>`).join('')}
      <p>For any other question, ask in our ${out(site.whatsappGroup, 'WhatsApp group')}.</p></div>`;
}

const howPage = () => band('How the plan works', '') + `<div class="body">${site.how.map(([h, t]) => `<section class="prose"><h2>${esc(h)}</h2><p>${esc(t)}</p></section>`).join('')}<section class="prose"><h2>Old Testament meets New</h2><p>The Old Testament and the New tell one story. Each day shows where a passage in the Old Testament is answered in the New. Some are prophecies fulfilled: Micah 5:2 said that the ruler would come from Bethlehem, and Jesus was born there (Matthew 2:1–6). Others are passages that the New Testament quotes or explains.</p><p>${signs()}</p></section></div>`;

const copyrightPage = () => band('Copyright and sharing', esc(site.copyright.owner)) + `<div class="body"><div class="prose"><p class="quote">“Freely ye have received, freely give.” Matthew 10:8</p>${site.copyright.paragraphs.map(p => `<p>${esc(p)}</p>`).join('')}
  <p>Scripture quotations in the plan and its notes are from the King James Version. Cross-references checked against ${out('https://www.openbible.info/', 'OpenBible.info')} (${out('https://creativecommons.org/licenses/by/4.0/', 'CC BY')}).</p>
  <p>The King James Version inside the app is in the public domain, except in the United Kingdom, where the Crown holds rights in it. Words in <i>italics</i> were added by its translators to complete the sense. The text is from eBible.org, compared with other copies.</p><p>The Berean Standard Bible (BSB, ${out('https://berean.bible/', 'berean.bible')}) and the World English Bible (WEB, ${out('https://ebible.org/engwebp/', 'ebible.org')}) are in the public domain. Their words are not changed. We thank those who gave them freely.</p><p>The other versions open on Bible Gateway. Each one belongs to its own publisher.</p></div></div>`;

const contactPage = () => band('Contact', 'Your questions and corrections are welcome.') + `<div class="body">
  <section class="sec"><h2>Write to us</h2><ul class="list">${[site.email, site.email2].filter(Boolean).map(m => `<li><a href="mailto:${esc(m)}"><span>Email<br><span class="key">${esc(m)}</span></span>${I.go}</a></li>`).join('')}</ul></section>
  <section class="sec"><h2>Read with us</h2><p>Join us on WhatsApp or Telegram to follow the daily readings with others.</p>${groupLinks()}</section>
  <p class="key">${esc(site.place)}</p></div>`;

const aboutPage = () => band('About', '') + `<div class="body"><div class="prose">${site.about.map(p => p.startsWith('# ') ? `<h2>${esc(p.slice(2))}</h2>` : `<p>${esc(p)}</p>`).join('')}</div><div class="plays"><a class="btn" href="#believe">Read what we believe</a></div></div>`;
const believePage = () => band('What we believe', '') + `<div class="body"><div class="prose">${site.believe.map(p => Array.isArray(p) ? `<p><b>${esc(p[0])}.</b> ${esc(p[1])}</p>` : `<p>${esc(p)}</p>`).join('')}</div><a class="btn" href="#about">About</a></div>`;

const privacyPage = () => band('Privacy') + `<div class="body"><div class="prose">
  <p>This app does not ask for your name, and it does not collect or send any information about you. It has no accounts, no advertisements and no tracking.</p>
  <p>The days you mark as read, the verses you highlight, your notes, your Bible version and your text size are kept on your own phone. We cannot see them. To remove them, clear this app’s data in your browser or phone settings.</p>
  <p>When you tap a reading, or a WhatsApp, Telegram or email link, you leave the app. Those services have their own privacy rules. The company that hosts the app may keep ordinary technical records of visits, as every website does.</p></div></div>`;

const savedText = () => {
  const all = Object.keys(INSIDE), done = all.filter(v => kept(v) >= TOTAL), next = all.find(v => kept(v) < TOTAL);
  if (!next) return 'The whole Bible in KJV, BSB and WEB is saved on this phone.';
  return (done.length ? `The whole Bible in ${done.join(' and ')} is saved on this phone. ` : '') + (kept(next) || done.length ? `Saving ${next}: ${kept(next)} of ${TOTAL} books. Keep the app open with internet on.` : 'Open the app once with internet on, and it will save the Bible to this phone.');
};

const onPhone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const steps = () => {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent), list = (head, items) => `<h2>${head}</h2><ol class="steplist">${items.map(x => `<li>${x}</li>`).join('')}</ol>`;
  const android = list('On Android', ['Open this page in <b>Chrome</b>. If you came from WhatsApp, Gmail or Facebook, tap the three dots and choose “Open in Chrome”.', 'Tap the three dots at the top.', 'Tap <b>Add to Home screen</b>, then <b>Install</b>.']);
  const apple = list('On iPhone', ['Open this page in <b>Safari</b>.', 'Tap <b>Share</b>.', 'Tap <b>Add to Home Screen</b>.']);
  return ios ? apple + android : android + apple;
};

/** Where the blog and the emails send people who want the app. */
function installPage() {
  const good = [['One place for everything', 'The day’s readings, the Bible, audio, your notes and your progress. No moving from one website to another.'],
    ['It works without internet', 'The plan and the whole Bible in three versions, KJV, BSB and WEB, stay on your phone. Audio and the other versions need internet.'],
    ['Make it your own', 'Highlight verses in four colours, write notes, and choose the size and type of the letters.'],
    ['Compare and share', 'See a verse in nine other versions, or share it with its reference.'],
    ['Free and small', 'About 7 MB, with the whole Bible three times. No payment, no account and no advertisements.']];
  const shot = (n, alt) => `<img src="img/look-${n}.webp" width="390" height="640" alt="${alt}">`;
  return `<div class="body install"><div><h1>Your daily Bible, on your phone</h1><p class="lead">${onPhone() ? 'It is already on this phone.' : 'The whole Bible opens without internet.'}</p><p class="soft">Free. No account needed.</p></div>
    <div class="stack">${onPhone() ? '<a class="btn main" href="#today">Open today’s readings</a>' : installEvent ? '<button class="btn main" data-install>Install the app</button><a class="btn" href="#today">Look inside first</a>' : '<a class="btn main" href="#today">Look inside first</a><button class="btn" data-scroll="steps">How to install</button>'}</div>
    <div class="shots">${shot('today', 'The day’s readings in the app')}${shot('read', 'Psalm 103 in the app, in dark colours')}</div>
    <ul class="good">${good.map(([h, t]) => `<li><h3>${h}</h3><p>${t}</p></li>`).join('')}</ul>
    ${onPhone() ? '' : `<section class="sec" id="steps">${steps()}</section>`}</div>`;
}

/** Inviting a friend: the words are in content/site.json, and the blog's Share page uses the same ones. */
const inviteText = () => site.invite.join('\n\n');
const sharePage = () => band('Share with a friend', 'Do you know someone who would love to read through the Bible? Invite them to read with you.') + `<div class="body">
  <button class="btn main" data-invite="share">Share now</button>
  <div class="plays">${out('https://wa.me/?text=' + encodeURIComponent(inviteText().replace(/(“Thy word[^\n]+)\n(.+)$/, '_$1_\n_$2_')), 'WhatsApp', 'btn')}<button class="btn" data-invite="copy">Copy the message</button></div>
  <section class="sec"><h2>This is what they will receive</h2><div class="invite">${inviteText().split('\n\n').map(x => `<p>${esc(x).replace(/\n/g, '<br>').replace(/https:[^<\s]+/g, u => `<b>${u}</b>`)}</p>`).join('')}</div></section>
  <p class="key">You choose who receives it, and you can change the words before you send it. The app does not see your contacts.</p></div>`;

/** The newest Bible Study. Its words are in content/site.json; when there is internet, the blog tells us if there is a newer one. */
const studyCard = () => site.study ? `<section class="sec studies"><div class="hrow"><h2>Bible studies</h2>${out(site.studies, `See all`)}</div><a class="study" href="${esc(site.study.url)}" target="_blank" rel="noopener"><img src="img/study.webp" width="84" height="84" alt=""><span><small>Newest</small><b>${esc(site.study.title)}</b><em>${esc(site.study.when)}</em></span>${I.go}</a></section>` : '';
async function newestStudy() {
  try {
    const r = await fetch('https://public-api.wordpress.com/wp/v2/sites/throughthewholebible.wordpress.com/posts?categories=25826&per_page=1&_fields=title,link,date');
    const [p] = r.ok ? await r.json() : [];
    if (!p || !p.link.startsWith(site.website) || p.link === site.study.url) return;
    const box = document.createElement('textarea'); box.innerHTML = p.title.rendered;
    site.study = { title: box.value, url: p.link, when: longDate(p.date.slice(0, 10)) };
    document.querySelector('.studies')?.replaceWith(document.createRange().createContextualFragment(studyCard()));
  } catch { /* no internet: the study in site.json stays */ }
}
/** The way from the app to the blog: that day's post if it is out, otherwise the blog itself. */
const postOut = date => {
  const now = new Date();
  return (date < iso(now) || (date === iso(now) && now.getHours() >= 9)) && date >= site.posts.from && date <= site.posts.to;
};
const postUrl = date => `${site.website}${date.replaceAll('-', '/')}/daily-reading-${date}/`;
function blogCard(date) {
  const post = postOut(date), url = post ? postUrl(date) + '#respond' : site.studies;
  return `<section class="blog"><h2>${post ? 'What did you learn from this?' : 'Go deeper on our blog'}</h2>
    <p>${post ? 'Write it on our blog, where others who are reading the same passages can see it and answer.' : 'Read our Bible studies, and share what you are learning.'}</p>
    ${out(url, post ? 'Join the discussion' : 'Open the blog', 'btn')}
    <p class="key">Choose the name that people will see. Your email address is never shown. Please do not write phone numbers in a comment.</p></section>`;
}

function morePage() {
  const large = getPref('size', '') === 'large';
  const standalone = onPhone();
  const links = [['marks', 'My highlights and notes'], ['questions', 'Questions'], ['how', 'How the plan works'], ['copyright', 'Copyright and sharing'], ['contact', 'Contact'], ['about', 'About'], ['privacy', 'Privacy']];
  return band('More') + `<div class="body">
    <a class="btn main" href="#share">Share with a friend</a>
    <ul class="list">${links.map(([h, t]) => `<li><a href="#${h}">${t}${I.go}</a></li>`).join('')}<li>${out(site.studies, 'Bible studies on our blog' + I.go)}</li><li>${out(site.website + '#subscribe', 'Get the readings by email' + I.go)}</li></ul>
    <section class="sec"><h2>Read without internet</h2><p>The whole Bible is inside this app in three versions: the King James Version (<b>KJV</b>), the Berean Standard Bible (<b>BSB</b>) and the World English Bible (<b>WEB</b>). Choose one of them on any day and read without internet. The other versions open on Bible Gateway and need internet.</p><p class="key" id="saved">${savedText()}</p></section>
    <section class="sec"><h2>Theme and text</h2>${typeControls()}<p class="sample kjv">In the beginning God created the heaven and the earth.</p></section>
    <section class="sec"><h2>Size of the whole app</h2><div class="seg two2"><label><input type="radio" name="size" value=""${large ? '' : ' checked'}>Normal</label><label><input type="radio" name="size" value="large"${large ? ' checked' : ''}>Large</label></div></section>
    ${standalone ? '' : `<section class="sec"><h2>Put it on your phone</h2><a class="btn main" href="#install">Get the app</a></section>`}
    <div class="key"><p>${esc(site.name)}, ${esc(site.place)}</p><p>${esc(currentPlan().hashtag)}</p></div></div>`;
}

/** The foot of every page. The name of the copyright owner is only on the Copyright page. */
const footer = () => `<footer class="foot"><p><a href="#copyright">Copyright and sharing</a> · <a href="#share">Share with a friend</a></p></footer>`;

/* ---------- Moving between pages ---------- */

const PAGES = { read: readPage, listen: listenPage, kjv: chapterPage, marks: marksPage, plan: planPage, progress: progressPage, seasons: seasonsPage, questions: questionsPage, how: howPage, copyright: copyrightPage, contact: contactPage, about: aboutPage, believe: believePage, privacy: privacyPage, install: installPage, share: sharePage, more: morePage };
const TITLES = { read: 'Reading', listen: 'Listen', kjv: 'Reading', marks: 'My highlights and notes', plan: 'Plan', progress: 'My progress', seasons: 'Seasons', questions: 'Questions', how: 'How the plan works', copyright: 'Copyright and sharing', contact: 'Contact', about: 'About', believe: 'What we believe', privacy: 'Privacy', install: 'Get the app', share: 'Share with a friend', more: 'More' };

/** The version that a link asked for (the blog's pages, and the recording, which is in the KJV). It does not change the reader's own choice. */
let forced = '';

function show(moved) {
  const hash = location.hash.slice(1);
  if (hash === 'main') return;
  const [, page, arg = ''] = hash.match(/^([a-z]+)-?(.*)$/) || [, 'today'];
  const date = page === 'day' && /^\d{4}-\d\d-\d\d$/.test(arg) ? arg : null;
  let tab = page;
  clear();
  if (moved && !['read', 'kjv'].includes(page)) forced = '';
  use(forced || getPref('version', 'KJV'));
  document.documentElement.toggleAttribute('data-reading', ['read', 'kjv'].includes(page));
  if (page === 'read' || page === 'listen') tab = arg.startsWith(today()) ? 'today' : 'plan';
  if (PAGES[page]) { main.innerHTML = PAGES[page](arg); shownDay = null; }
  else { shownDay = date ? null : today(); main.innerHTML = dayPage(date || today(), !date || date === today()); tab = !date || date === today() ? 'today' : 'plan'; }
  main.insertAdjacentHTML('beforeend', footer());
  paint(); remark();
  main.querySelectorAll('.pick [aria-current]').forEach(x => { const row = x.parentElement; row.scrollLeft = x.offsetLeft - row.offsetLeft - (row.clientWidth - x.offsetWidth) / 2; });
  if (!document.querySelector(`[data-tab="${tab}"]`)) tab = 'more';
  document.querySelectorAll('[data-tab]').forEach(a => a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.title = (['read', 'kjv'].includes(page) ? FULL[using()] : PAGES[page] ? TITLES[page] : longDate(date || today())) + ' · Through The Whole Bible';
  // A chapter opened at a verse: go to that verse once, when its text is there.
  const verse = page === 'kjv' && arg.split('-')[2] && main.querySelector(`[data-v="${arg.replaceAll('-', '.')}"]`);
  if (moved) atVerse = null;
  if (verse && atVerse !== arg) { atVerse = arg; if (moved) main.focus({ preventScroll: true }); return verse.scrollIntoView({ block: 'center' }); }
  if (moved) {
    main.focus({ preventScroll: true });
    const now = page === 'plan' && (!arg || today().startsWith(arg)) && main.querySelector('.days .now');
    now && now.offsetTop > innerHeight ? now.scrollIntoView({ block: 'center' }) : scrollTo(0, 0);
  }
}

/** Opens the newer copy of the app, but never while someone is listening or writing a note. */
let newer = false;
function refresh() {
  if (!newer || playing() || document.querySelector('dialog[open]')) return false;
  newer = false; location.reload(); return true;
}

/** Redraw the page after a choice, keeping the reader's place and focus. */
function redraw(selector) {
  const y = scrollY; show(false); scrollTo(0, y);
  main.querySelector(selector)?.focus({ preventScroll: true });
}

main.addEventListener('click', async e => {
  // No internet: open the text inside the app in place of Bible Gateway.
  const link = e.target.closest('[data-read]');
  if (link && !navigator.onLine) { e.preventDefault(); location.hash = 'read-' + link.dataset.read; return; }
  const heard = e.target.closest('[data-play]');
  if (heard) return play(heard.dataset.play.split('|'), 0, 0, 0, false, heard.dataset.voice);
  const day = e.target.closest('[data-day]');
  if (day) return share(shareText(byDate.get(day.dataset.day)));
  const vers = e.target.closest('[data-versions]');
  if (vers) return openVersions(vers.dataset.versions);
  const to = e.target.closest('[data-scroll]');
  if (to) return document.getElementById(to.dataset.scroll)?.scrollIntoView({ behavior: 'smooth' });
  const invite = e.target.closest('[data-invite]');
  if (invite) return invite.dataset.invite === 'copy' ? copy(inviteText()) : share(inviteText());
  const t = e.target.closest('[data-tick]');
  if (t) { toggle(t.dataset.tick); return redraw(`[data-tick="${t.dataset.tick}"]`); }
  if (e.target.closest('[data-install]') && installEvent) { installEvent.prompt(); await installEvent.userChoice; installEvent = null; show(false); }
});
document.addEventListener('click', e => { const aa = main.querySelector('.aa[open]'); if (aa && !aa.contains(e.target)) aa.open = false; });
main.addEventListener('change', e => {
  const { name, value } = e.target;
  if (name === 'size') { setPref('size', value); document.documentElement.classList.toggle('large', value === 'large'); }
});
/** The blog's Listen buttons: #hear-2027-01-05-1 opens that reading with the player ready. */
function heard() {
  const v = location.hash.match(/^#in-(kjv|bsb|web)-((?:read|kjv)-.+)$/);
  if (v) { forced = v[1].toUpperCase(); history.replaceState(null, '', '#' + v[2]); return; }
  const m = location.hash.match(/^#hear-(\d{4}-\d\d-\d\d)-(\d+|all)$/), d = m && byDate.get(m[1]);
  if (!d) return;
  const all = [...d.ot, ...d.nt, ...d.psalm, ...d.proverbs], refs = m[2] === 'all' ? all : [all[+m[2]]].filter(Boolean);
  history.replaceState(null, '', refs.length && canPlay(refs) ? `#read-${m[1]}-${m[2]}` : `#listen-${m[1]}`);
  forced = 'KJV';
  if (refs.length) cue(refs);
}
addEventListener('hashchange', () => { if (!refresh()) { heard(); show(true); } });
addEventListener('storage', () => show(false));
addEventListener('marks', () => { if (location.hash === '#marks') redraw('[data-note]'); });
// Left open overnight: move on to the new day.
document.addEventListener('visibilitychange', () => { if (refresh()) return; if (!document.hidden && shownDay && shownDay !== today()) show(true); });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; if (location.hash === '#install') show(false); });

document.documentElement.classList.toggle('large', getPref('size', '') === 'large');
applyType();
try { await Promise.all([load(), loadAudio()]); startPlayer(); start(site.name, currentPlan().hashtag, VERSIONS); heard(); show(false); newestStudy(); }
catch (err) { console.error(err); main.innerHTML = '<p class="wait">The plan could not be opened. Check your internet connection for this first visit, then open the app again.</p>'; }

// Keeps a copy of the app on the phone, so that it opens without internet.
// When a newer copy has been saved, refresh() opens it at the next tap or the next time the app is opened.
try {
  if ('serviceWorker' in navigator) {
    if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { newer = true; if (document.hidden) refresh(); });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
      let last = Date.now();
      document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 600000) { last = Date.now(); reg.update().catch(() => {}); } });
    }).catch(() => {});
  }
} catch {}
// Then saves the Bibles, a book at a time. If the internet stops, it goes on from there next time.
keep(() => { const p = document.getElementById('saved'); if (p) p.textContent = savedText(); });
