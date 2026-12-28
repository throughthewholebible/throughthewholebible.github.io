// Through The Whole Bible. The app holds no plan text: it reads plans/ and content/.
import { esc, iso, parse, dash, longDate, shortRefs, gateway, MONTHS, WEEK } from './text.js';
import { isDone, toggle, doneIn, getPref, setPref } from './store.js';
import { wheel } from './wheel.js';
import { find, loadBooks, loaded, passage, keep, kept, TOTAL, bookName, chapterRef, partChapters, audio } from './bible.js';
import { loadAudio, canPlay, play, startPlayer, remark } from './player.js';
import { copy, share, applyType, typeControls, paint, clear, start, markBooks, markList } from './reader.js';

// Bible Gateway's short name for each version, and the name shown on its button.
const VERSIONS = { KJV: 'KJV', NKJV: 'NKJV', NASB: 'NASB', NIV: 'NIV', NLT: 'NLT', AMP: 'AMP', MSG: 'MSG', GNT: 'GNB' };
const main = document.getElementById('main');
const I = {
  out: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/></svg>',
  tick: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>',
  star: '<svg class="ico star" viewBox="0 0 24 24" role="img" aria-label="Quoted in the New Testament"><path d="M12 2l3 6.900 7.500.7-5.700 5 1.700 7.400L12 18.100 5.500 22l1.700-7.400-5.700-5L9 8.900z"/></svg>',
  to: '<svg class="ico" viewBox="0 0 24 24" role="img" aria-label="is answered in"><path d="M4 12h16M14 6l6 6-6 6"/></svg>',
  ear: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6l-5 4zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/></svg>',
  go: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
};
let plans = [], site = {}, byDate = new Map(), installEvent = null, shownDay = null, atVerse = null;

const today = () => iso(new Date());
const out = (href, text, cls = '') => `<a href="${esc(href)}" target="_blank" rel="noopener"${cls && ` class="${cls}"`}>${text}</a>`;
const colour = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#7F9FFF';
/** A picture at the foot of the blue heading. It is only for looks, so it has no words for screen readers. */
const scene = name => `<img class="scene" src="img/${name}.webp" alt="">`;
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
  const prev = step(-1), next = step(1);
  const inside = v === 'KJV';
  const open = (r, i) => inside ? `<a href="#read-${date}-${i}"><span>${esc(dash(r))}</span>${I.go}</a>`
    : `<a href="${esc(gateway(r, v))}" target="_blank" rel="noopener" data-read="${date}-${i}"><span>${esc(dash(r))}</span>${I.out}</a>`;
  const row = (label, refs, theme) => `<li><span class="lab">${label}</span>${refs.map(r => open(r, all.indexOf(r))).join('')}${theme ? `<p class="theme">${esc(theme)}</p>` : ''}</li>`;
  const asked = plans.flatMap(p => p.questions || []).filter(q => q.days.includes(date));
  return `<div class="band" style="--c:${d.colour}"><div class="in">
    <div class="dayhead"><div><p class="week">${isToday ? 'Today, ' : ''}${WEEK[parse(date).getDay()]}</p><h1>${longDate(date)}</h1>
      <p class="name"><i class="dot"></i><span>${esc(d.special || d.season)}</span></p></div>
      <a class="mini" href="#progress" aria-label="My progress: ${doneIn(d.plan)} of ${d.plan.days.length} days read">${wheel(d.plan, { small: true, now: date })}</a></div>
    <div class="steps">${byDate.has(prev) ? `<a href="#day-${prev}">Previous day</a>` : '<span></span>'}${isToday ? '' : '<a class="now" href="#today">Go to today</a>'}${byDate.has(next) ? `<a href="#day-${next}">Next day</a>` : '<span></span>'}</div>
  </div></div>
  <div class="body">
    <section class="card${d.special ? ' special' : ''}" style="--c:${d.colour}" aria-label="Readings">
      <fieldset class="vers"><legend>Tap a reading to open it in</legend><div class="seg many">${Object.entries(VERSIONS).map(([x, name]) => `<label><input type="radio" name="version" value="${x}"${x === v ? ' checked' : ''}>${name}</label>`).join('')}</div><p class="vnote">${inside ? 'KJV is inside the app and opens without internet. The other versions need internet.' : `${VERSIONS[v]} opens on Bible Gateway and needs internet. KJV is inside the app and needs none.`}</p></fieldset>
      <ul class="read">${row('Old Testament', d.ot)}${row('New Testament', d.nt)}${row('Psalm', d.psalm)}${row('Proverbs', d.proverbs, d.theme)}</ul>
      ${inside ? `<a class="btn" href="#read-${date}-all">Read all of them in KJV</a>` : `<a class="btn" href="${esc(gateway(all.join('; '), v))}" target="_blank" rel="noopener" data-read="${date}-all">Read all of them in ${VERSIONS[v]}</a>`}
      <a class="btn tick" href="#listen-${date}">${I.ear}Listen to them in KJV</a>
      <button class="btn tick ${done ? 'navy' : 'gold'}" data-tick="${date}" aria-pressed="${done}">${done ? I.tick + 'Read' : 'Mark this day as read'}</button>
    </section>
    ${shareDay(d)}
    ${d.focus ? `<p class="note">${esc(d.focus)}</p>` : ''}
    ${onPhone() ? '' : `<a class="getapp" href="#install"><b>Put this app on your phone</b><span>Free. Opens without internet.</span>${I.go}</a>`}
    <section class="sec"><h2>Old Testament meets New</h2><p class="key">Where Old Testament prophecies are fulfilled in the New, and where the New Testament quotes or explains the Old.</p><ul class="meets">${d.links.map(meets).join('')}</ul>
      <details><summary>What the signs mean</summary><p class="key">${signs()}</p></details></section>
    ${asked.length ? `<section class="sec"><h2>You may ask</h2><div>${asked.map(question).join('')}</div></section>` : ''}
    ${blogCard(date)}
  </div>`;
}

