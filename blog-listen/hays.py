"""The second at which each verse begins in Barry Hays's reading, from the words heard."""
import json,glob,re,difflib
H={}
for f in glob.glob('/home/claude/rec/heard/*.json'): H.update(json.load(open(f)))
w=lambda s:re.findall(r"[a-z]+",s.lower().replace('’','').replace("'",''))
def times(b,c,verses,show=False):
    k=f'{b:02}_{c:03}.mp3'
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
    return (out,q,said) if show else out+[1e9]
