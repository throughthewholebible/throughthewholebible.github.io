// Puts a whole sermon, pasted or spoken, into its places: title, theme, introduction, body, conclusion and the three example pages.
const NAMES = [['title', /(?:sermon |main )?title|topic/], ['theme', /(?:main )?theme|key (?:verse|scripture)|main scripture/], ['intro', /introduction|intro/], ['body', /(?:main |the )?body|main points?|main message/], ['end', /(?:the )?conclusion|closing|ending/],
  ['bible', /bible examples?|biblical examples?|examples? from the bible/], ['today', /(?:the )?world today|(?:living |modern )?examples? (?:from (?:the world )?)?today|living examples?/], ['history', /(?:world |the )?history|historical examples?|examples? from (?:world )?history/]];
/** Reads "INTRODUCTION: ...", "**Introduction**", "## Introduction", or the word "introduction" said alone. A sentence such as "Today we begin" is not a label. */
function label(line) {
  const t = line.replace(/^[\s>#*_\-\d.)]+/, '').replace(/[*_]+/g, '').trim();
  for (const [k, re] of NAMES) { const m = t.match(new RegExp(`^(?:now |this is |the )*(?:${re.source})\\s*(?::\\s*(.*)|[.\\-–]?\\s*)$`, 'i')); if (m) return [k, (m[1] || '').trim()]; }
}
const tidy = l => l.replace(/^\s*>\s?/, '').replace(/^\s*#+\s*/, '# ').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^\s*[*•-]\s+/, '').replace(/\s+$/, '');
export function arrange(text) {
  const out = {}; let at = null, any = false; const free = [];
  for (const line of text.replace(/\r/g, '').split('\n')) {
    if (/^\s*(```|---+\s*$)/.test(line)) continue; const m = label(line);
    if (m) { at = m[0]; any = true; out[at] ??= []; if (m[1]) out[at].push(tidy(m[1])); continue; }
    (at ? out[at] : free).push(tidy(line));
  }
  const join = l => (l || []).join('\n').replace(/\n{3,}/g, '\n\n').trim(), r = {}; for (const k in out) r[k] = join(out[k]);
  const lead = join(free);
  if (!any) { // no labels: a short first line is the title, the first point opens and the last one closes
    const p = lead.split(/\n\s*\n/).filter(Boolean); if (p.length > 1 && p[0].length < 90 && !p[0].includes('\n') && !/[.!?]$/.test(p[0])) r.title = p.shift().replace(/^# /, '');
    if (p.length > 2) { r.intro = p.shift(); r.end = p.pop(); } r.body = p.join('\n\n');
  } else if (r.title) { const [t, ...more] = r.title.split('\n'); r.title = t; if (join(more)) r.intro = join([join(more), '', r.intro || '']); }
  if (any && lead && !(r.title && /^(here|sure|certainly|okay|below)\b/i.test(lead))) r.intro = join([lead, '', r.intro || '']); // nothing he said is dropped, only an assistant's opening line
  if (r.title) r.title = r.title.replace(/^# |^["“]|["”.]$/g, '').trim();
  return r;
}
export const ASK = `Please arrange my words below into a sermon for my Preacher's Aid app.
- Keep my meaning and, as far as possible, my own words. Correct grammar and words that were heard wrongly.
- Do not add stories, facts or quotes that I did not say. If you suggest an example, begin it with "Suggested:".
- Check every scripture I mention against the KJV and write its reference.
- Begin each main point with a line that starts with "# ". Leave an empty line between points.
- Answer with only the sermon, as plain text in one block that I can copy, with these labels, each on its own line:
TITLE:
THEME:
INTRODUCTION:
BODY:
CONCLUSION:
BIBLE EXAMPLES:
WORLD TODAY:
WORLD HISTORY:

My words:
`;