/** A button that plays a reading inside the app or, where we have no timed recording yet, buttons to Bible Gateway. */
const listen = refs => canPlay(refs) ? `<div class="plays"><button class="btn" data-play="${esc(refs.join('|'))}">${I.ear}<span>Listen to ${esc(dash(refs.join('; ')))}</span></button></div>` : chapters(refs);
/** Buttons that play whole chapters on Bible Gateway: the dramatized KJV. */
const chapters = refs => { const seen = new Map(refs.flatMap(audio).map(a => [a.name, a])); return `<div class="plays">${[...seen.values()].map(a => out(a.href, I.ear + `<span>Listen to ${esc(a.name)}</span>`, 'btn')).join('')}</div>`; };

/** Everything there is to hear for one day. arg: the date */
function listenPage(date) {
  const d = byDate.get(date);
  if (!d) return noDay(today());
  const all = [...d.ot, ...d.nt, ...d.psalm, ...d.proverbs], own = canPlay(all);
  const row = (label, refs) => `<li><span class="lab">${label}</span>${own ? refs.map(r => listen([r])).join('') : `<h2>${esc(dash(refs.join('; ')))}</h2>${chapters(refs)}`}</li>`;
  const row2 = refs => refs.map(r => `<li><h3>${esc(dash(r))}</h3>${chapters([r])}</li>`).join('');
  if (own) return band('Listen', longDate(date) + '. King James Version.', `<div class="steps"><a href="#day-${date}">Back to ${longDate(date)}</a></div>`) + `<div class="body">
    <button class="btn gold tick" data-play="${esc(all.join('|'))}">${I.ear}Listen to all of them</button>
    <ul class="hear">${row('Old Testament', d.ot)}${row('New Testament', d.nt)}${row('Psalm', d.psalm)}${row('Proverbs', d.proverbs)}</ul>
    <p class="key">Only the verses of the reading are played. Read by Dan Wagner for Audio Scriptures International. Listening needs internet.</p>
    <details><summary>Dramatized, whole chapters</summary><p class="key">These open on Bible Gateway and start at verse 1.</p><ul class="hear">${row2(all)}</ul></details></div>`;
  return band('Listen', longDate(date) + '. King James Version, dramatized.', `<div class="steps"><a href="#day-${date}">Back to ${longDate(date)}</a></div>`) + `<div class="body">
    <p>Each button opens Bible Gateway, which plays the whole chapter. Listening needs internet.</p>
    <ul class="hear">${row('Old Testament', d.ot)}${row('New Testament', d.nt)}${row('Psalm', d.psalm)}${row('Proverbs', d.proverbs)}</ul></div>`;
}

