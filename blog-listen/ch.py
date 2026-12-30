R={1:range(1,51),2:range(1,25),40:range(1,22),19:list(range(1,32)),20:range(1,12)}
import json
old=json.load(open('/home/claude/work/live/audio/kjv.json'))['chapters']
C=sorted({(b,c) for b,r in R.items() for c in r}|{tuple(map(int,k.split('.'))) for k in old})
