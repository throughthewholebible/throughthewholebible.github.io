"""KJV pages and daily posts: every Listen button opens Max McLean's reading on Bible Gateway."""
import re,glob,json,hashlib,html
import go
C=dict(re.findall(r"X",'')) 
src=open('/home/claude/work/live/js/bible.js').read(); codes=re.search(r'CODES\s*=\s*(.*?);',src,re.S)[1]
codes=re.findall(r"[\w]+",codes.split('split')[0]) ; assert len(codes)==66,(len(codes),codes[:5])
def btns(t):
    b,c1,v1,c2,v2=go.parse(t); k=codes[go.NM.index(b)]
    return '<!-- wp:buttons {"className":"ttwb-hear","layout":{"type":"flex","flexWrap":"wrap"}} -->\n<div class="wp-block-buttons ttwb-hear">'+''.join(f'<!-- wp:button {{"className":"ttwb-line"}} -->\n<div class="wp-block-button ttwb-line"><a class="wp-block-button__link wp-element-button" href="https://www.biblegateway.com/audio/mclean/kjv/{k}.{c}" target="_blank" rel="noreferrer noopener">Listen to {b} {c}</a></div>\n<!-- /wp:button -->\n' for c in range(c1,c2+1))+'</div>\n<!-- /wp:buttons -->\n'
def J(i):
    best=None
    for f in glob.glob('/tmp/claude-tool-results/*/*.txt'):
        try: d=json.load(open(f))['data']
        except Exception: continue
        if isinstance(d,dict) and d.get('id')==i and 'content' in d and 'ttwb-hear' not in d['content']: best=d['content']
    return best
X='to see that verse in other versions, on Bible Gateway.</p>'
for i in [153,154]+list(range(164,195)):
    c=J(i) if i<164 else open(f'/home/claude/blog/j27/new/k{i}.html').read(); assert c.count(X)==1
    n=go.H.sub(lambda m:m[0]+btns(m[1]),c).replace(X,X[:-4]+' <strong>Tap Listen</strong> to hear Max McLean read the whole chapter, on Bible Gateway.</p>')
    open(f'm{i}.html','w').write(n); print('page',i,hashlib.sha256(n.encode()).hexdigest())
for i in list(range(121,130))+list(range(204,228)):
    c=open(f'/home/claude/blog/dayshare/{i}.html').read(); assert c.count('Listen on Bible Gateway (KJV, whole chapters):')==1
    n=c.replace('/audio/dramatized/kjv/','/audio/mclean/kjv/').replace('Listen on Bible Gateway (KJV, whole chapters):','Listen to Max McLean (KJV, whole chapters):')
    open(f'd{i}.html','w').write(n); print('post',i,hashlib.sha256(n.encode()).hexdigest())