/** After a reading: the rest of a chapter it only partly covers, or, if it covers whole chapters, the chapter that follows. */
function onward(ref, alone = true) {
  const f = find(ref), b = f.book + 1, last = f.c2 || f.c1;
  const go = (c, text) => chapterRef(b, c) ? `<a class="btn" href="#kjv-${b}-${c}">${text} ${esc(chapterRef(b, c))}</a>` : '';
  const cut = partChapters(ref);
  return `<div class="stack onward">${cut.length ? cut.map(c => go(c, 'Read the full chapter:')).join('') : alone ? go(last + 1, 'Continue to') : ''}</div>`;
}
let cameFrom = null; // the reading that the reader left to read more of its book

/** The King James text of one reading (0, 1, 2…) or of the whole day ("all"), from inside the app. */
function readPage(arg) {
  const date = arg.slice(0, 10), which = arg.slice(11), d = byDate.get(date);
  if (!d) return noDay(today());
  const all = [...d.ot, ...d.nt, ...d.psalm, ...d.proverbs], i = +which, one = which !== 'all' && all[i];
  const refs = one ? [one] : all, done = isDone(date), next = one && all[i + 1];
  const books = refs.map(r => find(r).book);
  if (!loaded(books)) waitFor(books, 'read-' + arg);
  cameFrom = { hash: 'read-' + arg, name: one ? dash(one) : longDate(date), books: books.map(b => b + 1) };
  const text = loaded(books) ? refs.map(r => (one ? '' : `<h2 class="ref">${esc(dash(r))}</h2>`) + passage(r) + (one ? '' : onward(r, false))).join('') : '<p class="wait">Opening the reading…</p>';
  return `<div class="band"><div class="in"><h1>${one ? esc(dash(one)) : longDate(date)}</h1><p>King James Version</p>
    <div class="steps"><a href="#day-${date}">Back to ${longDate(date)}</a>${one && i ? `<a href="#read-${date}-${i - 1}">Previous reading</a>` : ''}</div></div></div>
  <div class="body">${one ? listen(refs) : `<a class="btn tick" href="#listen-${date}">${I.ear}Listen to them in KJV</a>`}${readingTools()}<article class="kjv" data-refs="${esc(refs.join('|'))}">${text}</article>
    ${one && loaded(books) ? onward(one) : ''}
    ${next ? `<a class="btn navy" href="#read-${date}-${i + 1}">Next: ${esc(dash(next))}</a>` : `<button class="btn tick ${done ? 'navy' : 'gold'}" data-tick="${date}" aria-pressed="${done}">${done ? I.tick + 'Read' : 'Mark this day as read'}</button>`}
    ${shareDay(d)}
    <p class="key">${out(gateway(refs.join('; '), getPref('version', 'KJV') === 'KJV' ? 'NKJV' : getPref('version', 'KJV')), 'Compare another version on Bible Gateway')} (needs internet)</p></div>`;
}

const readingTools = () => `<details class="aa"><summary>Text size, font and background</summary>${typeControls()}</details><p class="key">Tap a verse to highlight it, write a note, copy it or share it.</p>`;

/** One whole chapter in the KJV. arg: book-chapter, or book-chapter-verse to open at a verse. */
function chapterPage(arg) {
  const [b, c] = arg.split('-').map(Number);
  if (!bookName(b)) return morePage();
  if (!loaded([b - 1])) { waitFor([b - 1], 'kjv-' + arg); return band(`${bookName(b)} ${c}`, 'King James Version') + '<p class="wait">Opening the chapter…</p>'; }
  const ref = chapterRef(b, c);
  if (!ref) return morePage();
  return band(ref, 'King James Version', `<div class="steps">${cameFrom?.books.includes(b) ? `<a href="#${cameFrom.hash}">Back to ${esc(cameFrom.name)}</a>` : ''}<a href="#marks">My highlights and notes</a></div>`) + `<div class="body">${listen([ref])}${readingTools()}<article class="kjv" data-refs="${esc(ref)}">${passage(ref)}</article>
    <div class="stack duo">${c > 1 ? `<a class="btn" href="#kjv-${b}-${c - 1}">Chapter ${c - 1}</a>` : '<span></span>'}${chapterRef(b, c + 1) ? `<a class="btn" href="#kjv-${b}-${c + 1}">Chapter ${c + 1}</a>` : ''}</div></div>`;
}

