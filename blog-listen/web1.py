import json,re,collections,glob,html
from fix import FIX
from kokoro_onnx.tokenizer import Tokenizer
t=Tokenizer(); p=lambda w:t.phonemize(w,'en-gb').strip()
C=set(); V='/home/claude/blog/ver/'
NM=re.findall(r"[^,]+",re.search(r"NAMES = '(.*?)'",open('/home/claude/work/live/js/bible.js').read())[1])
for f in glob.glob(V+'web-*.html'):
    for b,c in re.findall(r'verse/en/(.+?)%20(\d+)%3A\d+"',open(f).read()): C.add((NM.index(b.replace('%20',' '))+1,int(c)))
C=sorted(C); W=collections.Counter(); ch=0
for b,c in C:
    for v in json.load(open(f'/home/claude/work/live/bible/web/{b:02}.json'))['chapters'][c-1]:
        v=v.replace('’',"'"); ch+=len(v); W.update(re.findall(r"[A-Za-z][A-Za-z'\-]*",v))
json.dump(C,open('webch.json','w'))
print(len(C),'chapters','hours',round(ch/13.5/3600,1))
low={w for w in W if w[0].islower()}
base=lambda w:re.sub(r"'s?$",'',w)
names=sorted({base(w) for w in W if w[0].isupper() and w.lower() not in low and base(w).lower() not in low and base(w) not in FIX and w!='LORD'})
print(len(names),' '.join(f'{w}={p(w)}' for w in names))
k=json.load(open('w.json')); kl=set(k[1])|set(k[2])
D={l.split()[0] for l in open(__import__('pocketsphinx').get_model_path()+'/en-us/cmudict-en-us.dict')}
rare=sorted({base(w) for w in low if base(w) not in kl and base(w) not in FIX and base(w) not in D and base(w).replace('our','or') not in D})
print('RARE',len(rare),' '.join(f'{w}={p(w)}' for w in rare)); print([w for w in W if 'read' in w or w in('wound','bow','lead')])
