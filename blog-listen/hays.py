"""The second at which each verse begins in Barry Hays's reading, from the words heard."""
import json,glob,re,difflib
H={}
# Verses whose first words were not heard by the computer: placed by hand at the pause where they begin.
HAND={'20_008.mp3':{12:72.3,13:79.75},'01_027.mp3':{4:28.5},'01_010.mp3':{3:21.2,4:26.45,27:184.9,28:186.8,29:190.55},'01_044.mp3':{19:152.9,20:157.65},'02_016.mp3':{16:157.55},'01_036.mp3':{23:190.1,24:196.6},'01_048.mp3':{8:78.75},'02_007.mp3':{19:154.9},'20_003.mp3':{30:193.9,31:199.65},'47_005.mp3':{1:4.8,2:16.8,3:22.75,4:27.35},'40_020.mp3':{4:24.4}}
for f in glob.glob('/home/claude/rec/heard/*.json'): H.update(json.load(open(f)))
w=lambda s:re.findall(r"[a-z]+",s.lower().replace('’','').replace("'",''))
def times(b,c,verses,show=False):
    k=key=f'{b:02}_{c:03}.mp3'
    if k not in H: return [0]*len(verses)+[1e9]
    said=[]; 
    for t,a,z in H[k]:
        for x in w(t): said.append((x,a,z))
    text=[];first=[]
    for v in verses: first.append(len(text)); text+=w(v)
    M={}
    for q in difflib.SequenceMatcher(None,text,[x[0] for x in said],False).get_matching_blocks():
        for i in range(q.size): M[q.a+i]=q.b+i
    out=[];q=[]
    for i,v in enumerate(verses):
        a=first[i]; end=first[i+1] if i+1<len(first) else len(text)
        j=next((x for x in range(a,min(end,a+6)) if x in M),None)
        if j is None: out.append(None); q.append(None); continue
        h=max(0,M[j]-(j-a)); t=said[h][1]; g=t-said[h-1][2] if h else 9
        out.append(max(0,t)); q.append((j-a,round(g,2)))
    for v,t in HAND.get(key,{}).items(): out[v-1]=t
    # Keep only times that rise with the verses; the others are worked out from their neighbours, by the number of words.
    best=[]
    for i,t in enumerate(out):
        if t is None: best.append((0,None)); continue
        c=[(best[j][0],j) for j in range(i) if out[j] is not None and out[j]<t]; m=max(c,default=(0,None)); best.append((m[0]+1,m[1]))
    i=max(range(len(out)),key=lambda k:best[k][0]); ok=set()
    while i is not None: ok.add(i); i=best[i][1]
    size=[len(w(v)) for v in verses]; lost=0
    for i in range(len(out)):
        if i in ok: continue
        a=max((k for k in ok if k<i),default=None); z=min((k for k in ok if k>i),default=None)
        t0=out[a] if a is not None else 0; t1=out[z] if z is not None else said[-1][2]; a=a or 0; z=z or len(out)
        out[i]=round(t0+(t1-t0)*sum(size[a:i])/max(1,sum(size[a:z])),2); lost+=bool(size[i])
    if lost: print('worked out',key,lost)
    return (out,q,said) if show else out+[1e9]