function marksPage() {
  const books = markBooks();
  const head = text => band('My highlights and notes', text);
  if (!books.length) return head('') + '<div class="body"><p>You have none yet. Open a reading in KJV and tap a verse. You can then highlight it or write a note.</p><a class="btn gold" href="#today">Open today’s readings</a></div>';
  if (!loaded(books)) { waitFor(books, 'marks'); return head('') + '<p class="wait">Opening your notes…</p>'; }
  return head('In the order of the Bible. Tap a reference to open its chapter.') + `<div class="body"><ul class="marks">${markList()}</ul>
    <div class="stack duo"><button class="btn" data-all="copy">Copy all</button><button class="btn" data-all="share">Share all</button></div>
    <p class="key">These are kept on this phone only. Clearing the browser’s data removes them, so copy them somewhere safe from time to time.</p></div>`;
}

/** Loads books of the Bible, then draws the page again if it is still the one open. */
function waitFor(books, hash) {
  loadBooks(books).then(() => { if (location.hash === '#' + hash) show(false); }, () => {
    if (location.hash === '#' + hash) main.querySelector('.wait').textContent = 'This book is not on your phone yet. Connect to the internet once and open the app, and it will save the whole KJV Bible.';
  });
}

function noDay(date) {
  const last = plans.at(-1), first = plans[0];
  const text = date > last.end ? `The ${esc(last.short)} plan is finished, and the next one is not in the app yet. Join us on WhatsApp or Telegram for news of it.`
    : `There is no reading for this date. The plan begins on ${longDate(first.start)} ${first.start.slice(0, 4)}.`;
  return band(longDate(date) + ' ' + date.slice(0, 4), text) + `<div class="body"><a class="btn gold" href="#plan">Open the plan</a>${groupLinks()}</div>`;
}

const meets = l => `<li><div class="pair">${l.kind === 'star' ? I.star : ''}${l.kind === 'compare' ? 'Compare ' : ''}<b>${esc(l.old)}</b>${l.kind === 'compare' ? 'with' : I.to}<b>${esc(l.new)}</b></div><p>${esc(l.note)}</p></li>`;
const signs = () => `${I.star} The New Testament itself quotes that passage, or refers to it or its event.<br>${I.to} with no star: a link found in a published Bible cross-reference list.<br><b>Compare</b>: a teaching comparison made for this plan, to be tested by Scripture.`;
const question = q => `<details><summary>${esc(q.q)}</summary><p>${esc(q.a)}</p>${q.days.length ? `<div class="links">${q.days.map(x => `<a href="#day-${x}">${longDate(x)}</a>`).join('')}</div>` : ''}</details>`;
const dayLines = d => {
  const short = (refs, name) => dash(refs.join('; ')).replace(name, '');
  return `${WEEK[parse(d.date).getDay()]} ${longDate(d.date)}\n\nOld Testament: ${dash(d.ot.join('; '))}\nNew Testament: ${dash(d.nt.join('; '))}\nPsalm: ${short(d.psalm, /^Psalms? /)}\nProverbs: ${short(d.proverbs, /^Proverbs /)}\n\n`;
};
const shareText = d => `*Through The Whole Bible* ${d.plan.hashtag}\nDaily reading: ${dayLines(d)}`
    + (postOut(d.date) ? `Read it here:\n${postUrl(d.date)}\n\n` : '') + 'Our free app:\nhttps://throughthewholebible.github.io';
/** WhatsApp shows the picture of the first link above the words: the day's blog post, or else the app itself. */
const shareDay = d => out('https://wa.me/?text=' + encodeURIComponent(shareText(d)), 'Share these readings on WhatsApp', 'btn');
const groupLinks = () => `<div class="stack two">${out(site.whatsappGroup, 'Join our WhatsApp group', 'btn navy')}${out(site.telegram, 'Join us on Telegram', 'btn')}</div>`;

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
    const head = d.block !== last ? `<li class="block"><h2>${esc(last = d.block)}</h2></li>` : '';
    return head + `<li class="${d.special ? 'special' : ''}${d.date === now ? ' now' : ''}" style="--c:${d.colour}">
      <button class="box" data-tick="${d.date}" aria-pressed="${isDone(d.date)}" aria-label="${longDate(d.date)} read"><i>${I.tick}</i></button>
      <a href="#day-${d.date}"><h3>${+d.date.slice(8)} <small>${WEEK[parse(d.date).getDay()]}${d.date === now ? ', today' : ''}</small></h3>${d.special ? `<p class="sn">${esc(d.special)}</p>` : ''}
      <p>${esc(dash(d.ot.join('; ')))}<br>${esc(dash(d.nt.join('; ')))}<br>${esc(shortRefs(d))}</p></a></li>`;
  }).join('');
  const picker = months.length > 1 ? `<nav class="pick months" aria-label="Choose a month">${months.map(x => `<a href="#plan-${x}"${x === m ? ' aria-current="true"' : ''} aria-label="${MONTHS[+x.slice(5) - 1]}">${MONTHS[+x.slice(5) - 1].slice(0, 3)}</a>`).join('')}</nav>` : '';
  return band(`${MONTHS[+m.slice(5) - 1]} ${m.slice(0, 4)}`, 'Tap a day to open it. Tap the box when you have read it.', planPicker(plan, 'plan') + picker)
    + `<div class="body"><ul class="days">${rows}</ul></div>`;
}

