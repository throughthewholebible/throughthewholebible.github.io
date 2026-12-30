"""Blog: for each day a page in the BSB and a page in the WEB, made from the KJV page n<ID>.html; and BSB and WEB beside KJV in every 'Read all in' line."""
import re,json,hashlib,html,datetime,os
R='/home/claude/work/live/'; O='/home/claude/blog/ver/'; os.makedirs(O,exist_ok=True); L='/home/claude/blog/listen/'
NM=re.findall(r"[^,]+",re.search(r"NAMES = '(.*?)'",open(R+'js/bible.js').read())[1]); FULL={'BSB':'Berean Standard Bible','WEB':'World English Bible'}
SRC={'BSB':'berean.bible','WEB':'ebible.org'}
B={v:{i:json.load(open(f'{R}bible/{v.lower()}/{i:02d}.json')) for i in range(1,67)} for v in FULL}
U='https://throughthewholebible.wordpress.com/'; out={}
def save(n,c): open(O+n+'.html','w').write(c); out[n]=hashlib.sha256(c.encode()).hexdigest()
D0=datetime.date(2027,1,1)
def beside(c,skip=None):
    """after a KJV link in 'Read all in' put BSB and WEB"""
    return re.sub(r'<a href="'+re.escape(U)+r'kjv-(\d{4}-\d\d-\d\d)/"([^>]*)>KJV</a> · ',lambda m:m[0]+''.join(f'<a href="{U}{v.lower()}-{m[1]}/"{m[2]}>{v}</a> · ' for v in FULL),c)
blk=re.compile(r'<!-- wp:(\S+)(?: \{.*?\})? -->\n.*?<!-- /wp:\1 -->\n?',re.S)
for i in [153,154]+list(range(164,195)):
    k=open(f'{L}n{i}.html').read(); dt={153:'2026-12-30',154:'2026-12-31'}.get(i) or (D0+datetime.timedelta(i-164)).isoformat()
    parts=k.split('<!-- wp:'); assert parts[0]==''
    RA='<p><strong>Read all in:</strong> '; assert k.count(RA)==1
    save(f'k{i}',k.replace(RA,RA+f'<a href="{U}bsb-{dt}/">BSB</a> · <a href="{U}web-{dt}/">WEB</a> · '))
    for v in FULL:
        o='';n=0;ch=None;t=0;wait=False;depth=0
        for p in blk.finditer(k):
            s=p[0]
            if 'ttwb-hear' in s or 'read by Max McLean:</strong>' in s: continue
            m=re.search(r'verse/en/([^"%]*(?:%20[^"%\d]+)*)%20(\d+)%3A(\d+)"',s)
            if m:
                bk=re.search(r'verse/en/(.+?)%20(\d+)%3A(\d+)"',s); name=bk[1].replace('%20',' '); b=NM.index(name)+1; c,ve=int(bk[2]),int(bk[3])
                x=B[v][b]['chapters'][c-1][ve-1]; n+=1
                if b==19 and ve==1 and B[v][19]['titles'].get(str(c)): o+=f'<!-- wp:paragraph -->\n<p><em>{html.escape(B[v][19]["titles"][str(c)],quote=False)}</em></p>\n<!-- /wp:paragraph -->\n'
                x=html.escape(x,quote=False) or f'<em>The {v} leaves this verse out of its text. You can read it in the KJV.</em>'
                s2=re.sub(r'(</sup>) .*?</p>',lambda q:q[1]+' '+x+'</p>',s,flags=re.S); assert s2.count('</p>')==1; o+=s2; continue
            if re.search(r'<p><em>[^<]*</em>\.?</p>',s) or (s.startswith('<!-- wp:paragraph') and re.match(r'<p><em>',s.split('\n')[1])): continue
            s=s.replace(': KJV</h1>',f': {v}</h1>')
            if 'King James Version. <strong>Tap a verse' in s:
                s=f'<!-- wp:paragraph -->\n<p>{FULL[v]}. <strong>Tap a verse number</strong> to see that verse in other versions, on Bible Gateway. To listen, or to read these in the King James Version, <a href="{U}kjv-{dt}/">open the KJV page</a>.</p>\n<!-- /wp:paragraph -->\n'
            s=s.replace('github.io/#kjv-',f'github.io/#in-{v.lower()}-kjv-').replace('github.io/#read-',f'github.io/#in-{v.lower()}-read-')
            if RA in s: s=s.replace(RA,RA+f'<a href="{U}kjv-{dt}/">KJV</a> · '+''.join(f'<a href="{U}{w.lower()}-{dt}/">{w}</a> · ' for w in FULL if w!=v))
            o+=s
        tail=f'<!-- wp:paragraph {{"style":{{"typography":{{"fontSize":"0.95rem"}}}}}} -->\n<p style="font-size:0.95rem">The {FULL[v]} ({v}) is in the public domain. Source: {SRC[v]}.</p>\n<!-- /wp:paragraph -->\n'
        assert n==len(re.findall(r'<sup><a ',k)) and o.count(f': {v}</h1>')==1 and 'King James Version. <strong>' not in o and o.count('id="r')==k.count('id="r'),(i,v,n)
        save(f'{v.lower()}-{dt}',o+tail)
for i in list(range(121,130))+list(range(204,228)):
    c=open(f'{L}n{i}.html').read(); d=beside(c); assert d!=c and d.count('>BSB</a>')==1,i; save(f'p{i}',d)
dec=json.load(open(__import__('glob').glob('/tmp/claude-tool-results/*/toolu_01DtYxyTmCEgPFjiQBjLXX2j*')[0]))['data']['content']
for n,c in (('28',open(L+'n28.html').read()),('80',open(L+'n80.html').read()),('7',dec)):
    def only(m): return m[0]
    if n=='7': # only 30 and 31 December have pages in the BSB and WEB
        d=re.sub(r'<a href="'+re.escape(U)+r'kjv-(2026-12-3[01])/"([^>]*)>KJV</a> · ',lambda m:m[0]+''.join(f'<a href="{U}{v.lower()}-{m[1]}/"{m[2]}>{v}</a> · ' for v in FULL),c)
    else: d=beside(c)
    ds=re.findall(r'bsb-(\d{4}-\d\d-\d\d)',d); print(n,len(ds),ds[:1],ds[-1:],c.count('>KJV</a>')); save('c'+n,d)
json.dump(out,open(O+'h.json','w')); print(len(out))
bad=[x for n in out if n[:3] in('bsb','web') for x in re.findall(r'>(?!<)[^<]*KJV[^<]*<',open(O+n+'.html').read()) if 'leaves' not in x]
print(sorted(set(bad))[:8])
