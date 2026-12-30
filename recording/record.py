"""Records chapters of the KJV with the voice chosen by Wilson Mpanga (Kokoro, bm_george). record.py <share number>"""
import json,sys,os,subprocess,re,difflib,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
H=os.path.dirname(os.path.abspath(__file__)); D=json.load(open(H+'/script.json')); me=json.load(open(H+'/shares.json'))[int(sys.argv[1])]
if len(sys.argv)>2: me=sys.argv[2].split(',')
k=Kokoro('kokoro.onnx','voices.bin'); os.makedirs('out',exist_ok=True); R={}; bad=[]
from faster_whisper import WhisperModel
ear=WhisperModel('base.en',compute_type='int8')
words=lambda s:re.findall(r"[a-z]+",s.lower().replace("'",''))
for key in me:
    d=D[key]; out=[]; at=0; T=[]
    def add(x):
        global at
        out.append(x); at+=len(x)
    add(np.zeros(6000,np.float32)); a,r=k.create(d['intro'],voice='bm_george',speed=.9,is_phonemes=True); add(a); add(np.zeros(int(r*.8),np.float32))
    for n,p in enumerate(d['say'],1):
        a,r=k.create(p,voice='bm_george',speed=.9,is_phonemes=True); a=a.astype(np.float32)
        T.append(round(at/r,2)); add(a); add(np.zeros(int(r*.45),np.float32))
        w16=np.interp(np.arange(0,len(a),1.5),np.arange(len(a)),a).astype(np.float32)
        got=words(' '.join(s.text for s in ear.transcribe(w16,language='en',beam_size=1)[0])); want=words(d['text'][n-1])
        m=sum(b.size for b in difflib.SequenceMatcher(None,want,got,False).get_matching_blocks())/max(1,len(want)); rate=len(d['text'][n-1])/(len(a)/r)
        if m<.7 or rate>20 or rate<7: bad.append([key,n,round(m,2),round(rate,1),' '.join(got)[:200]])
    T.append(round(at/r,2)); a=np.concatenate(out); sf.write('s.wav',a,r); b,c=map(int,key.split('.')); f=f'{b:02}_{c:03}.mp3'
    subprocess.run(['ffmpeg','-y','-v','error','-i','s.wav','-af','equalizer=f=140:t=q:w=1:g=2,loudnorm=I=-16:TP=-1.5','-ar','24000','-ac','1','-b:a','40k','-map_metadata','-1','-metadata',f'title={key}','-metadata','artist=Through The Whole Bible','out/'+f],check=True)
    R[key]=[f,T]; print(key,round(len(a)/r),'s',flush=True)
json.dump([R,bad],open(f'out/share{sys.argv[1]}.json','w'))
print('to check',len(bad)); [print(x) for x in bad]