function progressPage(arg) {
  const plan = planFor(arg), n = doneIn(plan), total = plan.days.length, now = today();
  const months = [...new Set(plan.days.map(d => d.date.slice(0, 7)))];
  const missed = plan.days.filter(d => d.date < now && !isDone(d.date));
  const text = n === 0 ? 'Each day you mark as read lights one ray.' : n === total ? 'You have read every day of this plan.' : `${total - n} ${total - n === 1 ? 'day' : 'days'} to go.`;
  return `<div class="band"><div class="in"><h1>My progress</h1>${planPicker(plan, 'progress')}
    <div class="hero" style="margin-top:24px">${wheel(plan, { now })}<div><p class="count">${n} of ${total} days read</p><p>${text}</p></div></div></div></div>
  <div class="body">
    <section class="sec"><h2>${months.length > 1 ? 'Month by month' : 'This plan'}</h2><ul class="bars">${months.map(m => { const ds = plan.days.filter(d => d.date.startsWith(m)), k = ds.filter(d => isDone(d.date)).length; return `<li><a href="#plan-${m}"><span>${MONTHS[+m.slice(5) - 1]}</span><span class="bar"><i style="width:${100 * k / ds.length}%"></i></span><span>${k} of ${ds.length}</span></a></li>`; }).join('')}</ul></section>
    ${missed.length ? `<section class="sec"><h2>Days you can return to</h2><p>Read today’s portion and carry on. ${missed.length === 1 ? 'This one' : `These ${missed.length}`} can wait until you have time.</p><div class="links">${missed.slice(-6).map(d => `<a href="#day-${d.date}">${longDate(d.date)}</a>`).join('')}</div></section>` : ''}
    <p class="key">Your progress is kept on this phone only. Clearing the browser’s data removes it.</p>
  </div>`;
}

function seasonsPage() {
  const p = planWith('seasons'), y = p.start.slice(0, 4);
  return band(`The seasons of ${y}`, 'Hebrew feasts begin at sunset on the evening before the date shown, except Hanukkah, where the evening itself is given.')
    + `<div class="body">${p.seasons.map(s => `<section class="season" style="--c:${colour(s.colour)}"><h2>${esc(s.name)}</h2><p class="when">${esc(s.when)}</p>
      <dl><div><dt>Scriptures</dt><dd>${esc(s.read)}</dd></div><div><dt>Points to</dt><dd>${esc(s.to)}</dd></div></dl>
      <div class="links" style="padding:8px 0 0"><a href="#day-${s.from}">Study begins ${longDate(s.from)}${s.fromNote ? `, ${esc(s.fromNote)}` : ''}</a>${s.day !== s.from ? `<a href="#day-${s.day}">Open ${longDate(s.day)}</a>` : ''}</div></section>`).join('')}
      <p class="key">The plan reads about the feasts. It does not ask anyone to keep them (Colossians 2:16–17).</p></div>`;
}

function questionsPage() {
  const qs = planWith('questions').questions;
  return band('Questions you may have', 'Short answers to what a group often asks. Where faithful teachers differ, both views are named.')
    + `<div class="body">${[...new Set(qs.map(q => q.topic))].map(t => `<section class="sec"><h2>${esc(t)}</h2><div>${qs.filter(q => q.topic === t).map(question).join('')}</div></section>`).join('')}
      <p>For any other question, <a href="#contact">write to us</a>.</p></div>`;
}

