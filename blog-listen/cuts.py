import json,sys
sys.path[:0]=['/home/claude/rec','/home/claude/blog/listen']
from hays import times
from go import parse,NM
for dt,d in json.load(open('/home/claude/rec/day-web.json')).items():
    for ref,_,_ in d:
        b,c1,v1,c2,v2=parse(ref); n=NM.index(b)+1
        for c,v in ([(c1,v1)] if v1 and v1>1 else [])+([(c2,v2+1)] if v2 else []):
            T=json.load(open(f'/home/claude/work/live/bible/bsb/{n:02}.json'))['chapters'][c-1]
            if v<=len(T): o,q,s=times(n,c,T,True); t=o[v-1]; print(b,c,v,t,q[v-1],'|',T[v-1][:36],'|',' '.join(x[0] for x in s if t is not None and t-1.5<=x[1]<=t+1.6))
