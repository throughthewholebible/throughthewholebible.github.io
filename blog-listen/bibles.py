import json,re,glob,os,difflib
S='/home/claude/src2/';R='/home/claude/work/live/'
ID="GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split()
K=[json.load(open(f'{R}bible/kjv/{i:02d}.json')) for i in range(1,67)]
N=json.load(open(R+'preachers-aid/kjv.json'))['names']
nm=lambda s:re.sub(r'\W+',' ',s).strip().lower()
# --- BSB, official file
D={}
for l in open(S+'bsb.txt').read().split('\n'):
    m=re.match(r'(.+?) (\d+):(\d+)\t(.*)',l)
    if m: D[(m[1],int(m[2]),int(m[3]))]=m[4].strip()
T=json.load(open(S+'bsb1.json'))[0]
bsb=[]
left=[]
for b in range(66):
    o={'chapters':[[D.get((N[b],c,v),'') for v in range(1,len(ch)+1)] for c,ch in enumerate(K[b]['chapters'],1)]}
    if b==18:
        o['titles']={}
        o['letters']=K[b]['letters']
        for c in range(1,151):
            t=T.get(f'19.{c}'); x=o['chapters'][c-1][0]
            if t is None: continue
            if x.startswith(t): o['titles'][str(c)]=t;o['chapters'][c-1][0]=x[len(t):].strip()
            else:
                # the title is whole sentences at the start; find the split nearest the older title
                cuts=[m.end() for m in re.finditer(r'[.”"’?!] ',x)]
                k=max(cuts,key=lambda q:difflib.SequenceMatcher(None,x[:q].strip(),t).ratio()) if cuts else 0
                r=difflib.SequenceMatcher(None,x[:k].strip(),t).ratio()
                left.append((c,round(r,2),t[:90],x[:k][:90]))
                if r>.8: o['titles'][str(c)]=x[:k].strip();o['chapters'][c-1][0]=x[k:].strip()
    bsb.append(o)
print('BSB title fitted by likeness',left)
print('BSB psalms with a KJV title but none here',[c for c in K[18]['titles'] if c not in bsb[18]['titles']],'extra',[c for c in bsb[18]['titles'] if c not in K[18]['titles']])
print('BSB blank',[f'{ID[b]} {c+1}:{v+1}' for b in range(66) for c,ch in enumerate(bsb[b]['chapters']) for v,x in enumerate(ch) if not x])
used=sum(len(c) for o in bsb for c in o['chapters']);print('BSB',used,len(D))
# --- WEB
C=dict(zip(open(S+'vref.txt').read().split('\n'),open(S+'c_eng-engwebp.txt').read().split('\n')))
P={}
for f in glob.glob('/tmp/claude-tool-results/*/mcp-Firecrawl-blob-1798658298*.json'):
    for o in json.load(open(f))['ops']:
        s=json.dumps(o,ensure_ascii=False);m=re.search(r'engwebp/(\w{3})(\d+)\.htm',o['target'])
        def md(x):
            if isinstance(x,dict):
                if isinstance(x.get('markdown'),str): return x['markdown']
                for y in x.values():
                    r=md(y)
                    if r: return r
            if isinstance(x,list):
                for y in x:
                    r=md(y)
                    if r: return r
        P[(m[1],int(m[2]))]=md(o)
print('pages',len(P),[k for k,v in P.items() if not v])
def verses(t):
    t=t.split('* * *')[0]
    t=re.sub(r'\[[†‡§*¶]+[^\]]*\]\([^)]*\)','',t);t=re.sub(r'^- \[.*$','',t,flags=re.M);t=re.sub(r'\\([\[\]*_])',r'\1',t)
    t=re.sub(r'\s+',' ',t).strip()
    t=re.sub(r'^\d+ ','',t) if re.match(r'^\d+ 1 ',t) else t
    out={};n=1;pos=t.find('1 ')
    while True:
        q=re.compile(rf'(?<![\d,]){n+1} (?=\S)').search(t,pos+1)
        out[n]=t[pos+len(str(n))+1:q.start() if q else len(t)].strip()
        if not q: break
        pos=q.start();n+=1
    return out
tidy=lambda s:re.sub(r'([’”]) (?=[’”])',r'\1',s).replace(' ’','’') if False else re.sub(r'(?<=[’”]) (?=[’”])','',s).strip()
V={k:verses(v) for k,v in P.items()}
# the fetched pages must agree with the corpus wherever both have a verse
ck=bad=0
for (i,c),vv in V.items():
    for v,x in vv.items():
        t=C.get(f'{i} {c}:{v}')
        if t:
            ck+=1
            if nm(t)!=nm(x): bad+=1;print('DIFF',i,c,v,'|',t[:110],'|',x[:110])
print('overlap checked',ck,'different',bad)
import collections
X=open(S+'web.xml').read();X=X[X.index('<book id="PSA"'):];X=X[:X.index('</book>')]
wt={}
for part in re.split(r'<c id="(?=\d+")',X)[1:]:
    c=part[:part.index('"')];m=re.search(r'<d>(.*?)</d>',part.split('<v id="1"')[0],re.S)
    if m: wt[c]=re.sub(r'\s+',' ',re.sub(r'<f .*?</f>|<[^>]+>','',m[1],flags=re.S)).strip()
print('WEB titles',len(wt),[t for t in wt.values() if 'Yah' in t],'none:',[c for c in K[18]['titles'] if c not in wt],'extra',[c for c in wt if c not in K[18]['titles']])
web=[];got=0
for b in range(66):
    o={'chapters':[]}
    for c,ch in enumerate(K[b]['chapters'],1):
        n=len(ch)+(3 if (ID[b],c)==('ROM',14) else 0);L=[]
        for v in range(1,n+1):
            t=C.get(f'{ID[b]} {c}:{v}') or ''
            if not t and (ID[b],c) in V and v in V[(ID[b],c)]: t=tidy(V[(ID[b],c)][v]);got+=1
            L.append(t)
        o['chapters'].append(L)
    if b==18: o['titles']={c:t.replace('Yahweh','the LORD') for c,t in wt.items()};o['letters']=K[b]['letters']
    web.append(o)
print('WEB from pages',got,'blank',[f'{ID[b]} {c+1}:{v+1}' for b in range(66) for c,ch in enumerate(web[b]['chapters']) for v,x in enumerate(ch) if not x])
for q in (('GEN',31,55),('EXO',8,32),('1KI',4,34),('MAL',4,6),('ROM',14,25),('2CO',13,14),('NEH',7,73),('JOB',41,34),('1CH',6,81),('JOL',2,32)): print(q,web[ID.index(q[0])]['chapters'][q[1]-1][q[2]-1])
odd=[(n,ID[b],c+1,v+1,x[:80]) for n,B in (('b',bsb),('w',web)) for b in range(66) for c,ch in enumerate(B[b]['chapters']) for v,x in enumerate(ch) if re.search(r'[<>\[\]\\_*†‡]|  |Yahweh|\d{1,3} [A-Z]$',x)]
print('odd',len(odd),odd[:10])
for n,B in (('bsb',bsb),('web',web)):
    os.makedirs(f'{R}bible/{n}',exist_ok=True)
    for i,o in enumerate(B,1): json.dump(o,open(f'{R}bible/{n}/{i:02d}.json','w'),ensure_ascii=False,separators=(',',':'))