const howPage = () => band('How the plan works', '', scene('road')) + `<div class="body">${site.how.map(([h, t]) => `<section class="prose"><h2>${esc(h)}</h2><p>${esc(t)}</p></section>`).join('')}<section class="prose"><h2>Old Testament meets New</h2><p>The Old Testament and the New tell one story. Each day shows where a passage in the Old Testament is answered in the New. Some are prophecies fulfilled: Micah 5:2 said that the ruler would come from Bethlehem, and Jesus was born there (Matthew 2:1–6). Others are passages that the New Testament quotes or explains.</p><p>${signs()}</p></section></div>`;

const copyrightPage = () => band('Copyright and sharing', esc(site.copyright.owner)) + `<div class="body"><div class="prose"><p class="quote">“Freely ye have received, freely give.” Matthew 10:8</p>${site.copyright.paragraphs.map(p => `<p>${esc(p)}</p>`).join('')}
  <p>Scripture quotations are from the King James Version. Cross-references checked against ${out('https://www.openbible.info/', 'OpenBible.info')} (${out('https://creativecommons.org/licenses/by/4.0/', 'CC BY')}).</p>
  <p>The King James Version inside the app is in the public domain, except in the United Kingdom, where the Crown holds rights in it. Words in <i>italics</i> were added by its translators to complete the sense. The text is from eBible.org, compared with other copies.</p><p>The other versions open on Bible Gateway. Each one belongs to its own publisher.</p></div><a class="btn" href="#contact">Write to us</a></div>`;

const contactPage = () => band('Contact', 'Your questions and corrections are welcome.', scene('hills')) + `<div class="body">
  <section class="sec"><h2>Write to us</h2><ul class="list">${[site.email, site.email2].filter(Boolean).map(m => `<li><a href="mailto:${esc(m)}"><span>Email<br><span class="key">${esc(m)}</span></span>${I.go}</a></li>`).join('')}</ul></section>
  <section class="sec"><h2>Read with us</h2><p>Join us on WhatsApp or Telegram to follow the daily readings with others.</p>${groupLinks()}</section>
  <p class="key">${esc(site.place)}</p></div>`;

const aboutPage = () => band('About', esc(site.tagline), scene('open-bible')) + `<div class="body"><div class="prose">${site.about.map(p => `<p>${esc(p)}</p>`).join('')}</div><a class="btn" href="#contact">Contact us</a></div>`;

const privacyPage = () => band('Privacy') + `<div class="body"><div class="prose">
  <p>This app does not ask for your name, and it does not collect or send any information about you. It has no accounts, no advertisements and no tracking.</p>
  <p>The days you mark as read, the verses you highlight, your notes, your Bible version and your text size are kept on your own phone. We cannot see them. To remove them, clear this app’s data in your browser or phone settings.</p>
  <p>When you tap a reading, or a WhatsApp, Telegram or email link, you leave the app. Those services have their own privacy rules. The company that hosts the app may keep ordinary technical records of visits, as every website does.</p></div><a class="btn" href="#contact">Ask us about this</a></div>`;

const savedText = () => kept() >= TOTAL ? 'The whole KJV Bible is saved on this phone.' : kept() ? `Saving the KJV Bible to this phone: ${kept()} of ${TOTAL} books. Keep the app open with internet on.` : 'Open the app once with internet on, and it will save the KJV Bible to this phone.';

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
    ['It works without internet', 'The plan and the whole King James Bible stay on your phone. Audio and the other versions need internet.'],
    ['Make it your own', 'Highlight verses in four colours, write notes, and choose the size and type of the letters.'],
    ['Compare and share', 'See a verse in seven other versions, or share it with its reference.'],
    ['Free and small', 'About 5 MB with the whole KJV. No payment, no account and no advertisements.']];
  return band('Your daily Bible in one app', onPhone() ? 'It is already on this phone.' : 'Free, small and easy to install.', scene('open-bible'))
    + `<div class="body">${onPhone() ? '<a class="btn gold" href="#today">Open today’s readings</a>' : installEvent ? '<button class="btn gold" data-install>Install the app</button>' : `<section class="sec">${steps()}</section>`}
    <ul class="good">${good.map(([h, t]) => `<li><h3>${h}</h3><p>${t}</p></li>`).join('')}</ul>
    ${onPhone() ? '' : '<a class="btn" href="#today">Look inside first</a>'}</div>`;
}

