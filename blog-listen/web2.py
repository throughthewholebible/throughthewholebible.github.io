import json,re,sys
import fix
W='''Ahaz ˈeɪhaz|Baptizer baptˈaɪzə|Beelzebul biːˈɛlzɪbˌʌl|Benoni bɛnˈəʊnaɪ|Bethsphage bˈɛθfədʒi|Boaz bˈəʊaz|Caesarea sˌiːzəɹˈiːə|Chorazin kəɹˈeɪzɪn|Elisheba ɪlˈɪʃɪbə|Elohe ɛlˈəʊheɪ|Enaim ɪnˈeɪɪm|Hanan hˈeɪnan|Hazazon hˈazəzˌɒn|Ishmael ˈɪʃmeɪəl|Ishmaelites ˈɪʃmeɪəlˌaɪts|Iob ˈaɪəʊb|Imnah ˈɪmnə|Jahleel dʒˈɑːliːəl|Jahzeel dʒˈɑːziːəl|Jechoniah dʒˌɛkənˈaɪə|Jehoshaphat dʒɪhˈɒʃəfˌat|Jemuel dʒˈɛmjuːəl|Judea dʒuːdˈiːə|Kemuel kˈɛmjuːəl|Lahai ləhˈaɪ|Laodicea lˌeɪədɪsˈiːə|Leah lˈiːə|Mahalalel məhˈɑːləlˌɛl|Maacah mˈeɪəkə|Methushael mɪθˈuːʃeɪəl|Mishpat mˈɪʃpat|Mizraim mˈɪzɹeɪɪm|Nebaioth nɪbˈeɪɒθ|Negev nˈɛɡɛv|Oholibamah əʊhˌəʊlɪbˈɑːmə|Perez pˈɛɹɛz|Philippi fˈɪlɪpˌaɪ|Philistia fɪlˈɪstiə|Pihahiroth pˌaɪhəhˈaɪɹɒθ|Rehoboam ɹˌiːəbˈəʊəm|Rephaim ɹˈɛfeɪɪm|Sheol ʃˈiːəʊl|Shealtiel ʃiːˈaltiəl|Shua ʃˈuːə|Zaphenath-Paneah zˈafənˌaθ pɐnˈiːə|didrachma dˈaɪdɹakmə|Gehenna ɡɪhˈɛnə|Zuzim zˈuːzɪm|Bdellium dˈɛliəm|bdellium dˈɛliəm|Kiriath kˈɪɹiaθ|Arpachshad ˈɑːpakʃˌad|Zerubbabel zəɹˈʌbəbəl|Jegar dʒˈiːɡɑː|Rachel ɹˈeɪtʃəl|Selah sˈiːlə|cherubim tʃˈɛɹəbɪm'''
for x in W.split('|'): a,b=x.split(' ',1); fix.FIX.setdefault(a,b)
from say import phon
from kokoro_onnx.tokenizer import Tokenizer
t=Tokenizer(); C=json.load(open('webch.json')); NM=re.findall(r"[^,]+",re.search(r"NAMES = '(.*?)'",open('/home/claude/work/live/js/bible.js').read())[1])
q=lambda s:s.replace('‘','').replace('“','').replace('”','').replace('’','’')
S={}
O={'1':'First','2':'Second','3':'Third'}
for b,c in C:
    d=json.load(open(f'/home/claude/work/live/bible/web/{b:02}.json')); vs=d['chapters'][c-1]; n=NM[b-1]
    if n[0] in O: n=O[n[0]]+n[1:]
    head=f"{n}{' ' if b==19 else ', chapter '}{c}."
    ti=d.get('titles',{}).get(str(c),'')
    assert all(vs),(b,c)
    S[f'{b}.{c}']={'intro':phon(t,head)+(' '+phon(t,q(ti)) if ti else ''),'say':[phon(t,q(v)) for v in vs],'text':[q(v).replace('’',"'") for v in vs]}
mx=max(len(p) for d in S.values() for p in d['say']); print(len(S),'chapters; longest',mx)
json.dump(S,open('webscript.json','w'),ensure_ascii=False)
# twenty equal shares
sh=[[0,[]] for _ in range(20)]
for k in sorted(S,key=lambda k:-sum(map(len,S[k]['text']))): m=min(sh); m[0]+=sum(map(len,S[k]['text'])); m[1].append(k)
json.dump([x[1] for x in sh],open('webshares.json','w')); print([x[0] for x in sh])
for k in('19.3','58.3'): print(S.get(k,{}).get('intro'),S.get(k,{}).get('say',[''])[0][:200])
