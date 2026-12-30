"""Blog: Listen opens our own player in the app at that reading; full chapters by Max McLean beside it. Pages m*.html, posts d*.html -> n*.html"""
import re,json,hashlib,html,datetime,glob
import go
APP='https://throughthewholebible.github.io/'
src=open('/home/claude/work/live/js/bible.js').read(); codes=re.findall(r"\w+",re.search(r'CODES\s*=\s*(.*?);',src,re.S)[1].split('split')[0]); assert len(codes)==66
days={}
for f in glob.glob('/home/claude/work/live/plans/*.json'):
    P=json.load(open(f))
    if isinstance(P,list): continue
    for d in P['days']: days[d['date']]=d
norm=lambda t:html.unescape(re.sub('<[^>]+>','',t)).replace('–','-').replace('\u2060','').strip()
H=re.compile(r'(<h2[^>]*id="r(\d+)"[^>]*>(.*?)</h2>\n<!-- /wp:heading -->\n)<!-- wp:buttons \{"className":"ttwb-hear".*?<!-- /wp:buttons -->\n',re.S)
a=lambda u,t:f'<a href="{u}" target="_blank" rel="noreferrer noopener">{t}</a>'
def mc(t):
    b,c1,v1,c2,v2=go.parse(t); k=codes[go.NM.index(b)]
    return [a(f'https://www.biblegateway.com/audio/mclean/kjv/{k}.{c}',f'{b} {c}') for c in range(c1,c2+1)]
out={}
def save(n,c): open(f'n{n}.html','w').write(c); out[n]=hashlib.sha256(c.encode()).hexdigest()
D0=datetime.date(2027,1,1)
for i in [153,154]+list(range(164,195)):
    c=open(f'm{i}.html').read(); dt={153:'2026-12-30',154:'2026-12-31'}.get(i) or (D0+datetime.timedelta(i-164)).isoformat(); d=days[dt]; al=d['ot']+d['nt']+d['psalm']+d['proverbs']; seen=[]
    def f(m):
        n=int(m[2])-1; assert norm(m[3])==al[n],(dt,norm(m[3]),al[n]); seen.append(n); L=mc(m[3])
        return m[1]+f'<!-- wp:buttons {{"className":"ttwb-hear","layout":{{"type":"flex","flexWrap":"wrap"}}}} -->\n<div class="wp-block-buttons ttwb-hear"><!-- wp:button -->\n<div class="wp-block-button"><a class="wp-block-button__link wp-element-button" href="{APP}#hear-{dt}-{n}" target="_blank" rel="noreferrer noopener">Listen to {re.sub("<[^>]+>","",m[3])}</a></div>\n<!-- /wp:button -->\n</div>\n<!-- /wp:buttons -->\n<!-- wp:paragraph -->\n<p><strong>Full chapter{"s" if len(L)>1 else ""}, read by Max McLean:</strong> '+' · '.join(L)+'</p>\n<!-- /wp:paragraph -->\n'
    c=H.sub(f,c); assert seen==list(range(len(al))),(dt,seen)
    x=' <strong>Tap Listen</strong> to hear Max McLean read the whole chapter, on Bible Gateway.</p>'; assert c.count(x)==1
    c=c.replace(x,' <strong>Tap Listen</strong> to open our player, where you can hear the passage, the full chapter or the verses you choose, and repeat them. You do not need to install anything.</p>'); save(f'{i}',c)
LN='<strong>Listen to Max McLean (KJV, whole chapters):</strong>'
def line(c,dt): return f'<strong>Listen:</strong> '+a(f'{APP}#hear-{dt}-all','all the readings, one after another')+'<br><strong>Full chapters, read by Max McLean:</strong>'
for i in list(range(121,130))+list(range(204,228)):
    c=open(f'd{i}.html').read(); dt=re.search(r'kjv-(\d{4}-\d\d-\d\d)',c)[1]; assert c.count(LN)==1 and dt in days; save(f'{i}',c.replace(LN,line(c,dt)))
for n in ('28','80'):
    c=open(f'm{n}.html').read(); o='';k=0
    for part in re.split('('+re.escape(LN)+')',c):
        if part==LN: dt=re.findall(r'kjv-(\d{4}-\d\d-\d\d)',o)[-1]; k+=1; part=line(o,dt)
        o+=part
    print(n,k,'days',sorted(set(re.findall(r'#hear-([\d-]+)-all',o)))[::9]); save(n,o)
json.dump(out,open('n.json','w')); print(len(out))