/** Inviting a friend: the words are in content/site.json, and the blog's Share page uses the same ones. */
const inviteText = () => {
  const [ask, ...links] = site.invite, d = byDate.get(today());
  return `${ask}\n\n${d ? 'Today’s readings: ' + dayLines(d) : ''}${links.join('\n\n')}`;
};
const sharePage = () => band('Share with a friend', 'Do you know someone who would love to read the Bible? Invite them to read with you.') + `<div class="body">
  <button class="btn gold" data-invite="share">Share now</button>
  <div class="plays">${out('https://wa.me/?text=' + encodeURIComponent(inviteText()), 'WhatsApp', 'btn')}<button class="btn" data-invite="copy">Copy the message</button></div>
  <section class="sec"><h2>This is what they will receive</h2><div class="invite">${inviteText().split('\n\n').map(x => `<p>${esc(x).replace(/\n/g, '<br>').replace(/https:[^<\s]+/g, u => `<b>${u}</b>`)}</p>`).join('')}</div></section>
  <p class="key">You choose who receives it, and you can change the words before you send it. The app does not see your contacts.</p>
  <p class="quote">“Freely ye have received, freely give.” Matthew 10:8</p></div>`;

/** The way from the app to the blog: that day's post if it is out, otherwise the blog itself. */
const postOut = date => {
  const now = new Date();
  return (date < iso(now) || (date === iso(now) && now.getHours() >= 9)) && date >= site.posts.from && date <= site.posts.to;
};
const postUrl = date => `${site.website}${date.replaceAll('-', '/')}/daily-reading-${date}/`;
function blogCard(date) {
  const post = postOut(date), url = post ? postUrl(date) + '#respond' : site.website + 'blog/';
  return `<section class="blog"><h2>${post ? 'What did you learn from this?' : 'Go deeper on our blog'}</h2>
    <p>${post ? 'Write it on our blog, where others who are reading the same passages can see it and answer.' : 'Read our Bible studies, and share what you are learning.'}</p>
    ${out(url, post ? 'Join the discussion' : 'Open the blog', 'btn gold')}
    <p class="key">Choose the name that people will see. Your email address is never shown. Please do not write phone numbers in a comment.</p></section>`;
}

function morePage() {
  const large = getPref('size', '') === 'large';
  const standalone = onPhone();
  const links = [['marks', 'My highlights and notes'], ['questions', 'Questions'], ['how', 'How the plan works'], ['copyright', 'Copyright and sharing'], ['contact', 'Contact'], ['about', 'About'], ['privacy', 'Privacy']];
  return band('More') + `<div class="body">
    <a class="btn gold" href="#share">Share with a friend</a>
    <ul class="list">${links.map(([h, t]) => `<li><a href="#${h}">${t}${I.go}</a></li>`).join('')}<li>${out(site.blog, 'Bible studies on our blog' + I.go)}</li><li>${out(site.website + '#subscribe', 'Get the readings by email' + I.go)}</li></ul>
    <section class="sec"><h2>Read without internet</h2><p>The whole Bible in the King James Version is inside this app. Choose <b>KJV</b> on any day and read without internet. The other versions open on Bible Gateway and need internet.</p><p class="key" id="saved">${savedText()}</p></section>
    <section class="sec"><h2>Bible text</h2><p class="key">How the KJV looks inside the app.</p>${typeControls()}<p class="sample kjv">In the beginning God created the heaven and the earth.</p></section>
    <section class="sec"><h2>Size of the whole app</h2><div class="seg two2"><label><input type="radio" name="size" value=""${large ? '' : ' checked'}>Normal</label><label><input type="radio" name="size" value="large"${large ? ' checked' : ''}>Large</label></div></section>
    ${standalone ? '' : `<section class="sec"><h2>Put it on your phone</h2><a class="btn gold" href="#install">Get the app</a></section>`}
    <div class="key"><p>${esc(site.name)}, ${esc(site.place)}</p><p>${esc(currentPlan().hashtag)}</p></div></div>`;
}

/** The foot of every page. The name of the copyright owner is only on the Copyright page. */
const footer = () => `<footer class="foot"><p><a href="#copyright">Copyright and sharing</a> · <a href="#share">Share with a friend</a></p></footer>`;

/* ---------- Moving between pages ---------- */

