"""Puts a way to listen under each reading on the blog's KJV pages.
Chapters we have recorded: a player on the page (only the reading's verses). Others: buttons to Bible Gateway's KJV audio."""
import json,re,sys,html,hashlib,glob
R='/home/claude/work/live/'; A=json.load(open(R+'audio/kjv.json'))['chapters']; SND='https://throughthewholebible.github.io/sound/kjv/'
sys.path.insert(0,'/home/claude/blog')
H=re.compile(r'<!-- wp:heading \{[^\n]*"anchor":"r\d+"[^\n]*-->\n<h2[^>]*id="r\d+"[^>]*>(.*?)</h2>\n<!-- /wp:heading -->\n')
NM=['Genesis','Exodus','Leviticus','Numbers','Deuteronomy','Joshua','Judges','Ruth','1 Samuel','2 Samuel','1 Kings','2 Kings','1 Chronicles','2 Chronicles','Ezra','Nehemiah','Esther','Job','Psalm','Proverbs','Ecclesiastes','Song of Solomon','Isaiah','Jeremiah','Lamentations','Ezekiel','Daniel','Hosea','Joel','Amos','Obadiah','Jonah','Micah','Nahum','Habakkuk','Zephaniah','Haggai','Zechariah','Malachi','Matthew','Mark','Luke','John','Acts','Romans','1 Corinthians','2 Corinthians','Galatians','Ephesians','Philippians','Colossians','1 Thessalonians','2 Thessalonians','1 Timothy','2 Timothy','Titus','Philemon','Hebrews','James','1 Peter','2 Peter','1 John','2 John','3 John','Jude','Revelation']
GW={'Genesis':'Gen','Exodus':'Exod','Matthew':'Matt','Psalm':'Ps','Proverbs':'Prov'}
def parse(t):
    t=html.unescape(re.sub('<[^>]+>','',t)).replace('\u2060','').strip().replace('–','-')
    m=re.fullmatch(r'(.+?) (\d+)(?::(\d+))?(?:-(?:(\d+):)?(\d+))?',t); assert m,t
    b=m[1].replace('Psalms','Psalm'); c1=int(m[2]); v1=int(m[3]) if m[3] else None; x=int(m[5]) if m[5] else None
    if v1: c2=int(m[4]) if m[4] else c1; v2=x or v1
    else: c2=x or c1; v2=None
    return b,c1,v1,c2,v2
def listen(t):
    b,c1,v1,c2,v2=parse(t); n=NM.index(b)+1; cs=range(c1,c2+1)
    if all(f'{n}.{c}' in A for c in cs):
        o=''
        for c in cs:
            f,T=A[f'{n}.{c}']; e=len(T)-1; a=T[v1-1] if c==c1 and v1 and v1>1 else 0; z=T[v2] if c==c2 and v2 and v2<e else None
            fr=f'#t={a:g}'+(f',{z:g}' if z else '') if a or z else ''
            vs=f'{b} {c}'+(f':{v1 if c==c1 and v1 else 1}–{v2 if c==c2 and v2 else e}' if a or z else '')
            o+=f'<!-- wp:audio {{"className":"ttwb-hear"}} -->\n<figure class="wp-block-audio ttwb-hear"><audio controls src="{SND}{f}{fr}" preload="none"></audio><figcaption class="wp-element-caption">Listen to {vs}</figcaption></figure>\n<!-- /wp:audio -->\n'
        return o
    return '<!-- wp:buttons {"className":"ttwb-hear","layout":{"type":"flex","flexWrap":"wrap"}} -->\n<div class="wp-block-buttons ttwb-hear">'+''.join(f'<!-- wp:button {{"className":"ttwb-line"}} -->\n<div class="wp-block-button ttwb-line"><a class="wp-block-button__link wp-element-button" href="https://www.biblegateway.com/audio/dramatized/kjv/{GW[b]}.{c}" target="_blank" rel="noreferrer noopener">Listen to {b} {c}</a></div>\n<!-- /wp:button -->\n' for c in cs)+'</div>\n<!-- /wp:buttons -->\n'
def make(c):
    assert 'ttwb-hear' not in c; n=H.sub(lambda m:m[0]+listen(m[1]),c)
    assert len(H.findall(c))>=4; return n,H.findall(c)
if __name__=='__main__':
    L={}
    for f in glob.glob('/tmp/claude-tool-results/*/*.txt'):
        try: d=json.load(open(f))['data']
        except Exception: continue
        if isinstance(d,dict) and str(d.get('slug','')).startswith('kjv-'): L[d['id']]=d['content']
    print('same as local 164:',L[164]==open('/home/claude/blog/j27/new/k164.html').read())
    for i in [153,154]+list(range(164,195)):
        c=L.get(i) or open(f'/home/claude/blog/j27/new/k{i}.html').read(); n,h=make(c); open(f'/home/claude/blog/listen/{i}.html','w').write(n)
        print(i,' | '.join(re.sub('<[^>]+>','',x) for x in h),hashlib.sha256(n.encode()).hexdigest())
    print(re.findall(r'<audio.*?</figcaption>',open('/home/claude/blog/listen/153.html').read()+open('/home/claude/blog/listen/154.html').read()))
