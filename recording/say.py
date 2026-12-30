import json,re,os
from fix import FIX
def book(b,B): return json.load(open(f'{B}/{b:02}.json'))
STAND='Zorpkin'
def phon(t,text):
    """The sounds of a verse. A fixed word is held by a stand-in, so that the words around it keep their natural sound."""
    text=text.replace('_','').replace('’',"'").replace('“','').replace('”','').replace('LORD','Lord').replace('GOD','God').replace('JESUS','Jesus').replace('JEHOVAH','Jehovah')
    hold=[]
    def f(m):
        w=m[0]
        if w in FIX: hold.append(FIX[w]); return STAND
        if w.endswith("'s") and w[:-2] in FIX:
            p=FIX[w[:-2]]; hold.append(p+('ɪz' if p[-1] in 'szʃʒ' else 's' if p[-1] in 'ptkfθ' else 'z')); return STAND
        if w.endswith("'") and w[:-1] in FIX: hold.append(FIX[w[:-1]]); return STAND
        return w
    s=re.sub(r"[A-Za-z][A-Za-z\-]*(?:'s\b|')?",f,text)
    # a hyphenated word that is not in the list is said as two words
    p=t.phonemize(s,'en-gb'); st=t.phonemize(STAND,'en-gb').strip()
    parts=re.split('ˌ?'+re.escape(st),p); assert len(parts)==len(hold)+1,(text,p,len(hold))
    o=parts[0]
    for h,q in zip(hold,parts[1:]): o+=h+q
    return o