const PAGES = { read: readPage, listen: listenPage, kjv: chapterPage, marks: marksPage, plan: planPage, progress: progressPage, seasons: seasonsPage, questions: questionsPage, how: howPage, copyright: copyrightPage, contact: contactPage, about: aboutPage, privacy: privacyPage, install: installPage, share: sharePage, more: morePage };
const TITLES = { read: 'King James Version', listen: 'Listen', kjv: 'King James Version', marks: 'My highlights and notes', plan: 'Plan', progress: 'My progress', seasons: 'Seasons', questions: 'Questions', how: 'How the plan works', copyright: 'Copyright and sharing', contact: 'Contact', about: 'About', privacy: 'Privacy', install: 'Get the app', share: 'Share with a friend', more: 'More' };

function show(moved) {
  const hash = location.hash.slice(1);
  if (hash === 'main') return;
  const [, page, arg = ''] = hash.match(/^([a-z]+)-?(.*)$/) || [, 'today'];
  const date = page === 'day' && /^\d{4}-\d\d-\d\d$/.test(arg) ? arg : null;
  let tab = page;
  clear();
  document.documentElement.toggleAttribute('data-reading', ['read', 'listen', 'kjv', 'marks'].includes(page));
  if (page === 'read' || page === 'listen') tab = arg.startsWith(today()) ? 'today' : 'plan';
  if (PAGES[page]) { main.innerHTML = PAGES[page](arg); shownDay = null; }
  else { shownDay = date ? null : today(); main.innerHTML = dayPage(date || today(), !date || date === today()); tab = !date || date === today() ? 'today' : 'plan'; }
  main.insertAdjacentHTML('beforeend', footer());
  paint(); remark();
  if (!document.querySelector(`[data-tab="${tab}"]`)) tab = 'more';
  document.querySelectorAll('[data-tab]').forEach(a => a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.title = (PAGES[page] ? TITLES[page] : longDate(date || today())) + ' · Through The Whole Bible';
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

/** Redraw the page after a choice, keeping the reader's place and focus. */
function redraw(selector) {
  const y = scrollY; show(false); scrollTo(0, y);
  main.querySelector(selector)?.focus({ preventScroll: true });
}

main.addEventListener('click', async e => {
  // No internet: open the KJV inside the app in place of Bible Gateway.
  const link = e.target.closest('[data-read]');
  if (link && !navigator.onLine) { e.preventDefault(); location.hash = 'read-' + link.dataset.read; return; }
  const heard = e.target.closest('[data-play]');
  if (heard) return play(heard.dataset.play.split('|'));
  const invite = e.target.closest('[data-invite]');
  if (invite) return invite.dataset.invite === 'copy' ? copy(inviteText()) : share(inviteText());
  const t = e.target.closest('[data-tick]');
  if (t) { toggle(t.dataset.tick); return redraw(`[data-tick="${t.dataset.tick}"]`); }
  if (e.target.closest('[data-install]') && installEvent) { installEvent.prompt(); await installEvent.userChoice; installEvent = null; show(false); }
});
main.addEventListener('change', e => {
  const { name, value } = e.target;
  if (name === 'version') { setPref('version', value); redraw(`[name=version][value=${value}]`); }
  if (name === 'size') { setPref('size', value); document.documentElement.classList.toggle('large', value === 'large'); }
});
addEventListener('hashchange', () => show(true));
addEventListener('storage', () => show(false));
addEventListener('marks', () => { if (location.hash === '#marks') redraw('[data-note]'); });
// Left open overnight: move on to the new day.
document.addEventListener('visibilitychange', () => { if (!document.hidden && shownDay && shownDay !== today()) show(true); });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; if (location.hash === '#install') show(false); });

document.documentElement.classList.toggle('large', getPref('size', '') === 'large');
applyType();
try { await Promise.all([load(), loadAudio()]); startPlayer(); start(site.name, currentPlan().hashtag, VERSIONS); show(false); }
catch (err) { console.error(err); main.innerHTML = '<p class="wait">The plan could not be opened. Check your internet connection for this first visit, then open the app again.</p>'; }

// Keeps a copy of the app on the phone, so that it opens without internet.
try { if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch {}
// Then saves the KJV Bible, a book at a time. If the internet stops, it goes on from there next time.
keep(() => { const p = document.getElementById('saved'); if (p) p.textContent = savedText(); });
