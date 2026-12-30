import json,glob
R={};B=[]
for f in glob.glob('got/*/share*.json'): r,b=json.load(open(f)); R.update(r); B+=b
S=json.load(open('br/recording/script.json')); print(len(R),'of',len(S),'chapters; hours',round(sum(v[1][-1] for v in R.values())/3600,1),'; verses to check',len(B))
for k,v in R.items(): assert len(v[1])==len(S[k]['text'])+1,k
json.dump([R,B],open('all.json','w'))
for k,n,m,r,g in sorted(B,key=lambda x:x[2])[:70]: print(k,n,m,r,'|',S[k]['text'][n-1][:110],'|',g[:110])
