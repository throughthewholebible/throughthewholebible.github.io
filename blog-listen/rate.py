import json
L='/home/claude/work/live/'
for v in('web','bsb'):
    B=json.load(open(L+f'audio/{v}.json'))['chapters']; bad=[];n=0
    for k in B:
        T=json.load(open(f"{L}bible/{v}/{int(k.split('.')[0]):02}.json"))['chapters'][int(k.split('.')[1])-1]
        for f,o,a,t in B[k]:
            for i in range(len(t)-1):
                n+=1; d=t[i+1]-t[i]; w=len(T[a+i-1].split()); r=w/max(d,.01)
                if w and (r>4.2 or r<1.35): bad.append((k,a+i,w,round(d,1)))
    print(v,len(B),n,len(bad),bad[:50])
